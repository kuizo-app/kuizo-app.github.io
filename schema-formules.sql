-- =============================================================
-- KUIZO — Étape 8 : les formules (essai 14 jours, Essentiel, Pro)
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-ia.sql)
-- =============================================================

-- Formules : essai (14 jours, tout compris), essentiel, pro (avec l'IA), gratuit (à vie, par code)
alter table public.restaurants drop constraint if exists restaurants_plan_check;
alter table public.restaurants add constraint restaurants_plan_check check (plan in ('essai', 'gratuit', 'essentiel', 'pro'));
alter table public.restaurants add column if not exists trial_ends_at timestamptz not null default (now() + interval '14 days');
alter table public.restaurants add column if not exists billing_period text check (billing_period is null or billing_period in ('mois', 'an'));
alter table public.restaurants add column if not exists sub_status text check (sub_status is null or sub_status in ('active', 'past_due', 'canceled'));
alter table public.restaurants add column if not exists paid_until timestamptz;
alter table public.restaurants add column if not exists stripe_customer_id text;
alter table public.restaurants add column if not exists stripe_subscription_id text;

-- Ces colonnes ne changent que côté serveur (paiement, codes), jamais depuis l'appli
create or replace function public.protect_restaurant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('kuizo.sys', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    new.plan := 'essai'; new.is_demo := false; new.trial_ends_at := now() + interval '14 days';
    new.billing_period := null; new.sub_status := null; new.paid_until := null;
    new.stripe_customer_id := null; new.stripe_subscription_id := null;
  else
    new.plan := old.plan; new.is_demo := old.is_demo; new.owner_id := old.owner_id; new.trial_ends_at := old.trial_ends_at;
    new.billing_period := old.billing_period; new.sub_status := old.sub_status; new.paid_until := old.paid_until;
    new.stripe_customer_id := old.stripe_customer_id; new.stripe_subscription_id := old.stripe_subscription_id;
  end if;
  return new;
end $$;

-- Ce que le resto peut faire aujourd'hui : 'pro' (tout + IA), 'essentiel' (tout sauf l'IA) ou 'fini' (lecture seule)
create or replace function public.access_level(r uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when x.plan = 'gratuit' or x.is_demo then 'pro'
    when x.plan = 'essai' and x.trial_ends_at > now() then 'pro'
    when x.plan in ('essentiel', 'pro') and x.sub_status in ('active', 'past_due')
         and coalesce(x.paid_until, now()) > now() - interval '3 days' then x.plan
    when x.plan in ('essentiel', 'pro') and x.paid_until > now() then x.plan
    else 'fini'
  end
  from public.restaurants x where x.id = r and public.is_member(r)
$$;
revoke all on function public.access_level(uuid) from public, anon;
grant execute on function public.access_level(uuid) to authenticated;

-- ---------- Paiement (appelé seulement par les fonctions serveur kuizo-paiement et kuizo-stripe) ----------
-- Relie le resto à son client Stripe
create or replace function public.billing_set_customer(p_restaurant uuid, p_customer text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('kuizo.sys', 'on', true);
  update restaurants set stripe_customer_id = p_customer where id = p_restaurant;
end $$;

-- Met la formule à jour quand Stripe dit qu'un abonnement a changé
create or replace function public.billing_update(p_restaurant uuid, p_plan text, p_period text, p_status text,
  p_paid_until timestamptz, p_customer text, p_subscription text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_plan not in ('essentiel', 'pro') then raise exception 'Formule inconnue'; end if;
  perform set_config('kuizo.sys', 'on', true);
  update restaurants set
    plan = case when plan = 'gratuit' then plan else p_plan end,
    billing_period = p_period, sub_status = p_status, paid_until = p_paid_until,
    stripe_customer_id = coalesce(p_customer, stripe_customer_id),
    stripe_subscription_id = coalesce(p_subscription, stripe_subscription_id)
  where id = p_restaurant;
end $$;

revoke all on function public.billing_set_customer(uuid, text) from public, anon, authenticated;
revoke all on function public.billing_update(uuid, text, text, text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.billing_set_customer(uuid, text) to service_role;
grant execute on function public.billing_update(uuid, text, text, text, timestamptz, text, text) to service_role;
