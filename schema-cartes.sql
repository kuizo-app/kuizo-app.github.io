-- =============================================================
-- KUIZO — Les cartes du restaurant (midi, soir, vins) et le QR code des clients
-- À coller dans Supabase > SQL Editor > New query > Run
-- =============================================================

create table if not exists public.cartes (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 40),
  visible       boolean not null default true,
  pages         jsonb not null default '[]' check (jsonb_typeof(pages) = 'array' and jsonb_array_length(pages) between 1 and 20 and length(pages::text) < 8000),
  pdf           text check (pdf is null or char_length(pdf) <= 200),
  position      int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists cartes_resto on public.cartes (restaurant_id, position);

-- Le code du QR code : il ne change jamais, même quand la carte change
create table if not exists public.carte_liens (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  code          text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
);

alter table public.cartes      enable row level security;
alter table public.carte_liens enable row level security;

drop policy if exists "cartes: lecture" on public.cartes;
create policy "cartes: lecture" on public.cartes for select using (public.is_member(restaurant_id));
drop policy if exists "cartes: cuisine et patron" on public.cartes;
create policy "cartes: cuisine et patron" on public.cartes for all
  using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));
drop policy if exists "carte liens: lecture" on public.carte_liens;
create policy "carte liens: lecture" on public.carte_liens for select using (public.is_member(restaurant_id));

-- Donne le code du restaurant (le crée la première fois)
create or replace function public.carte_code(p_restaurant uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_member(p_restaurant) then raise exception 'Accès refusé'; end if;
  insert into carte_liens (restaurant_id) values (p_restaurant) on conflict (restaurant_id) do nothing;
  select code into c from carte_liens where restaurant_id = p_restaurant;
  return c;
end $$;
revoke all on function public.carte_code(uuid) from public, anon;
grant execute on function public.carte_code(uuid) to authenticated;

-- Ce que voit un client qui scanne le QR code : le nom du resto et les cartes visibles, rien d'autre
create or replace function public.carte_publique(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', r.name, 'city', r.city, 'cartes', coalesce((
    select jsonb_agg(jsonb_build_object('name', c.name, 'pages', c.pages, 'pdf', c.pdf) order by c.position, c.created_at)
    from cartes c where c.restaurant_id = r.id and c.visible), '[]'::jsonb))
  from carte_liens l join restaurants r on r.id = l.restaurant_id where l.code = p_code;
$$;
revoke all on function public.carte_publique(text) from public;
grant execute on function public.carte_publique(text) to anon, authenticated;

-- ---------- Les fichiers ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('cartes', 'cartes', true, 20971520, array['image/jpeg', 'application/pdf'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Chaque resto range ses fichiers dans un dossier à son numéro
create or replace function public.can_carte_file(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and role in ('patron', 'cuisine')
    and restaurant_id::text = split_part(p_name, '/', 1));
$$;
drop policy if exists "cartes fichiers: voir" on storage.objects;
create policy "cartes fichiers: voir" on storage.objects for select to authenticated using (bucket_id = 'cartes' and public.can_carte_file(name));
drop policy if exists "cartes fichiers: ajouter" on storage.objects;
create policy "cartes fichiers: ajouter" on storage.objects for insert to authenticated with check (bucket_id = 'cartes' and public.can_carte_file(name));
drop policy if exists "cartes fichiers: supprimer" on storage.objects;
create policy "cartes fichiers: supprimer" on storage.objects for delete to authenticated using (bucket_id = 'cartes' and public.can_carte_file(name));
