-- =============================================================
-- KUIZO — Inventaire du mois
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-demo.sql)
-- On compte zone par zone, à plusieurs. Le patron valide : le stock est corrigé.
-- =============================================================

-- La salle peut compter certaines zones (le bar)
alter table public.zones add column if not exists salle_count boolean not null default false;
update public.zones set salle_count = true where lower(name) like '%bar%' and not salle_count;

create or replace function public.zones_bar_flag()
returns trigger language plpgsql as $$
begin
  if lower(new.name) like '%bar%' then new.salle_count := true; end if;
  return new;
end $$;
drop trigger if exists zones_bar on public.zones;
create trigger zones_bar before insert on public.zones for each row execute function public.zones_bar_flag();

-- Rappel : jour du mois (1 à 28), 0 = dernier jour du mois, vide = pas de rappel
alter table public.restaurants add column if not exists inventory_day smallint default 0
  check (inventory_day is null or inventory_day between 0 and 28);

-- ---------- Tables ----------

create table if not exists public.inventories (
  id             uuid primary key default gen_random_uuid(),
  restaurant_id  uuid not null references public.restaurants(id) on delete cascade,
  status         text not null default 'en_cours' check (status in ('en_cours', 'validee', 'annulee')),
  started_by     uuid default auth.uid() references auth.users(id) on delete set null,
  started_at     timestamptz not null default now(),
  closed_by      uuid references auth.users(id) on delete set null,
  closed_at      timestamptz,
  value_expected numeric(14,2),
  value_counted  numeric(14,2)
);
create index if not exists inventories_resto on public.inventories (restaurant_id, started_at desc);
create unique index if not exists inventories_open on public.inventories (restaurant_id) where status = 'en_cours';

