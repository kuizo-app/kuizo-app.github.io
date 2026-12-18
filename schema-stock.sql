-- =============================================================
-- KUIZO — Étape 2 : le stock (zones, produits, lots avec DLC, historique)
-- À coller dans Supabase > SQL Editor > New query > Run (après schema.sql)
-- =============================================================

create or replace function public.can_stock(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where restaurant_id = r and user_id = auth.uid() and role in ('patron', 'cuisine'));
$$;

create table if not exists public.zones (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 40),
  position      int not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  zone_id       uuid references public.zones(id) on delete set null,
  name          text not null check (char_length(name) between 1 and 80),
  unit          text not null default 'kg' check (unit in ('kg', 'g', 'L', 'cl', 'pièce', 'botte', 'boîte', 'bouteille')),
  min_qty       numeric(12,3) not null default 0 check (min_qty >= 0),
  price         numeric(12,2) check (price is null or price >= 0),
  supplier      text check (supplier is null or char_length(supplier) <= 80),
  barcode       text check (barcode is null or barcode ~ '^[0-9]{6,14}$'),
  image_url     text check (image_url is null or image_url ~ '^https://'),
  created_at    timestamptz not null default now()
);
create index if not exists products_resto on public.products (restaurant_id);
create unique index if not exists products_resto_barcode on public.products (restaurant_id, barcode) where barcode is not null;

create table if not exists public.lots (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  qty           numeric(12,3) not null check (qty > 0),
  dlc           date,
  created_at    timestamptz not null default now()
);
create index if not exists lots_product on public.lots (product_id);

