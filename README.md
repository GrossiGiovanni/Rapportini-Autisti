# Rapportini Autisti · EUROSARDA

Web app gestionale per digitalizzare i rapportini giornalieri degli autisti:
compilazione guidata da smartphone, invio, controllo e approvazione da parte
dell'ufficio, export CSV.

## Stack

- **Next.js** (App Router) + **TypeScript**
- **Tailwind CSS** (UI mobile-first, in italiano)
- **Supabase**: Auth, Postgres, Row Level Security
- Deploy su **Vercel**

## Ruoli

| Ruolo | Permessi |
| --- | --- |
| `driver` | Crea e invia i propri rapportini; vede solo i propri; modifica solo quelli in stato `draft` o `rejected` |
| `office` | Vede tutti i rapportini dell'azienda; approva/respinge; note ufficio; export CSV |
| `admin` | Come office + gestione utenti, autisti e mezzi (tipologie trattore/semirimorchio/motrice, assegnazione del mezzo principale agli autisti con storico) |

### Anagrafica mezzi e targhe digitate

L'autista **scrive a mano** targa del mezzo e del semirimorchio: non è
vincolato all'anagrafica e può indicare qualsiasi mezzo, anche di passaggio.
L'anagrafica resta utile per due cose: precompilare il campo con il mezzo
assegnato e ricollegare automaticamente il rapportino al mezzo registrato
quando la targa digitata coincide (confronto senza distinzione di maiuscole,
spazi e trattini), così da alimentare filtri e statistiche. Se la targa non
corrisponde a nulla, il rapportino conserva comunque il testo digitato.

### Ore lavorate, ordinarie e straordinarie

Nessuna delle tre viene digitata: sono tutte ricavate dagli orari di inizio e
fine lavoro da `lib/reports/hours.ts`, unico punto in cui il calcolo esiste.

- **Ore lavorate** = dal primo orario indicato all'ultimo, **meno la pausa**
  quando l'autista l'ha dichiarata (non è tempo lavorato). I due orari
  centrali — fine mattino e inizio pomeriggio — delimitano la pausa: se sono
  vuoti la giornata è continuativa e viene contata per intero, perché molti
  autisti segnano solo inizio e fine giornata. Con tutti e quattro gli orari
  il conto equivale alla somma delle due fasce. Se un orario di fine precede
  quello di inizio si assume un turno oltre la mezzanotte.
- **Ore ordinarie** = fino alla soglia di **10,5 ore** lavorate
  (`ORDINARY_HOURS_LIMIT`).
- **Ore straordinarie** = quanto eccede la soglia.

Lo stesso calcolo alimenta il wizard mentre l'autista compila (ripartizione
mostrata in tempo reale), il dettaglio, l'elenco ufficio e l'export CSV
(colonne *Ore totali*, *Ore ordinarie*, *Ore straordinarie*). Gli orari sono
l'unico dato di partenza, quindi il conteggio vale anche sui rapportini già
salvati e non può andare fuori sincrono se un orario viene corretto.

Le colonne `normal_hours` e `overtime_hours` restano sul database — scritte
dal **server** a ogni salvataggio (`lib/reports/actions.ts`), non più inviate
dal client — per restare interrogabili via SQL. Per riallineare i rapportini
inseriti prima della regola: `supabase/migrations/0006_hours_from_times.sql`
e poi `0007_hours_continuous_day.sql` (quest'ultima contiene la regola
definitiva: eseguire solo la 0007 è sufficiente).

## Flusso stati rapportino

```
draft → submitted → approved
draft → submitted → rejected → (corretto dal driver) → submitted
```

I controlli di sicurezza principali sono nelle **RLS policies** Postgres
(`supabase/migrations/0002_rls_policies.sql`), non solo nel frontend.

---

## 1. Setup locale

Prerequisiti: Node.js 20+, npm.

```bash
git clone https://github.com/GrossiGiovanni/Rapportini-Autisti.git
cd Rapportini-Autisti
npm install
cp .env.example .env.local   # poi compila i valori (vedi sotto)
npm run dev                  # http://localhost:3000
```

Altri comandi:

```bash
npm run lint    # ESLint
npm run build   # build di produzione
```