-- Une zone de l'inventaire : qui la compte, et si c'est fini.
-- zone_key = id de la zone, ou 00000000-0000-0000-0000-000000000000 pour « Sans zone »
create table if not exists public.inventory_zones (
  inventory_id  uuid not null references public.inventories(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  zone_key      uuid not null,
  name          text not null,
  position      int not null default 0,
  salle         boolean not null default false,
  nb            int not null default 0,
  taken_by      uuid references auth.users(id) on delete set null,
  done          boolean not null default false,
  done_at       timestamptz,
  primary key (inventory_id, zone_key)
);

-- Une ligne = un produit compté
create table if not exists public.inventory_lines (
  inventory_id  uuid not null references public.inventories(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  zone_key      uuid not null,
  name          text not null,
  unit          text not null,
  price         numeric(12,2),
  expected      numeric(12,3) not null,
  counted       numeric(12,3) check (counted is null or counted >= 0),
  counted_by    uuid references auth.users(id) on delete set null,
  counted_at    timestamptz,
  line_id       uuid primary key default gen_random_uuid()
);
create unique index if not exists inventory_lines_product on public.inventory_lines (inventory_id, product_id);

alter table public.inventories     enable row level security;
alter table public.inventory_zones enable row level security;
alter table public.inventory_lines enable row level security;

-- Qui peut compter cette zone : patron et cuisine partout, la salle dans les zones « bar »
create or replace function public.inv_can_zone(r uuid, z uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_stock(r) or (
    exists (select 1 from members where restaurant_id = r and user_id = auth.uid() and role = 'salle')
    and exists (select 1 from zones where id = z and restaurant_id = r and salle_count));
$$;

drop policy if exists "inventaires: lecture" on public.inventories;
create policy "inventaires: lecture" on public.inventories for select using (public.is_member(restaurant_id));
drop policy if exists "inventaire zones: lecture" on public.inventory_zones;
create policy "inventaire zones: lecture" on public.inventory_zones for select using (public.is_member(restaurant_id));
drop policy if exists "inventaire lignes: lecture" on public.inventory_lines;
create policy "inventaire lignes: lecture" on public.inventory_lines for select using (public.inv_can_zone(restaurant_id, zone_key));

-- ---------- Actions ----------

create or replace function public.inv_open(p_inv uuid)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare r uuid;
begin
  select restaurant_id into r from inventories where id = p_inv and status = 'en_cours';
  if r is null then raise exception 'Cet inventaire est terminé'; end if;
  return r;
end $$;
revoke all on function public.inv_open(uuid) from public, anon, authenticated;

-- Commencer (ou reprendre) l'inventaire en cours
create or replace function public.inv_start(p_restaurant uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  if not (public.can_stock(p_restaurant) or exists (select 1 from zones z where z.restaurant_id = p_restaurant and public.inv_can_zone(p_restaurant, z.id))) then
    raise exception 'Accès refusé';
  end if;
  select id into i from inventories where restaurant_id = p_restaurant and status = 'en_cours';
  if i is not null then return i; end if;
  if not exists (select 1 from products where restaurant_id = p_restaurant) then raise exception 'Ajoute d''abord des produits au stock'; end if;
  insert into inventories (restaurant_id) values (p_restaurant) returning id into i;
  insert into inventory_zones (inventory_id, restaurant_id, zone_key, name, position, salle, nb)
    select i, p_restaurant, z.id, z.name, z.position, z.salle_count, (select count(*) from products p where p.zone_id = z.id)
    from zones z
    where z.restaurant_id = p_restaurant and exists (select 1 from products p where p.zone_id = z.id);
  if exists (select 1 from products where restaurant_id = p_restaurant and zone_id is null) then
    insert into inventory_zones (inventory_id, restaurant_id, zone_key, name, position, nb)
      values (i, p_restaurant, '00000000-0000-0000-0000-000000000000', 'Sans zone', 999,
              (select count(*) from products where restaurant_id = p_restaurant and zone_id is null));
  end if;
  return i;
end $$;

-- Prendre une zone (ou la lâcher)
create or replace function public.inv_take(p_inv uuid, p_zone uuid, p_take boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid := public.inv_open(p_inv); z record;
begin
  if not public.inv_can_zone(r, p_zone) then raise exception 'Accès refusé'; end if;
  select * into z from inventory_zones where inventory_id = p_inv and zone_key = p_zone for update;
  if z.inventory_id is null then raise exception 'Zone introuvable'; end if;
  if p_take then
    update inventory_zones set taken_by = auth.uid(), done = false, done_at = null where inventory_id = p_inv and zone_key = p_zone;
  elsif z.taken_by = auth.uid() then
    update inventory_zones set taken_by = null where inventory_id = p_inv and zone_key = p_zone;
  end if;
end $$;

-- Les produits d'une zone, avec ce que Kuizo pense avoir et ce qui a déjà été compté
create or replace function public.inv_zone_lines(p_inv uuid, p_zone uuid)
returns table (product_id uuid, name text, unit text, price numeric, barcode text, expected numeric, counted numeric, counted_by uuid)
language plpgsql stable security definer set search_path = public as $$
declare r uuid;
begin
  select restaurant_id into r from inventories where id = p_inv;
  if r is null or not public.inv_can_zone(r, p_zone) then raise exception 'Accès refusé'; end if;
  return query
    select p.id, p.name, p.unit, p.price, p.barcode,
      coalesce((select sum(l.qty) from lots l where l.product_id = p.id), 0)::numeric,
      il.counted, il.counted_by
    from products p
    left join inventory_lines il on il.inventory_id = p_inv and il.product_id = p.id
    where p.restaurant_id = r and coalesce(p.zone_id, '00000000-0000-0000-0000-000000000000') = p_zone
    order by lower(p.name);
end $$;

-- Noter ce qu'on a compté (vide = on efface)
create or replace function public.inv_set(p_inv uuid, p_product uuid, p_qty numeric)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid := public.inv_open(p_inv); p record; zk uuid; cur numeric;
begin
  select * into p from products where id = p_product and restaurant_id = r;
  if p.id is null then raise exception 'Produit introuvable'; end if;
  zk := coalesce(p.zone_id, '00000000-0000-0000-0000-000000000000');
  if not public.inv_can_zone(r, zk) then raise exception 'Accès refusé'; end if;
  if p_qty is null then
    delete from inventory_lines where inventory_id = p_inv and product_id = p_product;
    return;
  end if;
  if p_qty < 0 or p_qty > 1000000 then raise exception 'Quantité invalide'; end if;
  select coalesce(sum(qty), 0) into cur from lots where product_id = p_product;
  insert into inventory_lines (inventory_id, restaurant_id, product_id, zone_key, name, unit, price, expected, counted, counted_by, counted_at)
    values (p_inv, r, p_product, zk, p.name, p.unit, p.price, cur, p_qty, auth.uid(), now())
    on conflict (inventory_id, product_id) do update
      set counted = excluded.counted, expected = excluded.expected, counted_by = excluded.counted_by,
          counted_at = excluded.counted_at, zone_key = excluded.zone_key, price = excluded.price, unit = excluded.unit, name = excluded.name;
end $$;

-- Zone finie (ou rouverte)
create or replace function public.inv_zone_done(p_inv uuid, p_zone uuid, p_done boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid := public.inv_open(p_inv);
begin
  if not public.inv_can_zone(r, p_zone) then raise exception 'Accès refusé'; end if;
  update inventory_zones set done = p_done, done_at = case when p_done then now() end,
    taken_by = coalesce(taken_by, auth.uid())
    where inventory_id = p_inv and zone_key = p_zone;
end $$;

-- Le résultat : chaque produit, attendu, compté, écart (patron et cuisine)
create or replace function public.inv_report(p_inv uuid)
returns table (product_id uuid, name text, unit text, zone_name text, zone_pos int, price numeric, expected numeric, counted numeric, counted_by uuid)
language plpgsql stable security definer set search_path = public as $$
declare v record;
begin
  select * into v from inventories where id = p_inv;
  if v.id is null or not public.can_stock(v.restaurant_id) then raise exception 'Accès refusé'; end if;
  if v.status = 'en_cours' then
    return query
      select p.id, p.name, p.unit, coalesce(z.name, 'Sans zone'), coalesce(z.position, 999), p.price,
        coalesce(il.expected, (select sum(l.qty) from lots l where l.product_id = p.id), 0)::numeric,
        il.counted, il.counted_by
      from products p
      left join zones z on z.id = p.zone_id
      left join inventory_lines il on il.inventory_id = p_inv and il.product_id = p.id
      where p.restaurant_id = v.restaurant_id
      order by 5, lower(p.name);
  else
    return query
      select il.product_id, il.name, il.unit, coalesce(iz.name, 'Sans zone'), coalesce(iz.position, 999), il.price,
        il.expected, il.counted, il.counted_by
      from inventory_lines il
      left join inventory_zones iz on iz.inventory_id = il.inventory_id and iz.zone_key = il.zone_key
      where il.inventory_id = p_inv
      order by 5, lower(il.name);
  end if;
end $$;

-- Le patron valide : le stock prend les quantités comptées
-- (ce qui a bougé pendant le comptage est gardé : nouveau stock = compté + mouvements depuis le comptage)
create or replace function public.inv_validate(p_inv uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid := public.inv_open(p_inv); l record; cur numeric;
begin
  if not public.is_patron(r) then raise exception 'Seul le patron peut valider l''inventaire'; end if;
  if not exists (select 1 from inventory_lines where inventory_id = p_inv and counted is not null) then
    raise exception 'Rien n''a encore été compté';
  end if;
  perform 1 from inventories where id = p_inv for update;
  for l in select * from inventory_lines where inventory_id = p_inv and counted is not null and product_id is not null loop
    select coalesce(sum(qty), 0) into cur from lots where product_id = l.product_id;
    perform public.stock_count(l.product_id, greatest(0, l.counted + (cur - l.expected)));
  end loop;
  -- Les produits pas comptés restent tels quels, on les garde dans le rapport
  insert into inventory_lines (inventory_id, restaurant_id, product_id, zone_key, name, unit, price, expected, counted)
    select p_inv, r, p.id, coalesce(p.zone_id, '00000000-0000-0000-0000-000000000000'), p.name, p.unit, p.price,
      coalesce((select sum(x.qty) from lots x where x.product_id = p.id), 0), null
    from products p
    where p.restaurant_id = r and not exists (select 1 from inventory_lines il where il.inventory_id = p_inv and il.product_id = p.id);
  update inventories set status = 'validee', closed_by = auth.uid(), closed_at = now(),
    value_expected = (select coalesce(sum(expected * coalesce(price, 0)), 0) from inventory_lines where inventory_id = p_inv),
    value_counted  = (select coalesce(sum(coalesce(counted, expected) * coalesce(price, 0)), 0) from inventory_lines where inventory_id = p_inv)
    where id = p_inv;
end $$;

-- Le patron annule un inventaire en cours
create or replace function public.inv_cancel(p_inv uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid := public.inv_open(p_inv);
begin
  if not public.is_patron(r) then raise exception 'Seul le patron peut annuler l''inventaire'; end if;
  delete from inventory_lines where inventory_id = p_inv;
  update inventories set status = 'annulee', closed_by = auth.uid(), closed_at = now() where id = p_inv;
end $$;

revoke all on function public.inv_start(uuid) from public, anon;
revoke all on function public.inv_take(uuid, uuid, boolean) from public, anon;
revoke all on function public.inv_zone_lines(uuid, uuid) from public, anon;
revoke all on function public.inv_set(uuid, uuid, numeric) from public, anon;
revoke all on function public.inv_zone_done(uuid, uuid, boolean) from public, anon;
revoke all on function public.inv_report(uuid) from public, anon;
revoke all on function public.inv_validate(uuid) from public, anon;
revoke all on function public.inv_cancel(uuid) from public, anon;
grant execute on function public.inv_start(uuid), public.inv_take(uuid, uuid, boolean), public.inv_zone_lines(uuid, uuid),
  public.inv_set(uuid, uuid, numeric), public.inv_zone_done(uuid, uuid, boolean), public.inv_report(uuid),
  public.inv_validate(uuid), public.inv_cancel(uuid), public.inv_can_zone(uuid, uuid) to authenticated;
grant select on public.inventories, public.inventory_zones, public.inventory_lines to authenticated;

-- ---------- Démo : un inventaire validé à la fin du mois dernier ----------

create or replace function public.seed_demo_inventaire(r uuid)
returns void language plpgsql security definer set search_path = public as $$
declare i uuid; me uuid := auth.uid(); sam uuid; lea uuid;
  t timestamptz := (date_trunc('month', current_date) - interval '1 day' + interval '22 hours');
begin
  select user_id into sam from members where restaurant_id = r and display_name = 'Sam';
  select user_id into lea from members where restaurant_id = r and display_name = 'Léa';
  insert into inventories (restaurant_id, status, started_by, started_at, closed_by, closed_at)
    values (r, 'validee', me, t - interval '90 minutes', me, t) returning id into i;
  insert into inventory_zones (inventory_id, restaurant_id, zone_key, name, position, salle, nb, taken_by, done, done_at)
    select i, r, z.id, z.name, z.position, z.salle_count, (select count(*) from products p where p.zone_id = z.id), case when z.salle_count then coalesce(lea, me) else coalesce(sam, me) end, true, t - interval '10 minutes'
    from zones z where z.restaurant_id = r;
  insert into inventory_lines (inventory_id, restaurant_id, product_id, zone_key, name, unit, price, expected, counted, counted_by, counted_at)
    select i, r, p.id, coalesce(p.zone_id, '00000000-0000-0000-0000-000000000000'), p.name, p.unit, p.price, x.e, x.c,
      case when z.salle_count then coalesce(lea, me) else coalesce(sam, me) end, t - interval '30 minutes'
    from (values
      ('Crème liquide 35 %', 6.0, 5.0), ('Beurre doux', 4.0, 4.0), ('Œufs fermiers', 60, 54), ('Tomates anciennes', 8, 6.5),
      ('Courgettes', 5, 5), ('Basilic', 4, 2), ('Saint-Marcellin', 12, 12), ('Parmesan', 2.5, 2.3),
      ('Filets de daurade', 4, 3.6), ('Noix de Saint-Jacques', 2, 2), ('Farine T55', 20, 21), ('Huile d''olive', 6, 5),
      ('Citrons', 40, 34), ('Picpoul de Pinet', 30, 28), ('Sirop de menthe', 3, 3)
    ) as x(n, e, c)
    join products p on p.restaurant_id = r and p.name = x.n
    left join zones z on z.id = p.zone_id;
  update inventories set
    value_expected = (select coalesce(sum(expected * coalesce(price, 0)), 0) from inventory_lines where inventory_id = i),
    value_counted  = (select coalesce(sum(coalesce(counted, expected) * coalesce(price, 0)), 0) from inventory_lines where inventory_id = i)
    where id = i;
end $$;
revoke all on function public.seed_demo_inventaire(uuid) from public, anon, authenticated;

create or replace function public.create_demo_restaurant()
returns uuid language plpgsql security definer set search_path = public as $$
declare r uuid; n int; nm text;
begin
  if not public.is_kuizo_admin() then raise exception 'Accès refusé'; end if;
  select count(*) into n from restaurants where owner_id = auth.uid() and is_demo;
  if n >= 5 then raise exception 'Tu as déjà 5 restos démo'; end if;
  nm := case when n = 0 then 'La Tonnelle (démo)' else 'La Tonnelle (démo ' || (n + 1) || ')' end;
  perform set_config('kuizo.sys', 'on', true);
  insert into restaurants (name, city, owner_id, plan, is_demo) values (nm, 'Montpellier', auth.uid(), 'gratuit', true) returning id into r;
  insert into members (restaurant_id, user_id, role, display_name)
    select r, auth.uid(), 'patron', coalesce((select display_name from members where user_id = auth.uid() order by created_at limit 1), 'Moi');
  perform public.seed_demo(r);
  perform public.seed_demo_plus(r);
  perform public.seed_demo_inventaire(r);
  return r;
end $$;

create or replace function public.demo_reset(p_restaurant uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_kuizo_admin() or not public.is_member(p_restaurant)
     or not exists (select 1 from restaurants where id = p_restaurant and is_demo) then
    raise exception 'Accès refusé';
  end if;
  perform set_config('kuizo.rx', 'on', true);
  delete from inventories where restaurant_id = p_restaurant;
  delete from daily_specials where restaurant_id = p_restaurant;
  delete from recipe_items where restaurant_id = p_restaurant;
  delete from recipes where restaurant_id = p_restaurant;
  delete from swap_requests where restaurant_id = p_restaurant;
  delete from leave_requests where restaurant_id = p_restaurant;
  delete from availability where restaurant_id = p_restaurant;
  delete from time_entries where restaurant_id = p_restaurant;
  delete from shifts where restaurant_id = p_restaurant;
  delete from shift_templates where restaurant_id = p_restaurant;
  delete from member_contracts where restaurant_id = p_restaurant;
  delete from ai_usage where restaurant_id = p_restaurant;
  delete from price_changes where restaurant_id = p_restaurant;
  delete from orders where restaurant_id = p_restaurant;
  delete from movements where restaurant_id = p_restaurant;
  delete from lots where restaurant_id = p_restaurant;
  delete from product_suppliers where restaurant_id = p_restaurant;
  delete from products where restaurant_id = p_restaurant;
  delete from suppliers where restaurant_id = p_restaurant;
  delete from zones where restaurant_id = p_restaurant;
  perform public.seed_demo(p_restaurant);
  perform public.seed_demo_plus(p_restaurant);
  perform public.seed_demo_inventaire(p_restaurant);
end $$;