create table if not exists public.movements (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  kind          text not null check (kind in ('entree', 'sortie', 'inventaire', 'perte')),
  qty_delta     numeric(12,3) not null,
  user_id       uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists movements_product on public.movements (product_id, created_at desc);

alter table public.zones     enable row level security;
alter table public.products  enable row level security;
alter table public.lots      enable row level security;
alter table public.movements enable row level security;

drop policy if exists "zones: cuisine et patron" on public.zones;
create policy "zones: cuisine et patron" on public.zones
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

drop policy if exists "produits: cuisine et patron" on public.products;
create policy "produits: cuisine et patron" on public.products
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

drop policy if exists "lots: lecture" on public.lots;
create policy "lots: lecture" on public.lots
  for select using (public.can_stock(restaurant_id));

drop policy if exists "mouvements: lecture" on public.movements;
create policy "mouvements: lecture" on public.movements
  for select using (public.can_stock(restaurant_id));

create or replace function public.check_product_zone()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.zone_id is not null and not exists (select 1 from zones where id = new.zone_id and restaurant_id = new.restaurant_id) then
    raise exception 'Zone invalide';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then
    raise exception 'Impossible de changer de restaurant';
  end if;
  return new;
end $$;
drop trigger if exists products_check_zone on public.products;
create trigger products_check_zone before insert or update on public.products
  for each row execute function public.check_product_zone();

create or replace function public.check_zone_resto()
returns trigger language plpgsql as $$
begin
  if new.restaurant_id <> old.restaurant_id then raise exception 'Impossible de changer de restaurant'; end if;
  return new;
end $$;
drop trigger if exists zones_check_resto on public.zones;
create trigger zones_check_resto before update on public.zones
  for each row execute function public.check_zone_resto();

create or replace function public.default_zones(r uuid)
returns void language sql security definer set search_path = public as $$
  insert into zones (restaurant_id, name, position)
  select r, z.name, z.pos from (values ('Chambre froide', 1), ('Congélateur', 2), ('Réserve sèche', 3), ('Bar', 4)) as z(name, pos)
  where not exists (select 1 from zones where restaurant_id = r);
$$;

create or replace function public.restaurants_default_zones()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.default_zones(new.id);
  return new;
end $$;
drop trigger if exists restaurants_zones on public.restaurants;
create trigger restaurants_zones after insert on public.restaurants
  for each row execute function public.restaurants_default_zones();

select public.default_zones(id) from public.restaurants;

create or replace function public.stock_in(p_product uuid, p_qty numeric, p_dlc date default null)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  select restaurant_id into r from products where id = p_product;
  if r is null or not public.can_stock(r) then raise exception 'Accès refusé'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Quantité invalide'; end if;
  insert into lots (restaurant_id, product_id, qty, dlc) values (r, p_product, p_qty, p_dlc);
  insert into movements (restaurant_id, product_id, kind, qty_delta) values (r, p_product, 'entree', p_qty);
end $$;

create or replace function public.take_from_lots(p_product uuid, p_qty numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare left_qty numeric := p_qty; l record;
begin
  for l in select * from lots where product_id = p_product order by dlc asc nulls last, created_at asc for update loop
    exit when left_qty <= 0;
    if l.qty <= left_qty then
      left_qty := left_qty - l.qty;
      delete from lots where id = l.id;
    else
      update lots set qty = qty - left_qty where id = l.id;
      left_qty := 0;
    end if;
  end loop;
  return p_qty - left_qty;
end $$;
revoke all on function public.take_from_lots(uuid, numeric) from public, anon, authenticated;

create or replace function public.stock_use(p_product uuid, p_qty numeric, p_kind text default 'sortie')
returns numeric language plpgsql security definer set search_path = public as $$
declare r uuid; taken numeric;
begin
  select restaurant_id into r from products where id = p_product;
  if r is null or not public.can_stock(r) then raise exception 'Accès refusé'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Quantité invalide'; end if;
  if p_kind not in ('sortie', 'perte') then raise exception 'Type invalide'; end if;
  taken := public.take_from_lots(p_product, p_qty);
  if taken > 0 then
    insert into movements (restaurant_id, product_id, kind, qty_delta) values (r, p_product, p_kind, -taken);
  end if;
  return taken;
end $$;

create or replace function public.stock_count(p_product uuid, p_real numeric)
returns void language plpgsql security definer set search_path = public as $$
declare r uuid; cur numeric; diff numeric;
begin
  select restaurant_id into r from products where id = p_product;
  if r is null or not public.can_stock(r) then raise exception 'Accès refusé'; end if;
  if p_real is null or p_real < 0 then raise exception 'Quantité invalide'; end if;
  select coalesce(sum(qty), 0) into cur from lots where product_id = p_product;
  diff := p_real - cur;
  if diff = 0 then return; end if;
  if diff > 0 then
    insert into lots (restaurant_id, product_id, qty, dlc) values (r, p_product, diff, null);
  else
    perform public.take_from_lots(p_product, -diff);
  end if;
  insert into movements (restaurant_id, product_id, kind, qty_delta) values (r, p_product, 'inventaire', diff);
end $$;

create or replace function public.lot_discard(p_lot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l record;
begin
  select * into l from lots where id = p_lot;
  if l.id is null or not public.can_stock(l.restaurant_id) then raise exception 'Accès refusé'; end if;
  delete from lots where id = p_lot;
  insert into movements (restaurant_id, product_id, kind, qty_delta) values (l.restaurant_id, l.product_id, 'perte', -l.qty);
end $$;

revoke all on function public.stock_in(uuid, numeric, date) from public, anon;
revoke all on function public.stock_use(uuid, numeric, text) from public, anon;
revoke all on function public.stock_count(uuid, numeric) from public, anon;
revoke all on function public.lot_discard(uuid) from public, anon;
revoke all on function public.default_zones(uuid) from public, anon, authenticated;
grant execute on function public.stock_in(uuid, numeric, date) to authenticated;
grant execute on function public.stock_use(uuid, numeric, text) to authenticated;
grant execute on function public.stock_count(uuid, numeric) to authenticated;
grant execute on function public.lot_discard(uuid) to authenticated;
