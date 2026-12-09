# GELD IM GRIFF

Eine statische, deutschsprachige Website mit sechs kostenlosen Workbooks und einer 5-Tage-Sparchallenge. Gestaltung: Creme, Beige und Salbeigrün.

## Lokal ansehen
Öffne `index.html` im Browser. Die eigenständigen Dateien unter `produkte/` sind direkt herunterladbar und können über **Drucken / als PDF speichern** als PDF exportiert werden.

## Website veröffentlichen (GitHub Pages)
1. Öffne **Settings → Pages** im Repository.
2. Wähle bei **Build and deployment → Source** die Option **GitHub Actions**.
3. Der Workflow `.github/workflows/pages.yml` veröffentlicht die Website nach einem Push auf `main` automatisch.
4. Erwartete Adresse: https://lordlolqdh.github.io/Business-dings/

## Vor öffentlicher Veröffentlichung zwingend erledigen
- `rechtliches.html`: vollständige Impressumsangaben eintragen und eine zum tatsächlichen Betrieb passende Datenschutzerklärung ergänzen und prüfen lassen.
- Auf der Website eine echte Kontaktadresse ergänzen.
- Prüfen, ob der Name „GELD IM GRIFF“ markenrechtlich und geschäftlich verwendet werden darf.

## Aktueller Stand
Alle Downloads sind kostenlos. Diese Version hat keine Zahlungsabwicklung, Newsletter-Anmeldung oder Analyse-Tracker. Die Workbooks dienen der allgemeinen Selbstorganisation und Information und ersetzen keine individuelle Fachberatung.


## GELD IM GRIFF – Shop-Grundlage

- `scripts/generate_workbooks.py` erzeugt beim GitHub-Pages-Build sieben vollständige, gestaltete Workbooks (jeweils Cover, Anleitung, Arbeitsseiten und Abschlussseite) sowie separate Cover-Vorschauen.
- Die PDFs verwenden eingebettete DejaVu-Schriften mit vollständiger deutscher Zeichensatz-Unterstützung (ä, ö, ü, ß). Die Vorschau-PDFs enthalten ausschließlich die erste Seite.
- Die vollständigen PDFs bleiben die eigentlichen Downloads; für spätere kostenpflichtige Produkte werden Dateien in den privaten Supabase-Bucket `gig-shop-files` verschoben.
- Shop-Daten liegen isoliert in den Tabellen `gig_shop_products`, `gig_shop_orders`, `gig_shop_download_tokens` und `gig_shop_email_events` im Supabase-Projekt `KDS-AI-v1`.
- Die öffentliche Katalogfunktion liegt in `supabase/functions/gig-shop-catalog/index.ts`.
- Secrets wie Resend-API-Key, Absenderadresse und spätere Stripe-Schlüssel gehören ausschließlich in Supabase Edge Function Secrets – niemals in GitHub oder Frontend-Code.
