-- GELD IM GRIFF: Shop-Backend. Im Supabase SQL Editor ausführen.
create extension if not exists pgcrypto;

create table if not exists public.gs_products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  category text not null,
  teaser text not null,
  pages int,
  price_cents int not null default 0 check (price_cents >= 0),
  file_path text not null,            -- Pfad im privaten Bucket, z. B. geldplan.pdf
  is_new boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.gs_download_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text unique not null,    -- nur der Hash wird gespeichert
  product_id uuid not null references public.gs_products(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists gs_tokens_ip on public.gs_download_tokens (ip_hash, created_at);

create table if not exists public.gs_email_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text unique not null,  -- Löschcode für den Nutzer
  email text,                         -- wird nach Ablauf auf NULL gesetzt
  product_id uuid references public.gs_products(id) on delete set null,
  consent_at timestamptz not null,
  delete_after timestamptz not null default now() + interval '30 days',
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- RLS an, KEINE Policies: Zugriff nur über die Edge Functions (service_role).
alter table public.gs_products enable row level security;
alter table public.gs_download_tokens enable row level security;
alter table public.gs_email_requests enable row level security;

-- Öffentlicher Katalog als View ohne file_path.
create or replace view public.gs_catalog as
  select slug, title, category, teaser, pages, price_cents, is_new, sort_order
  from public.gs_products where is_active;
grant select on public.gs_catalog to anon, authenticated;

-- Privater Speicher für die PDFs.
insert into storage.buckets (id, name, public) values ('gs-files','gs-files',false) on conflict (id) do nothing;

-- Aufräumen: E-Mails nach 30 Tagen löschen, alte Tokens entfernen.
create or replace function public.gs_purge() returns void language sql as $$
  update public.gs_email_requests set email = null, deleted_at = now() where email is not null and delete_after <= now();
  delete from public.gs_download_tokens where created_at < now() - interval '7 days';
  delete from public.gs_email_requests where deleted_at < now() - interval '180 days';
$$;
revoke all on function public.gs_purge() from public, anon, authenticated;
-- Täglich um 03:17 (Extension "pg_cron" vorher unter Database > Extensions aktivieren):
-- select cron.schedule('gs-purge', '17 3 * * *', 'select public.gs_purge()');

insert into public.gs_products (slug,title,category,teaser,pages,file_path,is_new,sort_order) values
('geld-im-griff','Geld im Griff','finanzen','Monatsbudget, Fixkosten-Check und ein Sparziel, das zu deinem Leben passt.',null,'geld-im-griff.pdf',false,10),
('geldplan','Geldplan','finanzen','Einnahmen, Abo-Check, Notgroschen, Schuldenplan und Jahresübersicht in 11 Seiten.',11,'geldplan.pdf',true,15),
('5-tage-sparchallenge','5-Tage-Sparchallenge','finanzen','Fünf kurze Aufgaben für mehr Überblick und einen realistischen Sparschritt.',null,'5-tage-sparchallenge.pdf',false,20),
('clever-einkaufen','Clever einkaufen','alltag','Wochenplan, Vorratscheck und sortierte Einkaufsliste für gezielteres Einkaufen.',null,'clever-einkaufen.pdf',false,30),
('zuhause-im-griff','Zuhause im Griff','alltag','Raumplan, flexible Wochenroutine und Vorratsübersicht.',null,'zuhause-im-griff.pdf',false,40),
('umzugs-ordner','Umzugs-Ordner','alltag','Countdown, Budget, Ummeldungen, Zählerstände und Kartons ohne Chaos.',8,'umzugs-ordner.pdf',true,45),
('life-reset','The Life Reset','mindset','Gedanken sortieren, kleine Routinen finden, mit einem machbaren 7-Tage-Plan starten.',null,'life-reset.pdf',false,50),
('90-tage-planer','90-Tage-Planer','mindset','Ein Hauptziel, Meilensteine, Gewohnheits-Tracker und 13 Wochen-Reviews.',10,'90-tage-planer.pdf',true,55),
('weniger-ist-mehr','Weniger ist mehr','mindset','30 kleine Impulse, um bewusster zu entscheiden und loszulassen.',null,'weniger-ist-mehr.pdf',false,60),
('reiseplaner','Der Reiseplaner','reisen','Budget, Buchungen, Packliste und Tagesideen an einem Ort.',null,'reiseplaner.pdf',false,70),
('jobwechsel-planer','Jobwechsel-Planer','karriere','Bewerbungs-Tracker, Interview-Vorbereitung und Gehaltsverhandlung.',10,'jobwechsel-planer.pdf',true,80),
('notfallordner','Notfallordner','vorsorge','Vollmachten, Verträge, Kontakte und Wünsche, damit Angehörige im Ernstfall alles finden.',14,'notfallordner.pdf',true,90)
on conflict (slug) do update set title=excluded.title, teaser=excluded.teaser, pages=excluded.pages, is_new=excluded.is_new, sort_order=excluded.sort_order;
