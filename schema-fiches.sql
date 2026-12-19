-- =============================================================
-- KUIZO — Étape 4 : fiches techniques (plats et sous-recettes) et coût matière
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-postes.sql)
-- =============================================================

-- Objectif de coût matière du resto (en % du prix de vente HT)
alter table public.restaurants add column if not exists food_cost_target numeric(5,2) not null default 30 check (food_cost_target between 1 and 100);

-- Une fiche : un plat (1 portion, avec prix de vente) ou une sous-recette (sauce, fond, pâte : donne X kg / L / pièces)
create table if not exists public.recipes (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  kind          text not null default 'plat' check (kind in ('plat', 'sous')),
  category      text check (category is null or category in ('Entrée', 'Plat', 'Dessert', 'Boisson', 'Autre')),
  price         numeric(12,2) check (price is null or price >= 0),
  vat           numeric(4,2) not null default 10 check (vat in (0, 5.5, 10, 20)),
  yield_qty     numeric(12,3) not null default 1 check (yield_qty > 0),
  yield_unit    text not null default 'pièce' check (yield_unit in ('kg', 'g', 'L', 'cl', 'pièce', 'botte', 'boîte', 'bouteille')),
  created_at    timestamptz not null default now()
);
create index if not exists recipes_resto on public.recipes (restaurant_id);
create unique index if not exists recipes_resto_name on public.recipes (restaurant_id, lower(name));

-- Les ingrédients : un produit du stock OU une sous-recette, avec sa quantité et son unité
create table if not exists public.recipe_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  recipe_id     uuid not null references public.recipes(id) on delete cascade,
  product_id    uuid references public.products(id) on delete cascade,
  sub_recipe_id uuid references public.recipes(id) on delete cascade,
  qty           numeric(12,3) not null check (qty > 0),
  unit          text not null check (unit in ('kg', 'g', 'L', 'cl', 'pièce', 'botte', 'boîte', 'bouteille')),
  position      int not null default 0,
  check ((product_id is null) <> (sub_recipe_id is null))
);
create index if not exists recipe_items_recipe on public.recipe_items (recipe_id);

alter table public.recipes      enable row level security;
alter table public.recipe_items enable row level security;

drop policy if exists "fiches: cuisine et patron" on public.recipes;
create policy "fiches: cuisine et patron" on public.recipes
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));
drop policy if exists "ingredients: cuisine et patron" on public.recipe_items;
create policy "ingredients: cuisine et patron" on public.recipe_items
  for all using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));

-- Conversion d'unités : g <-> kg, cl <-> L ; renvoie null si impossible
create or replace function public.unit_factor(p_from text, p_to text)
returns numeric language sql immutable as $$
  select case
    when p_from = p_to then 1
    when p_from = 'g'  and p_to = 'kg' then 0.001
    when p_from = 'kg' and p_to = 'g'  then 1000
    when p_from = 'cl' and p_to = 'L'  then 0.01
    when p_from = 'L'  and p_to = 'cl' then 100
    else null end;
$$;

create or replace function public.check_recipe()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then raise exception 'Impossible de changer de restaurant'; end if;
  if tg_op = 'UPDATE' and new.kind <> old.kind and new.kind = 'plat'
     and exists (select 1 from recipe_items where sub_recipe_id = new.id) then
    raise exception 'Cette sous-recette est utilisée dans un plat';
  end if;
  return new;
end $$;
drop trigger if exists recipes_check on public.recipes;
create trigger recipes_check before update on public.recipes
  for each row execute function public.check_recipe();

