# Supabase – GELD IM GRIFF

Produktives Projekt: **KDS-AI-v1**.

Vorhanden: `public.gig_shop_products`, `public.gig_shop_download_requests`, privater Bucket `gig-shop-files` und Edge Functions `gig-shop-catalog`, `gig-shop-request-download`, `gig-shop-redeem-download`, `gig-shop-request-email-deletion`, `gig-shop-check-email-deletion`.

Die produktive Datenbank ist bereits über Supabase-Migrationen eingerichtet. Die zuvor hochgeladene Root-Datei `schema.sql` verwendete eine ältere inkompatible `gs_*`-Struktur und darf nicht auf das aktive Projekt angewendet werden.

Das Frontend verwendet ausschließlich die Projekt-URL und den Publishable Key. Niemals Service-Role- oder Secret-Keys im Browser verwenden. Vollständige PDFs gehören ausschließlich in `gig-shop-files`; nur Cover und Vorschauen bleiben öffentlich.
