-- =============================================================
-- KUIZO — Étape 3 : fournisseurs et commandes
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-stock.sql)
-- =============================================================

-- ---------- Fournisseurs ----------

create table if not exists public.suppliers (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants(id) on delete cascade,
  name               text not null check (char_length(name) between 1 and 80),
  email              text check (email is null or (char_length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone              text check (phone is null or phone ~ '^\+?[0-9 .-]{6,20}$'),
  delivery_days      smallint[] not null default '{}' check (delivery_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  cutoff_time        time,
  cutoff_days_before smallint not null default 1 check (cutoff_days_before between 0 and 3),
  min_order          numeric(12,2) check (min_order is null or min_order >= 0),
  created_at         timestamptz not null default now()
);
create index if not exists suppliers_resto on public.suppliers (restaurant_id);
create unique index if not exists suppliers_resto_name on public.suppliers (restaurant_id, lower(name));

-- Un produit peut venir de plusieurs fournisseurs, chacun avec son prix
create table if not exists public.product_suppliers (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  supplier_id   uuid not null references public.suppliers(id) on delete cascade,
  price         numeric(12,2) check (price is null or price >= 0),
  primary key (product_id, supplier_id)
);

-- Stock idéal (on commande pour y remonter) et fournisseur principal
alter table public.products add column if not exists ideal_qty numeric(12,3) check (ideal_qty is null or ideal_qty >= 0);
alter table public.products add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;

-- ---------- Commandes ----------

create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  supplier_id   uuid references public.suppliers(id) on delete set null,
  supplier_name text not null default '',
  status        text not null default 'brouillon' check (status in ('brouillon', 'envoyee', 'recue', 'annulee')),
  note          text check (note is null or char_length(note) <= 500),
  delivery_date date,
  total         numeric(12,2),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  sent_at       timestamptz,
  sent_by       uuid references auth.users(id) on delete set null,
  received_at   timestamptz,
  received_by   uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists orders_resto on public.orders (restaurant_id, created_at desc);

create table if not exists public.order_lines (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  qty           numeric(12,3) not null check (qty > 0),
  unit_price    numeric(12,2) check (unit_price is null or unit_price >= 0),
  received_qty  numeric(12,3) check (received_qty is null or received_qty >= 0),
  dlc           date,
  unique (order_id, product_id)
);
create index if not exists order_lines_order on public.order_lines (order_id);

-- Hausses de prix repérées à la réception
create table if not exists public.price_changes (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  supplier_id   uuid references public.suppliers(id) on delete set null,
  order_id      uuid references public.orders(id) on delete set null,
  old_price     numeric(12,2) not null,
  new_price     numeric(12,2) not null,
  created_at    timestamptz not null default now()
);
create index if not exists price_changes_resto on public.price_changes (restaurant_id, created_at desc);

-- ---------- Sécurité ----------

alter table public.suppliers         enable row level security;
alter table public.product_suppliers enable row level security;
alter table public.orders            enable row level security;
alter table public.order_lines       enable row level security;
alter table public.price_changes     enable row level security;

drop policy if exists "fournisseurs: cuisine et patron" on public.suppliers;
create policy "fournisseurs: cuisine et patron" on public.suppliers
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

drop policy if exists "prix fournisseurs: cuisine et patron" on public.product_suppliers;
create policy "prix fournisseurs: cuisine et patron" on public.product_suppliers
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

drop policy if exists "commandes: lecture" on public.orders;
create policy "commandes: lecture" on public.orders for select using (public.can_stock(restaurant_id));
drop policy if exists "commandes: creation" on public.orders;
create policy "commandes: creation" on public.orders for insert with check (public.can_stock(restaurant_id));
drop policy if exists "commandes: modification" on public.orders;
create policy "commandes: modification" on public.orders for update using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));
drop policy if exists "commandes: suppression" on public.orders;
create policy "commandes: suppression" on public.orders for delete using (public.can_stock(restaurant_id) and status <> 'recue');

drop policy if exists "lignes: cuisine et patron" on public.order_lines;
create policy "lignes: cuisine et patron" on public.order_lines
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

drop policy if exists "hausses: lecture" on public.price_changes;
create policy "hausses: lecture" on public.price_changes for select using (public.can_stock(restaurant_id));

-- ---------- Contrôles ----------

-- Produit et fournisseur du même restaurant
create or replace function public.check_product_supplier()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from products where id = new.product_id and restaurant_id = new.restaurant_id)
     or not exists (select 1 from suppliers where id = new.supplier_id and restaurant_id = new.restaurant_id) then
    raise exception 'Produit ou fournisseur invalide';
  end if;
  return new;