## 2. Progetto Supabase

Il progetto Supabase di riferimento è già creato:

- Project ref: `udgkbdbzjudhkqcsmzns`
- URL: `https://udgkbdbzjudhkqcsmzns.supabase.co`

Per un nuovo ambiente: crea un progetto su [supabase.com](https://supabase.com),
poi usa URL e chiavi di quel progetto.

## 3. Variabili d'ambiente

Copia `.env.example` in `.env.local` e compila:

| Variabile | Dove trovarla | Note |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Dashboard Supabase → Project Settings → API | Pubblica |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | idem, chiave `anon` | Pubblica, protetta dalle RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | idem, chiave `service_role` | ⚠️ **Solo lato server. Mai nel browser, mai committata.** |
| `NEXT_PUBLIC_APP_URL` | — | `http://localhost:3000` in locale |

⚠️ **Non committare mai** `.env`/`.env.local`, password, connection string
Postgres o la service role key. La repo è pubblica.

## 4. Esecuzione migrations

Dalla dashboard Supabase → **SQL Editor**, esegui in ordine:

1. `supabase/migrations/0001_initial_schema.sql` — tabelle, indici, trigger
2. `supabase/migrations/0002_rls_policies.sql` — funzioni helper + RLS
3. `supabase/migrations/0003_vehicle_types.sql` — tipologie mezzo
   (trattore/semirimorchio/motrice), semirimorchio per tratta, trigger di
   integrità e RLS aggiornate
4. `supabase/migrations/0004_perf_indexes.sql` — indici per la dashboard
5. `supabase/migrations/0005_manual_vehicle_plates.sql` — targhe di mezzo e
   semirimorchio digitate a mano dall'autista

In alternativa con la CLI Supabase:

```bash
npx supabase link --project-ref udgkbdbzjudhkqcsmzns
npx supabase db push
```

## 5. Seed database

Sempre dal SQL Editor, esegui `supabase/seed.sql`. Crea:

- la company demo **EUROSARDA** (id fisso `11111111-1111-1111-1111-111111111111`)
- le 9 voci della checklist pre-start (olio/acqua, carburante, freni, luci,
  pneumatici, pressione, specchi, ralla, documenti)
- 3 mezzi demo

Il seed è idempotente (si può rieseguire senza duplicati) e **non** crea
utenti né profili.

## 6. Creazione utenti Supabase Auth

Gli utenti **non** vengono creati dal codice né dal seed. Dalla dashboard:

1. **Authentication → Users → Add user** (oppure **Invite user** per inviare
   una mail di invito).
2. Inserisci l'email reale della persona e una password (o lascia che la
   imposti lei via invito).
3. Ripeti per ogni persona:
   - Lello Podda (autista)
   - Lorena Poggio (ufficio)
   - Giovanni Grossi (amministratore)
   - Aris Grossi (amministratore)

## 7. Collegamento utenti alla tabella `profiles`

Ogni utente Auth deve avere una riga in `public.profiles` con lo stesso UUID.

1. Recupera l'UUID di ogni utente: **Authentication → Users**, colonna
   **UID** (oppure `select id, email from auth.users;` nel SQL Editor).
2. Apri `supabase/seed_profiles_example.sql`: contiene le INSERT già pronte
   (commentate) con placeholder.
3. Sostituisci i placeholder `REPLACE_WITH_..._UUID` con gli UUID reali,
   decommenta ed esegui nel SQL Editor.

## 8. Assegnazione ruoli

Il file di esempio assegna già i ruoli corretti:

| Persona | Ruolo | Company |
| --- | --- | --- |
| Lello Podda | `driver` | EUROSARDA |
| Lorena Poggio | `office` | EUROSARDA |
| Giovanni Grossi | `admin` | EUROSARDA |
| Aris Grossi | `admin` | EUROSARDA |

