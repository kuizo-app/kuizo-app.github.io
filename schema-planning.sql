-- =============================================================
-- KUIZO — Étape 5 : planning, dispos, congés, échanges, pointage
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-fiches.sql)
-- =============================================================

-- Heures prévues au contrat (par semaine) : seul le patron les fixe
create table if not exists public.member_contracts (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  weekly_hours  numeric(5,2) check (weekly_hours is null or (weekly_hours > 0 and weekly_hours <= 80)),
  primary key (restaurant_id, user_id)
);

-- Services types : « Midi 11:00-15:00 », « Soir 18:00-23:30 »
create table if not exists public.shift_templates (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 30),
  start_time    time not null,
  end_time      time not null,
  created_at    timestamptz not null default now()
);

-- Les services posés sur le planning (fin avant le début = finit après minuit)
create table if not exists public.shifts (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  day           date not null,
  start_time    time not null,
  end_time      time not null,
  label         text check (label is null or char_length(label) <= 30),
  created_at    timestamptz not null default now(),
  check (start_time <> end_time)
);
create index if not exists shifts_resto_day on public.shifts (restaurant_id, day);

-- Indispos qui reviennent chaque semaine
create table if not exists public.availability (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  weekday       smallint not null check (weekday between 1 and 7),
  part          text not null check (part in ('journee', 'midi', 'soir')),
  created_at    timestamptz not null default now(),
  unique (restaurant_id, user_id, weekday, part)
);

-- Demandes de congés
create table if not exists public.leave_requests (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  start_date    date not null,
  end_date      date not null,
  reason        text check (reason is null or char_length(reason) <= 200),
  status        text not null default 'attente' check (status in ('attente', 'acceptee', 'refusee')),
  decided_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 366)
);

-- Donner un de ses services à un collègue (le patron valide)
create table if not exists public.swap_requests (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  shift_id      uuid not null references public.shifts(id) on delete cascade,
  from_user     uuid not null references auth.users(id) on delete cascade,
  to_user       uuid not null references auth.users(id) on delete cascade,
  status        text not null default 'attente' check (status in ('attente', 'acceptee', 'refusee')),
  created_at    timestamptz not null default now(),
  check (from_user <> to_user)
);

-- Pointage : arrivée / départ (heure du serveur, on ne peut pas tricher)
create table if not exists public.time_entries (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  clock_in      timestamptz not null default now(),
  clock_out     timestamptz,
  check (clock_out is null or clock_out > clock_in)
);
create index if not exists time_entries_resto on public.time_entries (restaurant_id, clock_in desc);
create unique index if not exists time_entries_open on public.time_entries (restaurant_id, user_id) where clock_out is null;

-- ---------- Sécurité ----------

alter table public.member_contracts enable row level security;
alter table public.shift_templates  enable row level security;
alter table public.shifts           enable row level security;
alter table public.availability     enable row level security;
alter table public.leave_requests   enable row level security;
alter table public.swap_requests    enable row level security;
alter table public.time_entries     enable row level security;

-- Contrats : chacun voit le sien, le patron voit et change tout
drop policy if exists "contrats: lecture" on public.member_contracts;
create policy "contrats: lecture" on public.member_contracts for select using (user_id = auth.uid() or public.is_patron(restaurant_id));
drop policy if exists "contrats: patron" on public.member_contracts;
create policy "contrats: patron" on public.member_contracts for all using (public.is_patron(restaurant_id)) with check (public.is_patron(restaurant_id));

-- Services types et planning : toute l'équipe voit, le patron écrit
drop policy if exists "services types: lecture" on public.shift_templates;
create policy "services types: lecture" on public.shift_templates for select using (public.is_member(restaurant_id));
drop policy if exists "services types: patron" on public.shift_templates;
create policy "services types: patron" on public.shift_templates for all using (public.is_patron(restaurant_id)) with check (public.is_patron(restaurant_id));

drop policy if exists "planning: lecture" on public.shifts;
create policy "planning: lecture" on public.shifts for select using (public.is_member(restaurant_id));
drop policy if exists "planning: patron" on public.shifts;
create policy "planning: patron" on public.shifts for all using (public.is_patron(restaurant_id)) with check (public.is_patron(restaurant_id));

-- Indispos : toute l'équipe voit ; chacun gère les siennes, le patron aussi
drop policy if exists "indispos: lecture" on public.availability;
create policy "indispos: lecture" on public.availability for select using (public.is_member(restaurant_id));
drop policy if exists "indispos: ajout" on public.availability;
create policy "indispos: ajout" on public.availability for insert with check (public.is_member(restaurant_id) and (user_id = auth.uid() or public.is_patron(restaurant_id)));
drop policy if exists "indispos: suppression" on public.availability;
create policy "indispos: suppression" on public.availability for delete using (user_id = auth.uid() or public.is_patron(restaurant_id));

-- Congés : toute l'équipe voit ; chacun demande pour soi ; on annule sa demande tant qu'elle attend
drop policy if exists "conges: lecture" on public.leave_requests;
create policy "conges: lecture" on public.leave_requests for select using (public.is_member(restaurant_id));
drop policy if exists "conges: demande" on public.leave_requests;
create policy "conges: demande" on public.leave_requests for insert with check (user_id = auth.uid() and public.is_member(restaurant_id));
drop policy if exists "conges: annulation" on public.leave_requests;
create policy "conges: annulation" on public.leave_requests for delete using ((user_id = auth.uid() and status = 'attente') or public.is_patron(restaurant_id));

