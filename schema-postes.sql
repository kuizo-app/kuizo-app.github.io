-- =============================================================
-- KUIZO — Postes : cuisinier, serveur, ou n'importe quel poste écrit à la main
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-admin.sql)
-- =============================================================

-- Le poste affiché (Cuisinier, Serveur, Plongeur, Barman…). L'accès reste patron / cuisine / salle.
alter table public.members     add column if not exists job_title text check (job_title is null or char_length(job_title) between 1 and 40);
alter table public.invitations add column if not exists job_title text check (job_title is null or char_length(job_title) between 1 and 40);

-- En rejoignant le resto, l'invité garde le poste noté par le patron
create or replace function public.accept_invitations()
returns integer language plpgsql security definer set search_path = public as $$
declare my_email text := public.my_confirmed_email(); n integer := 0; inv record;
begin
  if my_email is null then return 0; end if;
  for inv in select * from invitations where lower(email) = my_email loop
    insert into members (restaurant_id, user_id, role, display_name, job_title)
      values (inv.restaurant_id, auth.uid(), inv.role, inv.display_name, inv.job_title)
      on conflict (restaurant_id, user_id) do nothing;
    delete from invitations where id = inv.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Seul le patron change un rôle ou un poste (les fonctions spéciales passent)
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
