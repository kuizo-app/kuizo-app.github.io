-- =============================================================
-- KUIZO — Étape 7 : l'IA (factures en photo, idées de plat du jour)
-- À coller dans Supabase > SQL Editor > New query > Run (après schema-accueil.sql)
-- =============================================================

-- Ce que coûte l'IA, appel par appel (rempli seulement par la fonction kuizo-ia)
create table if not exists public.ai_usage (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  kind          text not null check (kind in ('facture', 'idees')),
  cost_eur      numeric(10,4) not null default 0,
  day           date not null default (now() at time zone 'Europe/Paris')::date,
  created_at    timestamptz not null default now()
);
create index if not exists ai_usage_resto_day on public.ai_usage (restaurant_id, day);

alter table public.ai_usage enable row level security;
drop policy if exists "ia: lecture patron" on public.ai_usage;
create policy "ia: lecture patron" on public.ai_usage for select using (public.is_patron(restaurant_id));
-- Pas de politique d'écriture : seule la fonction kuizo-ia (côté serveur) écrit ici.
grant select on public.ai_usage to authenticated;

-- ---------- Facture lue par l'IA : tout entrer d'un coup ----------
-- p_lines : [{"product_id": "<id>" ou null, "name": "Crème 35 %", "unit": "L", "zone_id": "<id>" ou null,
--             "qty": 6, "price": 4.2, "dlc": "2027-01-03"}]
-- Crée le fournisseur et les produits qui manquent, ajoute au stock, met les prix à jour,
-- compte la facture dans les dépenses, et coche la commande si elle est liée.
create or replace function public.invoice_apply(p_restaurant uuid, p_supplier uuid, p_supplier_name text,
  p_order uuid, p_ref text, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare sid uuid := p_supplier; oid uuid := p_order; o record; j jsonb; pid uuid; lid uuid;
  q numeric; pr numeric; u text; rx jsonb := '[]'::jsonb; ups int; sname text; created int := 0;
begin
  if not public.can_stock(p_restaurant) then raise exception 'Accès refusé'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'Aucune ligne à ajouter'; end if;
  if jsonb_array_length(p_lines) > 200 then raise exception 'Trop de lignes'; end if;

  -- Fournisseur : celui choisi, ou retrouvé / créé avec le nom lu
  if sid is null then
    sname := left(trim(coalesce(p_supplier_name, '')), 80);
    if sname = '' then raise exception 'Choisis un fournisseur'; end if;
    select id into sid from suppliers where restaurant_id = p_restaurant and lower(name) = lower(sname);
    if sid is null then
      insert into suppliers (restaurant_id, name) values (p_restaurant, sname) returning id into sid;
    end if;
  elsif not exists (select 1 from suppliers where id = sid and restaurant_id = p_restaurant) then
    raise exception 'Fournisseur invalide';
  end if;
  select name into sname from suppliers where id = sid;

  -- Commande : celle envoyée qu'on coche, ou une nouvelle pour la facture
  if oid is not null then
    select * into o from orders where id = oid and restaurant_id = p_restaurant;
    if o.id is null or o.status <> 'envoyee' then raise exception 'Cette commande ne peut plus être réceptionnée'; end if;
    if o.supplier_id is distinct from sid then raise exception 'La commande est chez un autre fournisseur'; end if;
  else
    insert into orders (restaurant_id, supplier_id, note)
      values (p_restaurant, sid, left('Facture' || coalesce(' ' || nullif(trim(p_ref), ''), '') || ' (lue par l''IA)', 500))
      returning id into oid;
    perform set_config('kuizo.rx', 'on', true);
    update orders set status = 'envoyee', sent_at = now(), sent_by = auth.uid() where id = oid;
  end if;
  perform set_config('kuizo.rx', 'on', true);

  for j in select e from jsonb_array_elements(p_lines) e loop
    q  := nullif(j->>'qty', '')::numeric;
    pr := nullif(j->>'price', '')::numeric;
    if q is null or q <= 0 then continue; end if;
    if pr is not null and pr < 0 then raise exception 'Prix invalide'; end if;
    pid := nullif(j->>'product_id', '')::uuid;
    if pid is null then
      u := coalesce(j->>'unit', 'pièce');
      if u not in ('kg', 'g', 'L', 'cl', 'pièce', 'botte', 'boîte', 'bouteille') then u := 'pièce'; end if;
      if nullif(j->>'zone_id', '') is not null and not exists (select 1 from zones where id = (j->>'zone_id')::uuid and restaurant_id = p_restaurant) then
        raise exception 'Zone invalide';
      end if;
      insert into products (restaurant_id, name, unit, zone_id, supplier_id, supplier, price)
        values (p_restaurant, left(trim(coalesce(j->>'name', 'Produit')), 80), u, nullif(j->>'zone_id', '')::uuid, sid, sname, pr)
        returning id into pid;
      created := created + 1;
    elsif not exists (select 1 from products where id = pid and restaurant_id = p_restaurant) then
      raise exception 'Produit invalide';
    end if;

    select id into lid from order_lines where order_id = oid and product_id = pid;
    if lid is null then
      insert into order_lines (restaurant_id, order_id, product_id, qty, unit_price)
        values (p_restaurant, oid, pid, q, pr) returning id into lid;
    end if;
    if exists (select 1 from jsonb_array_elements(rx) x where x->>'id' = lid::text) then
      raise exception 'Le même produit est deux fois sur la facture';
    end if;
    rx := rx || jsonb_build_object('id', lid, 'qty', q, 'price', pr, 'dlc', nullif(j->>'dlc', ''));
  end loop;

  if jsonb_array_length(rx) = 0 then raise exception 'Aucune quantité à ajouter'; end if;
  ups := public.order_receive(oid, rx);
  return jsonb_build_object('order_id', oid, 'hausses', ups, 'nouveaux', created);
end $$;

revoke all on function public.invoice_apply(uuid, uuid, text, uuid, text, jsonb) from public, anon;
grant execute on function public.invoice_apply(uuid, uuid, text, uuid, text, jsonb) to authenticated;