> Il **primo profilo admin** va inserito via SQL Editor (come sopra), perché
> le RLS permettono la creazione di profili solo agli admin. Gli utenti
> successivi possono essere collegati anche dall'app: pagina
> **Admin → Autisti → “Collega nuovo utente”** (serve comunque creare prima
> l'utente in Supabase Auth).

## 9. Deploy su Vercel

1. Su [vercel.com](https://vercel.com) → **Add New → Project** → importa la
   repo GitHub `GrossiGiovanni/Rapportini-Autisti`.
2. Framework preset: **Next.js** (rilevato automaticamente). Nessuna
   configurazione build particolare.
3. Configura le variabili d'ambiente (punto 10) **prima** del primo deploy.
4. Deploy. Ogni push su `main` farà un deploy di produzione, le PR generano
   preview.
5. Dopo il primo deploy, imposta `NEXT_PUBLIC_APP_URL` con l'URL di
   produzione e, nella dashboard Supabase → **Authentication → URL
   Configuration**, aggiungi l'URL Vercel tra i **Redirect URLs** e come
   **Site URL**.

## 10. Variabili d'ambiente su Vercel

Project → **Settings → Environment Variables** (ambienti Production e
Preview):

| Nome | Valore |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://udgkbdbzjudhkqcsmzns.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chiave `anon` del progetto |
| `SUPABASE_SERVICE_ROLE_KEY` | chiave `service_role` (⚠️ mai esposta al client; su Vercel è disponibile solo alle funzioni server) |
| `NEXT_PUBLIC_APP_URL` | URL di produzione, es. `https://rapportini-autisti.vercel.app` |

---

## Struttura del progetto

```
app/
  (auth)/login/            # Login email+password
  auth/callback/           # Callback invito/magic link
  (driver)/                # Area autista (bottom navigation)
    dashboard/
    rapportini/nuovo/      # Wizard a 5 step
    rapportini/miei/
    rapportini/[id]/       # Dettaglio + modifica (se draft/rejected)
  (admin)/admin/           # Area ufficio/admin (top navigation)
    rapportini/            # Elenco con filtri + dettaglio con approva/respingi
    autisti/  mezzi/  export/
  api/export/              # Route handler export CSV
components/
  ui/  forms/  reports/  layout/
lib/
  supabase/                # client.ts (browser), server.ts (SSR), admin.ts (service role)
  validations/  reports/  admin/  auth/  export/
supabase/
  migrations/  seed.sql  seed_profiles_example.sql
types/database.types.ts
middleware.ts              # Refresh sessione + protezione route
```

## Wizard rapportino (mobile-first, 5 step)

1. **Dati giornata** — data, **targa del mezzo digitata a mano** (precompilata
   con il mezzo assegnato all'autista, sempre modificabile), km partenza,
   ora inizio mattino
2. **Checklist pre-start** — facoltativa e saltabile; OK / Non OK / N.A.
   per voce, nota obbligatoria se "Non OK"
3. **Tratte** — N tratte (partenza, arrivo, cliente/commessa e note
   opzionali); ogni tratta ha un campo libero per la **targa del
   semirimorchio** agganciato, che può cambiare da una tratta all'altra e
   resta vuoto se si viaggia senza rimorchio
4. **Chiusura giornata** — km arrivo, orari, ore normali/straordinarie,
   trasferta, note
5. **Riepilogo e invio** — conferma dati e invio (oppure salvataggio bozza in
   qualsiasi momento)

Validazioni chiave (frontend + Zod lato server + vincoli/RLS lato DB):
km arrivo > km partenza, almeno una tratta, nota obbligatoria sulle voci
checklist "Non OK", rapportini `approved` non modificabili dal driver,
utenti/mezzi inattivi bloccati.

## Sicurezza

- RLS attive su **tutte** le tabelle; funzioni helper `current_profile()`,
  `current_company_id()`, `current_role()`, `is_admin()`, `is_office()`,
  `is_driver()` (SECURITY DEFINER).
- Isolamento per `company_id`: nessun utente accede a dati di altre aziende.
- Operazioni sensibili solo via **server actions / route handlers**.
- `SUPABASE_SERVICE_ROLE_KEY` usata solo in `lib/supabase/admin.ts`
  (modulo `server-only`, la build fallisce se importato lato client) ed
  esclusivamente per la scrittura dell'audit log.

## Non incluso in questo MVP (previsto in futuro)

- Upload file / foto tachimetro / allegati DDT (Supabase Storage)
- Tabella `report_attachments` e componente `FileUpload`
