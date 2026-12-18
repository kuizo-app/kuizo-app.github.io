-- =============================================================
-- KUIZO — Étape 1 : la base (restaurants, membres, invitations)
-- À coller en entier dans Supabase > SQL Editor > New query > Run
-- =============================================================

-- Les 3 rôles possibles dans un restaurant
do $$ begin
  create type public.kuizo_role as enum ('patron', 'cuisine', 'salle');
exception when duplicate_object then null; end $$;

-- ---------- Tables ----------

create table if not exists public.restaurants (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  city        text check (city is null or char_length(city) <= 80),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          public.kuizo_role not null,
  display_name  text not null check (char_length(display_name) between 1 and 60),
  created_at    timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);

create table if not exists public.invitations (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role          public.kuizo_role not null,
  display_name  text not null check (char_length(display_name) between 1 and 60),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);
create unique index if not exists invitations_resto_email
  on public.invitations (restaurant_id, lower(email));

-- ---------- Fonctions d'aide (évitent les boucles de sécurité) ----------

create or replace function public.is_member(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where restaurant_id = r and user_id = auth.uid());
$$;

create or replace function public.is_patron(r uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where restaurant_id = r and user_id = auth.uid() and role = 'patron');
$$;

-- E-mail confirmé de l'utilisateur connecté (null si pas confirmé)
create or replace function public.my_confirmed_email()
returns text language sql stable security definer set search_path = public, auth as $$
  select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null;
$$;

-- ---------- Sécurité : chacun ne voit que ses restaurants ----------

alter table public.restaurants enable row level security;
alter table public.members     enable row level security;
alter table public.invitations enable row level security;

drop policy if exists "resto: les membres voient" on public.restaurants;
create policy "resto: les membres voient" on public.restaurants
  for select using (public.is_member(id));

drop policy if exists "resto: le patron modifie" on public.restaurants;
create policy "resto: le patron modifie" on public.restaurants
  for update using (public.is_patron(id)) with check (public.is_patron(id));

drop policy if exists "resto: le créateur supprime" on public.restaurants;
create policy "resto: le créateur supprime" on public.restaurants
  for delete using (owner_id = auth.uid());

drop policy if exists "membres: l'équipe se voit" on public.members;
create policy "membres: l'équipe se voit" on public.members
  for select using (public.is_member(restaurant_id));

drop policy if exists "membres: le patron modifie" on public.members;
create policy "membres: le patron modifie" on public.members
  for update using (public.is_patron(restaurant_id)) with check (public.is_patron(restaurant_id));

drop policy if exists "membres: chacun change son nom" on public.members;
create policy "membres: chacun change son nom" on public.members
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "membres: le patron retire" on public.members;
create policy "membres: le patron retire" on public.members
  for delete using (public.is_patron(restaurant_id) and user_id <> auth.uid());

drop policy if exists "invit: le patron et l'invité voient" on public.invitations;
create policy "invit: le patron et l'invité voient" on public.invitations
  for select using (public.is_patron(restaurant_id) or lower(email) = public.my_confirmed_email());

drop policy if exists "invit: le patron invite" on public.invitations;
create policy "invit: le patron invite" on public.invitations
  for insert with check (public.is_patron(restaurant_id));

drop policy if exists "invit: le patron annule" on public.invitations;
create policy "invit: le patron annule" on public.invitations
  for delete using (public.is_patron(restaurant_id));

-- Un employé ne peut pas changer son propre rôle (seul le patron le peut)
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.restaurant_id <> old.restaurant_id or new.user_id <> old.user_id then
    raise exception 'Impossible de changer de restaurant ou de compte ici';
  end if;
  if new.role <> old.role and not public.is_patron(old.restaurant_id) then
    raise exception 'Seul le patron peut changer un rôle';
  end if;
  if new.role <> old.role and old.role = 'patron'
     and (select count(*) from members where restaurant_id = old.restaurant_id and role = 'patron') = 1 then
    raise exception 'Il faut garder au moins un patron';
  end if;
  return new;
end $$;
drop trigger if exists members_protect_role on public.members;
create trigger members_protect_role before update on public.members
  for each row execute function public.protect_role();

-- ---------- Actions ----------

-- Créer un restaurant : le créateur devient patron
create or replace function public.create_restaurant(p_name text, p_city text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into restaurants (name, city, owner_id)
    values (trim(p_name), nullif(trim(p_city), ''), auth.uid())
    returning id into new_id;
  insert into members (restaurant_id, user_id, role, display_name)
    values (new_id, auth.uid(), 'patron', trim(p_display_name));
  return new_id;
end $$;

-- Rejoindre les restaurants où l'on a été invité (e-mail confirmé obligatoire)
create or replace function public.accept_invitations()
returns integer language plpgsql security definer set search_path = public as $$
declare my_email text := public.my_confirmed_email(); n integer := 0; inv record;
begin
  if my_email is null then return 0; end if;
  for inv in select * from invitations where lower(email) = my_email loop
    insert into members (restaurant_id, user_id, role, display_name)
      values (inv.restaurant_id, auth.uid(), inv.role, inv.display_name)
      on conflict (restaurant_id, user_id) do nothing;
    delete from invitations where id = inv.id;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.create_restaurant(text, text, text) from public, anon;
revoke all on function public.accept_invitations() from public, anon;
grant execute on function public.create_restaurant(text, text, text) to authenticated;
grant execute on function public.accept_invitations() to authenticated;