end $$;
drop trigger if exists product_suppliers_check on public.product_suppliers;
create trigger product_suppliers_check before insert or update on public.product_suppliers
  for each row execute function public.check_product_supplier();

create or replace function public.check_supplier_resto()
returns trigger language plpgsql as $$
begin
  if new.restaurant_id <> old.restaurant_id then raise exception 'Impossible de changer de restaurant'; end if;
  return new;
end $$;
drop trigger if exists suppliers_check_resto on public.suppliers;
create trigger suppliers_check_resto before update on public.suppliers
  for each row execute function public.check_supplier_resto();

-- Le fournisseur principal d'un produit doit être du même restaurant
create or replace function public.check_product_main_supplier()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.supplier_id is not null and not exists (select 1 from suppliers where id = new.supplier_id and restaurant_id = new.restaurant_id) then
    raise exception 'Fournisseur invalide';
  end if;
  return new;
end $$;
drop trigger if exists products_check_supplier on public.products;
create trigger products_check_supplier before insert or update of supplier_id on public.products
  for each row execute function public.check_product_main_supplier();

-- Règles d'une commande : une commande reçue ne bouge plus, et on ne la marque reçue que par order_receive
create or replace function public.check_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare rx boolean := coalesce(current_setting('kuizo.rx', true), '') = 'on';
begin
  -- Fournisseur supprimé : la commande garde son nom
  if tg_op = 'UPDATE' and new.supplier_id is null and old.supplier_id is not null and new.status = old.status then
    new.supplier_name := old.supplier_name;
    return new;
  end if;
  if new.supplier_id is not null then
    select name into new.supplier_name from suppliers where id = new.supplier_id and restaurant_id = new.restaurant_id;
    if not found then raise exception 'Fournisseur invalide'; end if;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'brouillon' then raise exception 'Une nouvelle commande commence en brouillon'; end if;
    new.created_by := auth.uid();
    new.sent_at := null; new.sent_by := null; new.received_at := null; new.received_by := null; new.total := null;
    return new;
  end if;
  if new.restaurant_id <> old.restaurant_id then raise exception 'Impossible de changer de restaurant'; end if;
  if rx then return new; end if;
  if old.status in ('recue', 'annulee') then raise exception 'Cette commande est terminée'; end if;
  if new.status = 'recue' then raise exception 'Utilise la réception pour valider la livraison'; end if;
  if new.status = 'envoyee' and old.status <> 'envoyee' then
    new.sent_at := now(); new.sent_by := auth.uid();
  elsif new.status = 'brouillon' then
    new.sent_at := null; new.sent_by := null;
  else
    new.sent_at := old.sent_at; new.sent_by := old.sent_by;
  end if;
  new.created_by := old.created_by; new.received_at := old.received_at; new.received_by := old.received_by; new.total := old.total;
  if new.supplier_id is distinct from old.supplier_id and old.status <> 'brouillon' then
    raise exception 'On ne change de fournisseur que sur un brouillon';
  end if;
  return new;
end $$;
drop trigger if exists orders_check on public.orders;
create trigger orders_check before insert or update on public.orders
  for each row execute function public.check_order();

create or replace function public.check_order_line()
returns trigger language plpgsql security definer set search_path = public as $$
declare st text; rx boolean := coalesce(current_setting('kuizo.rx', true), '') = 'on';
begin
  select status into st from orders where id = new.order_id and restaurant_id = new.restaurant_id;
  if st is null then raise exception 'Commande invalide'; end if;
  if not exists (select 1 from products where id = new.product_id and restaurant_id = new.restaurant_id) then
    raise exception 'Produit invalide';
  end if;
  if tg_op = 'UPDATE' and (new.order_id <> old.order_id or new.restaurant_id <> old.restaurant_id) then
    raise exception 'Impossible de déplacer une ligne';
  end if;
  if not rx then
    if st in ('recue', 'annulee') then raise exception 'Cette commande est terminée'; end if;
    new.received_qty := null; new.dlc := null;
  end if;
  return new;
