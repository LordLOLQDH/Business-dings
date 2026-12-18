# GELD IM GRIFF

Statische, deutschsprachige Website (GitHub Pages) mit kostenlosen Workbooks. Downloads laufen über Einmal-Links aus einem Supabase-Backend (privater Speicher, Edge Functions, Löschfristen).

**Features:** Katalog mit Suche, Kategorien und Merkliste · Detail-Dialog mit Cover-Vorschau · optionale E-Mail mit Einwilligung (30 Tage, dann automatisch gelöscht) · Einmal-Links (30 Min, einmal nutzbar, nur Hash gespeichert) · Rate-Limit · Hell/Dunkel-Modus · ohne Cookies, ohne Tracker, ohne externe Schriften · barrierearm (Tastatur, Fokus, `prefers-reduced-motion`).

## Struktur

```
index.html  download.html          Seiten
assets/     style.css app.js config.js products.json
vorschau/   <slug>-cover.png       Cover (nur Seite 1)
produkte/   <slug>.pdf             Fallback-Downloads ohne Backend
supabase/   schema.sql  functions/shop-create-link  functions/shop-download
```

## Ohne Backend starten (2 Minuten)

`assets/config.js` leer lassen. Die Buttons laden dann direkt `produkte/<slug>.pdf`. Neue Workbooks: Eintrag in `assets/products.json`, Cover nach `vorschau/<slug>-cover.png`, PDF nach `produkte/<slug>.pdf`.

## Supabase-Backend einrichten

**1. Projekt anlegen** auf supabase.com (Region EU/Frankfurt wählen). Unter *Project Settings → API* findest du die **Project URL** und den **anon public** Key.

**2. Datenbank anlegen:** *SQL Editor → New query*, den Inhalt von `supabase/schema.sql` einfügen, *Run*. Das erzeugt Tabellen `gs_products`, `gs_download_tokens`, `gs_email_requests`, die View `gs_catalog`, den privaten Bucket `gs-files` und trägt alle 12 Workbooks ein. (Neue Tabellen mit Präfix `gs_`, damit nichts mit deinen alten `gig_shop_*`-Tabellen kollidiert. Die alten kannst du später löschen.)

**3. PDFs hochladen:** *Storage → gs-files → Upload*. Dateinamen exakt wie in `file_path` (z. B. `geldplan.pdf`). Bucket muss **Private** bleiben.

**4. Secrets setzen** (Terminal, [Supabase CLI](https://supabase.com/docs/guides/cli) installiert):
```bash
supabase login
supabase link --project-ref DEIN_PROJECT_REF
supabase secrets set SITE_URL=https://lordlolqdh.github.io/Business-dings \
  ALLOWED_ORIGIN=https://lordlolqdh.github.io \
  IP_SALT=$(openssl rand -hex 16)
```
`SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY` stellt Supabase den Functions automatisch bereit. Den service_role Key niemals ins Frontend oder nach GitHub.

**5. Functions deployen** (aus dem Repo-Ordner):
```bash
supabase functions deploy shop-create-link
supabase functions deploy shop-download --no-verify-jwt
```
`--no-verify-jwt` ist bei `shop-download` nötig, weil der Browser den Link ohne Header öffnet. Er ist durch den Einmal-Token geschützt.

**6. Frontend verbinden:** in `assets/config.js` Project URL und anon Key eintragen, committen, pushen. Der Katalog kommt jetzt aus der Datenbank (bei Fehlern greift `products.json`).

**7. Aufräum-Job:** *Database → Extensions → pg_cron* aktivieren, dann im SQL Editor die auskommentierte Zeile `select cron.schedule(...)` am Ende von `schema.sql` ausführen. Sie löscht E-Mails nach 30 Tagen.

**8. Testen:**
```bash
curl -s -X POST "$SUPABASE_URL/functions/v1/shop-create-link" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -H "Content-Type: application/json" \
  -d '{"slug":"geldplan"}'
```
Die zurückgegebene `url` im Browser öffnen: PDF lädt. Ein zweiter Aufruf leitet auf `download.html` (verbraucht).

### Fehlersuche
- **CORS-Fehler:** `ALLOWED_ORIGIN` muss exakt die Origin sein (ohne Pfad, ohne Slash am Ende).
- **404 „Workbook nicht gefunden“:** Slug oder `is_active` in `gs_products` prüfen.
- **Download leitet auf download.html:** Link abgelaufen/benutzt, oder Datei fehlt im Bucket (Namen mit `file_path` vergleichen).
- **Logs:** *Edge Functions → Logs*.

## Veröffentlichen

Wie bisher über *Settings → Pages → GitHub Actions* (`.github/workflows/pages.yml` bleibt unverändert).

## Noch offen (vor dem Launch)
- `rechtliches.html` und `email-loeschen.html` sind **nicht** Teil dieser Neuerstellung. Impressum und Datenschutz müssen vollständig sein und die Datenverarbeitung dieser Version abdecken (GitHub Pages, Supabase, gehashte IP für Rate-Limit, E-Mail mit Einwilligung, 30 Tage). Rechtlich prüfen lassen.
- `email-loeschen.html` spricht die alten Functions an. Es fehlt noch eine Function zum Löschen per E-Mail bzw. Löschcode (Tabelle `gs_email_requests` ist vorbereitet).
- Bezahlte Workbooks: `price_cents > 0` wird bewusst blockiert. Bezahlung (z. B. Stripe Checkout plus Webhook, der erst nach Zahlung einen Token erzeugt) ist noch nicht gebaut.
- Name „GELD IM GRIFF“ markenrechtlich prüfen.
