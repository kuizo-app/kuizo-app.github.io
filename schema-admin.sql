-- =============================================================
-- KUIZO — Outils réservés : admin, resto démo, codes gratuits à vie
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-commandes.sql)
-- =============================================================

-- ---------- Formule et resto démo ----------

alter table public.restaurants add column if not exists plan text not null default 'essai' check (plan in ('essai', 'gratuit'));
alter table public.restaurants add column if not exists is_demo boolean not null default false;

-- La formule et le mode démo ne changent que par les fonctions ci-dessous (pas depuis l'appli)
create or replace function public.protect_restaurant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('kuizo.sys', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    new.plan := 'essai'; new.is_demo := false;
  else
    new.plan := old.plan; new.is_demo := old.is_demo; new.owner_id := old.owner_id;
  end if;
  return new;
end $$;
drop trigger if exists restaurants_protect on public.restaurants;
create trigger restaurants_protect before insert or update on public.restaurants
  for each row execute function public.protect_restaurant();

-- Les fonctions spéciales peuvent changer un rôle sans les règles habituelles
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.restaurant_id <> old.restaurant_id or new.user_id <> old.user_id then
    raise exception 'Impossible de changer de restaurant ou de compte ici';
  end if;
  if coalesce(current_setting('kuizo.sys', true), '') = 'on' then return new; end if;
  if new.role <> old.role and not public.is_patron(old.restaurant_id) then
    raise exception 'Seul le patron peut changer un rôle';
  end if;
  if new.job_title is distinct from old.job_title and not public.is_patron(old.restaurant_id) then
    raise exception 'Seul le patron peut changer un poste';
  end if;
  if new.role <> old.role and old.role = 'patron'
     and (select count(*) from members where restaurant_id = old.restaurant_id and role = 'patron') = 1 then
    raise exception 'Il faut garder au moins un patron';
  end if;
  return new;
end $$;

-- ---------- Admins Kuizo ----------
-- Personne ne peut s'ajouter depuis l'appli : uniquement ici, dans le SQL Editor.

create table if not exists public.kuizo_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.kuizo_admins enable row level security;

create or replace function public.is_kuizo_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from kuizo_admins where user_id = auth.uid());
$$;

-- ---------- Codes gratuits à vie ----------

create table if not exists public.access_codes (
  code       text primary key,
  plan       text not null default 'gratuit' check (plan in ('gratuit')),
  max_uses   int not null default 1 check (max_uses between 1 and 1000),
  uses       int not null default 0,
  note       text check (note is null or char_length(note) <= 80),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.access_codes enable row level security;

create table if not exists public.code_uses (
  code          text not null references public.access_codes(code) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  primary key (code, restaurant_id)
);
alter table public.code_uses enable row level security;

create or replace function public.create_access_code(p_uses int default 1, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare c text; h text;
begin
  if not public.is_kuizo_admin() then raise exception 'Accès refusé'; end if;
  loop
    h := upper(replace(gen_random_uuid()::text, '-', ''));
    c := 'KUIZO-' || substr(h, 1, 4) || '-' || substr(h, 5, 4) || '-' || substr(h, 9, 4);
    exit when not exists (select 1 from access_codes where code = c);
  end loop;
  insert into access_codes (code, max_uses, note, created_by) values (c, greatest(1, least(coalesce(p_uses, 1), 1000)), nullif(trim(p_note), ''), auth.uid());
  return c;
end $$;

create or replace function public.list_access_codes()
returns table (code text, max_uses int, uses int, note text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_kuizo_admin() then raise exception 'Accès refusé'; end if;
  return query select a.code, a.max_uses, a.uses, a.note, a.created_at from access_codes a order by a.created_at desc limit 100;
end $$;

create or replace function public.delete_access_code(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_kuizo_admin() then raise exception 'Accès refusé'; end if;
  delete from access_codes where code = p_code;
end $$;

-- Le patron entre un code : son restaurant passe gratuit à vie
create or replace function public.redeem_code(p_restaurant uuid, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare a record; c text := upper(trim(coalesce(p_code, '')));
begin
  if not public.is_patron(p_restaurant) then raise exception 'Seul le patron peut entrer un code'; end if;
  select * into a from access_codes where code = c for update;
  if a.code is null then raise exception 'Code inconnu'; end if;
  if exists (select 1 from code_uses where code = c and restaurant_id = p_restaurant) then return a.plan; end if;
  if a.uses >= a.max_uses then raise exception 'Ce code a déjà été utilisé'; end if;
  update access_codes set uses = uses + 1 where code = c;
  insert into code_uses (code, restaurant_id, user_id) values (c, p_restaurant, auth.uid());
  perform set_config('kuizo.sys', 'on', true);
  update restaurants set plan = a.plan where id = p_restaurant;
  return a.plan;
end $$;

-- ---------- Resto démo ----------

-- Remplit un resto avec des fausses données (dates calculées à partir d'aujourd'hui)
create or replace function public.seed_demo(r uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  zf uuid; zc uuid; zr uuid; zb uuid;
  s_metro uuid; s_prim uuid; s_maree uuid; s_from uuid; s_cave uuid;
  o uuid; p record; me uuid := auth.uid();
begin
  perform set_config('kuizo.rx', 'on', true);
  perform public.default_zones(r);
  select id into zf from zones where restaurant_id = r and name = 'Chambre froide';
  select id into zc from zones where restaurant_id = r and name = 'Congélateur';
  select id into zr from zones where restaurant_id = r and name = 'Réserve sèche';
  select id into zb from zones where restaurant_id = r and name = 'Bar';

  insert into suppliers (restaurant_id, name, phone, email, delivery_days, cutoff_time, cutoff_days_before, min_order)
    values (r, 'Metro', '04 67 00 00 01', 'commandes@exemple-metro.fr', '{2,5}', '14:00', 1, 150) returning id into s_metro;
  insert into suppliers (restaurant_id, name, phone, delivery_days, cutoff_time, cutoff_days_before)
    values (r, 'Primeur du marché', '06 00 00 00 02', '{1,2,3,4,5,6}', '18:00', 1) returning id into s_prim;
  insert into suppliers (restaurant_id, name, email, delivery_days, cutoff_time, cutoff_days_before, min_order)
    values (r, 'Marée du Sud', 'pro@exemple-maree.fr', '{3,6}', '11:00', 1, 80) returning id into s_maree;
  insert into suppliers (restaurant_id, name, phone, delivery_days, cutoff_time, cutoff_days_before)
    values (r, 'Fromagerie Paul', '06 00 00 00 04', '{4}', '12:00', 2) returning id into s_from;
  insert into suppliers (restaurant_id, name, phone, email, delivery_days, min_order)
    values (r, 'Cave Martin', '04 67 00 00 05', 'cave@exemple-martin.fr', '{1}', 200) returning id into s_cave;

  insert into products (restaurant_id, zone_id, name, unit, min_qty, ideal_qty, price, supplier_id, supplier) values
    (r, zf, 'Crème liquide 35 %', 'L', 2, 8, 4.20, s_metro, 'Metro'),
    (r, zf, 'Beurre doux', 'kg', 2, 6, 9.50, s_metro, 'Metro'),
    (r, zf, 'Œufs fermiers', 'pièce', 30, 90, 0.32, s_prim, 'Primeur du marché'),
    (r, zf, 'Tomates anciennes', 'kg', 5, 12, 4.80, s_prim, 'Primeur du marché'),
    (r, zf, 'Courgettes', 'kg', 3, 8, 2.60, s_prim, 'Primeur du marché'),
    (r, zf, 'Basilic', 'botte', 3, 8, 1.50, s_prim, 'Primeur du marché'),
    (r, zf, 'Saint-Marcellin', 'pièce', 6, 18, 2.10, s_from, 'Fromagerie Paul'),
    (r, zf, 'Parmesan', 'kg', 1, 3, 24.00, s_from, 'Fromagerie Paul'),
    (r, zc, 'Filets de daurade', 'kg', 3, 6, 18.00, s_maree, 'Marée du Sud'),
    (r, zc, 'Noix de Saint-Jacques', 'kg', 1, 3, 42.00, s_maree, 'Marée du Sud'),
    (r, zr, 'Farine T55', 'kg', 5, 25, 0.90, s_metro, 'Metro'),
    (r, zr, 'Huile d''olive', 'L', 3, 10, 8.50, s_metro, 'Metro'),
    (r, zb, 'Citrons', 'pièce', 20, 60, 0.30, s_prim, 'Primeur du marché'),
    (r, zb, 'Picpoul de Pinet', 'bouteille', 12, 36, 6.90, s_cave, 'Cave Martin'),
    (r, zb, 'Sirop de menthe', 'bouteille', 2, 4, 5.20, s_cave, 'Cave Martin');

  insert into product_suppliers (restaurant_id, product_id, supplier_id, price)
    select r, id, supplier_id, price from products where restaurant_id = r;
  insert into product_suppliers (restaurant_id, product_id, supplier_id, price)
    select r, id, s_metro, 26.00 from products where restaurant_id = r and name = 'Parmesan';
  insert into product_suppliers (restaurant_id, product_id, supplier_id, price)
    select r, id, s_metro, 0.35 from products where restaurant_id = r and name = 'Citrons';

  -- Stock : un peu de tout (à utiliser vite, périmé, sous le seuil, OK)
  insert into lots (restaurant_id, product_id, qty, dlc)
    select r, pr.id, x.qty, case when x.d is null then null else current_date + x.d end
    from (values
      ('Crème liquide 35 %', 2.0, 1), ('Crème liquide 35 %', 3.0, 8),
      ('Beurre doux', 1.5, 12),
      ('Œufs fermiers', 48, 10),
      ('Tomates anciennes', 3.5, 3),
      ('Courgettes', 6, 5),
      ('Basilic', 2, 2),
      ('Saint-Marcellin', 8, 0),
      ('Parmesan', 2.2, 40),
      ('Filets de daurade', 1.2, -1), ('Filets de daurade', 2.4, 60),
      ('Noix de Saint-Jacques', 1.5, 90),
      ('Farine T55', 18, null),
      ('Huile d''olive', 4, null),
      ('Citrons', 14, 9),
      ('Picpoul de Pinet', 30, null),
      ('Sirop de menthe', 3, null)
    ) as x(name, qty, d)
    join products pr on pr.restaurant_id = r and pr.name = x.name;

  insert into movements (restaurant_id, product_id, kind, qty_delta, user_id, created_at)
    select r, pr.id, x.kind, x.q, me, now() - make_interval(hours => x.h)
    from (values
      ('Crème liquide 35 %', 'sortie', -1.5, 3), ('Tomates anciennes', 'sortie', -2.0, 5),
      ('Basilic', 'perte', -1.0, 20), ('Beurre doux', 'sortie', -0.5, 26), ('Citrons', 'sortie', -10.0, 30)
    ) as x(name, kind, q, h)
    join products pr on pr.restaurant_id = r and pr.name = x.name;

  -- Commandes reçues (deux mois d'historique)
  for p in select * from (values
      (s_metro, 3, 186.40), (s_prim, 5, 92.30), (s_maree, 8, 141.00), (s_metro, 17, 224.10),
      (s_from, 20, 63.80), (s_cave, 24, 331.20), (s_prim, 33, 104.60), (s_metro, 38, 198.00), (s_maree, 45, 126.00)
    ) as x(sid, days, total) loop
    insert into orders (restaurant_id, supplier_id) values (r, p.sid) returning id into o;
    insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price, received_qty)
      select r, o, pr.id, greatest(1, round(p.total / 3 / pr.price)), pr.price, greatest(1, round(p.total / 3 / pr.price))
      from products pr where pr.restaurant_id = r and pr.supplier_id = p.sid order by pr.name limit 3;
    update orders set status = 'recue', created_at = now() - make_interval(days => p.days + 1),
      sent_at = now() - make_interval(days => p.days + 1), sent_by = me,
      received_at = now() - make_interval(days => p.days), received_by = me, total = p.total
      where id = o;
  end loop;

  -- Une commande envoyée hier, en attente de livraison
  insert into orders (restaurant_id, supplier_id, note) values (r, s_maree, 'Livrer avant 10 h, merci') returning id into o;
  insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price)
    select r, o, id, 3, price from products where restaurant_id = r and name = 'Filets de daurade';
  insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price)
    select r, o, id, 1, price from products where restaurant_id = r and name = 'Noix de Saint-Jacques';
  update orders set status = 'envoyee', sent_at = now() - interval '20 hours', sent_by = me where id = o;

  -- Un brouillon à envoyer
  insert into orders (restaurant_id, supplier_id) values (r, s_prim) returning id into o;
  insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price)
    select r, o, id, 8, price from products where restaurant_id = r and name = 'Tomates anciennes';
  insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price)
    select r, o, id, 6, price from products where restaurant_id = r and name = 'Basilic';

  -- Deux hausses de prix
  insert into price_changes (restaurant_id, product_id, supplier_id, old_price, new_price, created_at)
    select r, id, s_prim, 4.40, 4.80, now() - interval '5 days' from products where restaurant_id = r and name = 'Tomates anciennes';
  insert into price_changes (restaurant_id, product_id, supplier_id, old_price, new_price, created_at)
    select r, id, s_from, 22.50, 24.00, now() - interval '20 days' from products where restaurant_id = r and name = 'Parmesan';
end $$;
revoke all on function public.seed_demo(uuid) from public, anon, authenticated;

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
  delete from price_changes where restaurant_id = p_restaurant;
  delete from orders where restaurant_id = p_restaurant;
  delete from movements where restaurant_id = p_restaurant;
  delete from lots where restaurant_id = p_restaurant;
  delete from product_suppliers where restaurant_id = p_restaurant;
  delete from products where restaurant_id = p_restaurant;
  delete from suppliers where restaurant_id = p_restaurant;
  delete from zones where restaurant_id = p_restaurant;
  perform public.seed_demo(p_restaurant);
end $$;

create or replace function public.demo_set_role(p_restaurant uuid, p_role public.kuizo_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_kuizo_admin() or not public.is_member(p_restaurant)
     or not exists (select 1 from restaurants where id = p_restaurant and is_demo) then
    raise exception 'Accès refusé';
  end if;
  perform set_config('kuizo.sys', 'on', true);
  update members set role = p_role where restaurant_id = p_restaurant and user_id = auth.uid();
end $$;

revoke all on function public.is_kuizo_admin() from public, anon;
revoke all on function public.create_access_code(int, text) from public, anon;
revoke all on function public.list_access_codes() from public, anon;
revoke all on function public.delete_access_code(text) from public, anon;
revoke all on function public.redeem_code(uuid, text) from public, anon;
revoke all on function public.create_demo_restaurant() from public, anon;
revoke all on function public.demo_reset(uuid) from public, anon;
revoke all on function public.demo_set_role(uuid, public.kuizo_role) from public, anon;
grant execute on function public.is_kuizo_admin() to authenticated;
grant execute on function public.create_access_code(int, text) to authenticated;
grant execute on function public.list_access_codes() to authenticated;
grant execute on function public.delete_access_code(text) to authenticated;
grant execute on function public.redeem_code(uuid, text) to authenticated;
grant execute on function public.create_demo_restaurant() to authenticated;
grant execute on function public.demo_reset(uuid) to authenticated;
grant execute on function public.demo_set_role(uuid, public.kuizo_role) to authenticated;

-- ---------- Admin automatique par e-mail (une fois l'e-mail confirmé) ----------
create table if not exists public.kuizo_admin_emails (
  email      text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.kuizo_admin_emails enable row level security;

create or replace function public.is_kuizo_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from kuizo_admins where user_id = auth.uid())
      or exists (select 1 from kuizo_admin_emails where email = public.my_confirmed_email());
$$;

insert into public.kuizo_admin_emails (email) values ('achatlothaire@gmail.com') on conflict do nothing;