end $$;
drop trigger if exists order_lines_check on public.order_lines;
create trigger order_lines_check before insert or update on public.order_lines
  for each row execute function public.check_order_line();

-- ---------- Réception d'une livraison ----------
-- p_lines : [{"id": "<ligne>", "qty": 2.5, "price": 4.2, "dlc": "2027-01-03"}, ...]
-- Ajoute au stock ce qui est arrivé, note les prix, repère les hausses. Renvoie le nombre de hausses.
create or replace function public.order_receive(p_order uuid, p_lines jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare o record; l record; j jsonb; q numeric; pr numeric; d date; oldp numeric; ups int := 0;
begin
  select * into o from orders where id = p_order for update;
  if o.id is null or not public.can_stock(o.restaurant_id) then raise exception 'Accès refusé'; end if;
  if o.status <> 'envoyee' then raise exception 'Seule une commande envoyée peut être réceptionnée'; end if;
  if jsonb_typeof(p_lines) <> 'array' then raise exception 'Lignes invalides'; end if;
  perform set_config('kuizo.rx', 'on', true);

  for l in select * from order_lines where order_id = p_order loop
    select e into j from jsonb_array_elements(p_lines) e where e->>'id' = l.id::text limit 1;
    q  := coalesce(nullif(j->>'qty', '')::numeric, 0);
    pr := coalesce(nullif(j->>'price', '')::numeric, l.unit_price);
    d  := nullif(j->>'dlc', '')::date;
    if q < 0 or (pr is not null and pr < 0) then raise exception 'Quantité ou prix invalide'; end if;

    update order_lines set received_qty = q, unit_price = pr, dlc = d where id = l.id;

    if q > 0 then
      insert into lots (restaurant_id, product_id, qty, dlc) values (o.restaurant_id, l.product_id, q, d);
      insert into movements (restaurant_id, product_id, kind, qty_delta) values (o.restaurant_id, l.product_id, 'entree', q);
    end if;

    if pr is not null and o.supplier_id is not null then
      select price into oldp from product_suppliers where product_id = l.product_id and supplier_id = o.supplier_id;
      if oldp is not null and pr > oldp then
        insert into price_changes (restaurant_id, product_id, supplier_id, order_id, old_price, new_price)
          values (o.restaurant_id, l.product_id, o.supplier_id, o.id, oldp, pr);
        ups := ups + 1;
      end if;
      insert into product_suppliers (restaurant_id, product_id, supplier_id, price)
        values (o.restaurant_id, l.product_id, o.supplier_id, pr)
        on conflict (product_id, supplier_id) do update set price = excluded.price;
      update products set price = pr where id = l.product_id and (supplier_id = o.supplier_id or supplier_id is null);
    end if;
  end loop;

  update orders set status = 'recue', received_at = now(), received_by = auth.uid(),
    total = (select coalesce(sum(received_qty * coalesce(unit_price, 0)), 0) from order_lines where order_id = p_order)
    where id = p_order;
  return ups;
end $$;

revoke all on function public.order_receive(uuid, jsonb) from public, anon;
grant execute on function public.order_receive(uuid, jsonb) to authenticated;

-- ---------- Reprise des fournisseurs déjà tapés dans le stock ----------

insert into public.suppliers (restaurant_id, name)
select distinct on (restaurant_id, lower(trim(supplier))) restaurant_id, trim(supplier)
from public.products
where supplier is not null and trim(supplier) <> ''
on conflict do nothing;

update public.products p set supplier_id = s.id
from public.suppliers s
where p.supplier_id is null and p.supplier is not null and s.restaurant_id = p.restaurant_id and lower(s.name) = lower(trim(p.supplier));

insert into public.product_suppliers (restaurant_id, product_id, supplier_id, price)
select restaurant_id, id, supplier_id, price from public.products where supplier_id is not null
on conflict do nothing;