-- Un ingrédient : même restaurant, unité compatible, et pas de boucle (A dans B dans A)
create or replace function public.check_recipe_item()
returns trigger language plpgsql security definer set search_path = public as $$
declare base_unit text; loops boolean;
begin
  if not exists (select 1 from recipes where id = new.recipe_id and restaurant_id = new.restaurant_id) then
    raise exception 'Fiche invalide';
  end if;
  if new.product_id is not null then
    select unit into base_unit from products where id = new.product_id and restaurant_id = new.restaurant_id;
    if base_unit is null then raise exception 'Produit invalide'; end if;
  else
    select yield_unit into base_unit from recipes where id = new.sub_recipe_id and restaurant_id = new.restaurant_id and kind = 'sous';
    if base_unit is null then raise exception 'Sous-recette invalide'; end if;
    with recursive down(id, depth) as (
      select new.sub_recipe_id, 1
      union all
      select i.sub_recipe_id, d.depth + 1 from down d join recipe_items i on i.recipe_id = d.id
      where i.sub_recipe_id is not null and d.depth < 20
    )
    select exists (select 1 from down where id = new.recipe_id) into loops;
    if loops then raise exception 'Une sous-recette ne peut pas se contenir elle-même'; end if;
  end if;
  if public.unit_factor(new.unit, base_unit) is null then
    raise exception 'Unité incompatible (% au lieu de %)', new.unit, base_unit;
  end if;
  return new;
end $$;
drop trigger if exists recipe_items_check on public.recipe_items;
create trigger recipe_items_check before insert or update on public.recipe_items
  for each row execute function public.check_recipe_item();

-- « J'ai préparé » : retire du stock tous les ingrédients (sous-recettes comprises).
-- p_qty = nombre de portions pour un plat, ou quantité produite (dans son unité) pour une sous-recette.
-- Renvoie la liste de ce qui manquait dans le stock.
create or replace function public.recipe_make(p_recipe uuid, p_qty numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; need record; taken numeric; short jsonb := '[]'::jsonb;
begin
  select * into r from recipes where id = p_recipe;
  if r.id is null or not public.can_stock(r.restaurant_id) then raise exception 'Accès refusé'; end if;
  if p_qty is null or p_qty <= 0 or p_qty > 10000 then raise exception 'Quantité invalide'; end if;

  for need in
    with recursive ex(product_id, sub_id, qty, depth) as (
      select i.product_id, i.sub_recipe_id,
             i.qty * public.unit_factor(i.unit, coalesce(p.unit, s.yield_unit)) * (p_qty / case when r.kind = 'sous' then r.yield_qty else 1 end),
             1
      from recipe_items i
      left join products p on p.id = i.product_id
      left join recipes s on s.id = i.sub_recipe_id
      where i.recipe_id = p_recipe
      union all
      select i.product_id, i.sub_recipe_id,
             i.qty * public.unit_factor(i.unit, coalesce(p.unit, s2.yield_unit)) * (ex.qty / s.yield_qty),
             ex.depth + 1
      from ex
      join recipes s on s.id = ex.sub_id
      join recipe_items i on i.recipe_id = s.id
      left join products p on p.id = i.product_id
      left join recipes s2 on s2.id = i.sub_recipe_id
      where ex.depth < 20
    )
    select ex.product_id, sum(ex.qty) as q, max(p.name) as name, max(p.unit) as unit
    from ex join products p on p.id = ex.product_id
    group by ex.product_id
  loop
    taken := public.take_from_lots(need.product_id, round(need.q, 3));
    if taken > 0 then
      insert into movements (restaurant_id, product_id, kind, qty_delta) values (r.restaurant_id, need.product_id, 'sortie', -taken);
    end if;
    if taken < round(need.q, 3) then
      short := short || jsonb_build_object('name', need.name, 'missing', round(need.q, 3) - taken, 'unit', need.unit);
    end if;
  end loop;
  return short;
end $$;

-- Le patron change l'objectif de coût matière
create or replace function public.set_food_cost_target(p_restaurant uuid, p_target numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_patron(p_restaurant) then raise exception 'Seul le patron peut changer l''objectif'; end if;
  if p_target is null or p_target < 1 or p_target > 100 then raise exception 'Objectif invalide'; end if;
  update restaurants set food_cost_target = p_target where id = p_restaurant;
end $$;

revoke all on function public.recipe_make(uuid, numeric) from public, anon;
revoke all on function public.set_food_cost_target(uuid, numeric) from public, anon;
grant execute on function public.recipe_make(uuid, numeric) to authenticated;
grant execute on function public.set_food_cost_target(uuid, numeric) to authenticated;
grant execute on function public.unit_factor(text, text) to authenticated;
