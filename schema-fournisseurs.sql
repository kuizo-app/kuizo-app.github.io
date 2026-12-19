-- =============================================================
-- KUIZO — Fiche fournisseur : nom du contact et notes
-- À coller dans Supabase > SQL Editor > New query > Run
-- =============================================================
alter table public.suppliers add column if not exists contact_name text check (contact_name is null or char_length(contact_name) <= 80);
alter table public.suppliers add column if not exists notes text check (notes is null or char_length(notes) <= 1000);
