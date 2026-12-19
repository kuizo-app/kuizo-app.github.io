-- =============================================================
-- KUIZO — Resto démo complet : équipe, planning, pointages, fiches, plat du jour
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-fournisseurs.sql)
-- Puis, dans le resto démo, appuie sur « Remettre à zéro » pour tout remplir.
-- =============================================================

-- Un faux compte d'équipier pour la démo (pas de mot de passe : personne ne peut s'y connecter)
create or replace function public.demo_member(r uuid, p_key text, p_name text, p_role public.kuizo_role, p_title text)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare uid uuid; mail text := 'demo-' || p_key || '-' || left(r::text, 8) || '@demo.kuizo.invalid';
begin
  select id into uid from auth.users where email = mail;
  if uid is null then
    uid := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
      values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', mail,
              '{"provider":"demo"}'::jsonb, jsonb_build_object('display_name', p_name), now(), now());
  end if;
  insert into members (restaurant_id, user_id, role, display_name, job_title)
    values (r, uid, p_role, p_name, p_title)
    on conflict (restaurant_id, user_id) do nothing;
  return uid;
end $$;
revoke all on function public.demo_member(uuid, text, text, public.kuizo_role, text) from public, anon, authenticated;

-- Tout ce qui manquait à la démo
create or replace function public.seed_demo_plus(r uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  sam uuid; lea uuid; paul uuid; ines uuid;
  mon date := current_date - (extract(isodow from current_date)::int - 1);
  d date; i int; w int;
  sv uuid; rec uuid;
  pid record;
begin
  sam  := public.demo_member(r, 'sam', 'Sam', 'cuisine', null);
  paul := public.demo_member(r, 'paul', 'Paul', 'cuisine', 'Plongeur');
  lea  := public.demo_member(r, 'lea', 'Léa', 'salle', 'Serveuse');
  ines := public.demo_member(r, 'ines', 'Inès', 'salle', 'Cheffe de rang');

  -- Contrats et services types
  insert into member_contracts (restaurant_id, user_id, weekly_hours) values
    (r, sam, 39), (r, paul, 24), (r, lea, 35), (r, ines, 35)
    on conflict (restaurant_id, user_id) do update set weekly_hours = excluded.weekly_hours;
  insert into shift_templates (restaurant_id, name, start_time, end_time) values
    (r, 'Midi', '10:00', '15:00'), (r, 'Soir', '18:00', '23:30');

  -- Planning : cette semaine et la suivante, du mardi au samedi
  for w in 0..1 loop
    for i in 1..5 loop
      d := mon + w * 7 + i;
      insert into shifts (restaurant_id, user_id, day, start_time, end_time, label) values
        (r, sam, d, '10:00', '15:00', 'Midi'), (r, sam, d, '18:00', '23:30', 'Soir');
      if i between 1 and 4 then insert into shifts (restaurant_id, user_id, day, start_time, end_time, label) values (r, lea, d, '11:00', '15:00', 'Midi'); end if;
      if i >= 2 then insert into shifts (restaurant_id, user_id, day, start_time, end_time, label) values (r, paul, d, '18:00', '23:30', 'Soir'); end if;
      if not (w = 1 and i = 1) then insert into shifts (restaurant_id, user_id, day, start_time, end_time, label) values (r, ines, d, '18:00', '23:30', 'Soir'); end if;
    end loop;
    insert into shifts (restaurant_id, user_id, day, start_time, end_time, label) values (r, me, mon + w * 7 + 5, '11:00', '15:00', 'Midi');
  end loop;

  -- Pointages des jours déjà passés de cette semaine
  insert into time_entries (restaurant_id, user_id, clock_in, clock_out)
    select r, s.user_id,
      ((s.day + s.start_time) at time zone 'Europe/Paris') - interval '4 minutes' + (random() * interval '9 minutes'),
      ((s.day + s.end_time) at time zone 'Europe/Paris') + (random() * interval '20 minutes') + case when s.end_time < s.start_time then interval '1 day' else interval '0' end
    from shifts s where s.restaurant_id = r and s.day < current_date and s.user_id <> me;

  -- Dispos, congés, échange de service
  insert into availability (restaurant_id, user_id, weekday, part) values
    (r, lea, 6, 'soir'), (r, paul, 1, 'journee'), (r, ines, 7, 'journee');
  insert into leave_requests (restaurant_id, user_id, start_date, end_date, reason) values
    (r, lea, current_date + 12, current_date + 14, 'Mariage de ma sœur');
  insert into leave_requests (restaurant_id, user_id, start_date, end_date, reason) values
    (r, ines, mon + 8, mon + 8, 'Rendez-vous');
  update leave_requests set status = 'acceptee', decided_by = me
    where restaurant_id = r and user_id = ines and start_date = mon + 8;
  insert into swap_requests (restaurant_id, shift_id, from_user, to_user)
    select r, s.id, paul, sam from shifts s
    where s.restaurant_id = r and s.user_id = paul and s.day > current_date order by s.day limit 1;

  -- Fiches techniques : une sous-recette et des plats
  insert into recipes (restaurant_id, name, kind, category, yield_qty, yield_unit)
    values (r, 'Sauce vierge', 'sous', null, 0.5, 'L') returning id into sv;
  insert into recipe_items (restaurant_id, recipe_id, product_id, qty, unit, position)
    select r, sv, p.id, x.q, x.u, x.pos from (values
      ('Tomates anciennes', 0.3, 'kg', 1), ('Huile d''olive', 0.2, 'L', 2), ('Basilic', 1, 'botte', 3), ('Citrons', 1, 'pièce', 4)
    ) as x(n, q, u, pos) join products p on p.restaurant_id = r and p.name = x.n;

  for pid in select * from (values
      ('Daurade, sauce vierge', 'Plat', 24.0),
      ('Risotto aux Saint-Jacques', 'Plat', 26.0),
      ('Tarte fine tomates et Saint-Marcellin', 'Entrée', 12.0),
      ('Velouté de courgettes au basilic', 'Entrée', 9.0),
      ('Œufs mimosa', 'Entrée', 7.0),
      ('Verre de Picpoul', 'Boisson', 5.0),
      ('Diabolo menthe', 'Boisson', 3.5)
    ) as x(n, c, pr) loop
    insert into recipes (restaurant_id, name, kind, category, price, vat, yield_qty, yield_unit)
      values (r, pid.n, 'plat', pid.c, pid.pr, case when pid.c = 'Boisson' and pid.n like 'Verre%' then 20 else 10 end, 1, 'pièce')
      returning id into rec;
    insert into recipe_items (restaurant_id, recipe_id, product_id, qty, unit, position)
      select r, rec, p.id, x.q, x.u, x.pos from (values
        ('Daurade, sauce vierge', 'Filets de daurade', 180, 'g', 1), ('Daurade, sauce vierge', 'Citrons', 1, 'pièce', 3),
        ('Risotto aux Saint-Jacques', 'Noix de Saint-Jacques', 120, 'g', 1), ('Risotto aux Saint-Jacques', 'Parmesan', 30, 'g', 2),
        ('Risotto aux Saint-Jacques', 'Beurre doux', 20, 'g', 3), ('Risotto aux Saint-Jacques', 'Crème liquide 35 %', 5, 'cl', 4),
        ('Tarte fine tomates et Saint-Marcellin', 'Farine T55', 80, 'g', 1), ('Tarte fine tomates et Saint-Marcellin', 'Beurre doux', 40, 'g', 2),
        ('Tarte fine tomates et Saint-Marcellin', 'Tomates anciennes', 150, 'g', 3), ('Tarte fine tomates et Saint-Marcellin', 'Saint-Marcellin', 0.5, 'pièce', 4),
        ('Velouté de courgettes au basilic', 'Courgettes', 250, 'g', 1), ('Velouté de courgettes au basilic', 'Crème liquide 35 %', 5, 'cl', 2),
        ('Velouté de courgettes au basilic', 'Basilic', 0.1, 'botte', 3),
        ('Œufs mimosa', 'Œufs fermiers', 2, 'pièce', 1), ('Œufs mimosa', 'Huile d''olive', 2, 'cl', 2),
        ('Verre de Picpoul', 'Picpoul de Pinet', 0.16, 'bouteille', 1),
        ('Diabolo menthe', 'Sirop de menthe', 0.04, 'bouteille', 1)
      ) as x(rn, n, q, u, pos) join products p on p.restaurant_id = r and p.name = x.n
      where x.rn = pid.n;
    if pid.n = 'Daurade, sauce vierge' then
      insert into recipe_items (restaurant_id, recipe_id, sub_recipe_id, qty, unit, position) values (r, rec, sv, 10, 'cl', 2);
    end if;
  end loop;

  -- Plat du jour du midi
  insert into daily_specials (restaurant_id, day, recipe_id, name)
    select r, current_date, id, name from recipes where restaurant_id = r and name = 'Tarte fine tomates et Saint-Marcellin'
    on conflict (restaurant_id, day) do nothing;

  -- Fiches fournisseurs plus complètes
  update suppliers set contact_name = 'Karim', notes = 'Code client 48213. Livraison par la porte de service.' where restaurant_id = r and name = 'Metro';
  update suppliers set contact_name = 'Josette', notes = 'Paiement à la livraison.' where restaurant_id = r and name = 'Primeur du marché';
  update suppliers set contact_name = 'Antoine' where restaurant_id = r and name = 'Marée du Sud';
end $$;
revoke all on function public.seed_demo_plus(uuid) from public, anon, authenticated;

-- La création et la remise à zéro de la démo remplissent maintenant tout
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
end $$;
