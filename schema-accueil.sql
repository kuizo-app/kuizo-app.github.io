-- =============================================================
-- KUIZO — Étape 6 : accueil (plat du jour du midi)
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-planning.sql)
-- =============================================================

-- Un plat du jour par restaurant et par jour (service du midi).
-- Kuizo propose, la cuisine (ou le patron) choisit, toute l'équipe le voit.
create table if not exists public.daily_specials (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  day           date not null,
  recipe_id     uuid references public.recipes(id) on delete set null,
  name          text not null check (char_length(name) between 1 and 80),
  price         numeric(8,2) check (price is null or price >= 0),
  chosen_by     uuid references auth.users(id) on delete set null,
  updated_at    timestamptz not null default now(),
  primary key (restaurant_id, day)
);

alter table public.daily_specials enable row level security;

drop policy if exists "plat du jour: lecture" on public.daily_specials;
create policy "plat du jour: lecture" on public.daily_specials for select using (public.is_member(restaurant_id));
drop policy if exists "plat du jour: ajout" on public.daily_specials;
create policy "plat du jour: ajout" on public.daily_specials for insert with check (public.can_stock(restaurant_id));
drop policy if exists "plat du jour: modification" on public.daily_specials;
create policy "plat du jour: modification" on public.daily_specials for update using (public.can_stock(restaurant_id)) with check (public.can_stock(restaurant_id));
drop policy if exists "plat du jour: suppression" on public.daily_specials;
create policy "plat du jour: suppression" on public.daily_specials for delete using (public.can_stock(restaurant_id));

-- Le nom et le prix viennent de la fiche, qui doit être un plat du même restaurant
create or replace function public.check_daily_special() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.recipe_id is not null then
    select name, price, kind, restaurant_id into r from public.recipes where id = new.recipe_id;
    if not found or r.restaurant_id <> new.restaurant_id or r.kind <> 'plat' then
      raise exception 'Cette fiche ne peut pas être le plat du jour';
    end if;
    new.name := r.name;
    new.price := r.price;
  end if;
  new.chosen_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists daily_special_check on public.daily_specials;
create trigger daily_special_check before insert or update on public.daily_specials
  for each row execute function public.check_daily_special();

grant select, insert, update, delete on public.daily_specials to authenticated;