-- Échanges : toute l'équipe voit ; on propose ses propres services
drop policy if exists "echanges: lecture" on public.swap_requests;
create policy "echanges: lecture" on public.swap_requests for select using (public.is_member(restaurant_id));
drop policy if exists "echanges: demande" on public.swap_requests;
create policy "echanges: demande" on public.swap_requests for insert with check (from_user = auth.uid() and public.is_member(restaurant_id));
drop policy if exists "echanges: annulation" on public.swap_requests;
create policy "echanges: annulation" on public.swap_requests for delete using ((from_user = auth.uid() and status = 'attente') or public.is_patron(restaurant_id));

-- Pointages : chacun voit les siens, le patron voit tout ; écriture par les fonctions seulement
drop policy if exists "pointages: lecture" on public.time_entries;
create policy "pointages: lecture" on public.time_entries for select using (user_id = auth.uid() or public.is_patron(restaurant_id));

-- ---------- Contrôles ----------

-- La personne concernée doit faire partie du restaurant
create or replace function public.check_member_row()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from members where restaurant_id = new.restaurant_id and user_id = new.user_id) then
    raise exception 'Cette personne ne fait pas partie du restaurant';
  end if;
  if tg_op = 'UPDATE' and new.restaurant_id <> old.restaurant_id then raise exception 'Impossible de changer de restaurant'; end if;
  return new;
end $$;
drop trigger if exists shifts_member on public.shifts;
create trigger shifts_member before insert or update on public.shifts for each row execute function public.check_member_row();
drop trigger if exists contracts_member on public.member_contracts;
create trigger contracts_member before insert or update on public.member_contracts for each row execute function public.check_member_row();
drop trigger if exists availability_member on public.availability;
create trigger availability_member before insert on public.availability for each row execute function public.check_member_row();

-- Une demande de congé commence toujours « en attente »
create or replace function public.check_leave()
returns trigger language plpgsql as $$
begin
  new.status := 'attente'; new.decided_by := null;
  return new;
end $$;
drop trigger if exists leave_check on public.leave_requests;
create trigger leave_check before insert on public.leave_requests for each row execute function public.check_leave();

-- Un échange : son propre service, à venir, vers un collègue du resto
create or replace function public.check_swap()
returns trigger language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select * into s from shifts where id = new.shift_id and restaurant_id = new.restaurant_id;
  if s.id is null or s.user_id <> new.from_user then raise exception 'Ce service n''est pas à toi'; end if;
  if s.day < current_date then raise exception 'Ce service est déjà passé'; end if;
  if not exists (select 1 from members where restaurant_id = new.restaurant_id and user_id = new.to_user) then
    raise exception 'Cette personne ne fait pas partie du restaurant';
  end if;
  if exists (select 1 from swap_requests where shift_id = new.shift_id and status = 'attente') then
    raise exception 'Une demande est déjà en cours pour ce service';
  end if;
  new.status := 'attente';
  return new;
end $$;
drop trigger if exists swap_check on public.swap_requests;
create trigger swap_check before insert on public.swap_requests for each row execute function public.check_swap();

-- ---------- Actions ----------

create or replace function public.leave_decide(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare l record;
begin
  select * into l from leave_requests where id = p_id;
  if l.id is null or not public.is_patron(l.restaurant_id) then raise exception 'Accès refusé'; end if;
  update leave_requests set status = case when p_accept then 'acceptee' else 'refusee' end, decided_by = auth.uid() where id = p_id;
end $$;

create or replace function public.swap_decide(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare w record;
begin
  select * into w from swap_requests where id = p_id for update;
  if w.id is null or not public.is_patron(w.restaurant_id) then raise exception 'Accès refusé'; end if;
  if w.status <> 'attente' then raise exception 'Cette demande a déjà été traitée'; end if;
  if p_accept then
    if not exists (select 1 from members where restaurant_id = w.restaurant_id and user_id = w.to_user) then
      raise exception 'Cette personne ne fait plus partie du restaurant';
    end if;
    update shifts set user_id = w.to_user where id = w.shift_id and user_id = w.from_user;
    if not found then raise exception 'Le service a changé entre-temps'; end if;
  end if;
  update swap_requests set status = case when p_accept then 'acceptee' else 'refusee' end where id = p_id;
end $$;

create or replace function public.clock_in(p_restaurant uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not public.is_member(p_restaurant) then raise exception 'Accès refusé'; end if;
  if exists (select 1 from time_entries where restaurant_id = p_restaurant and user_id = auth.uid() and clock_out is null) then
    raise exception 'Tu as déjà pointé ton arrivée';
  end if;
  insert into time_entries (restaurant_id, user_id) values (p_restaurant, auth.uid()) returning clock_in into t;
  return t;
end $$;

create or replace function public.clock_out(p_restaurant uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare t timestamptz;
begin
  if not public.is_member(p_restaurant) then raise exception 'Accès refusé'; end if;
  update time_entries set clock_out = now()
    where restaurant_id = p_restaurant and user_id = auth.uid() and clock_out is null and now() > clock_in
    returning clock_out into t;
  if t is null then raise exception 'Tu n''as pas pointé ton arrivée'; end if;
  return t;
end $$;

revoke all on function public.leave_decide(uuid, boolean) from public, anon;
revoke all on function public.swap_decide(uuid, boolean) from public, anon;
revoke all on function public.clock_in(uuid) from public, anon;
revoke all on function public.clock_out(uuid) from public, anon;
grant execute on function public.leave_decide(uuid, boolean) to authenticated;
grant execute on function public.swap_decide(uuid, boolean) to authenticated;
grant execute on function public.clock_in(uuid) to authenticated;
grant execute on function public.clock_out(uuid) to authenticated;
