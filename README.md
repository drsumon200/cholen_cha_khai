# চলেন চা খাই (Cholen Cha Khai)

**চায়ের খোঁজে, পথে পথে।**  
A community-driven geospatial platform to discover, rate, review, and navigate to local tea stalls across Bangladesh — with zero mandatory login or account creation.

---

## Key Features

- **Bangladesh-First Bilingual UI**: Bengali (`bn`) by default with an instant English (`en`) toggle, BDT currency formatting (`৳`), and coverage across all **64 districts and 8 divisions** of Bangladesh.
- **Interactive Tea Map (`/explore`)**:
  - Google Maps JS API integration with rating-aware SVG markers and `@googlemaps/markerclusterer`.
  - Browser geolocation prompt with clear explanation and district-based fallback if location is denied.
  - Desktop split layout (searchable results panel + map) and mobile full-screen map with expandable bottom sheet and Map/List toggle.
  - Haversine straight-line distance formatting (`250 মিটার দূরে`, `1.2 কিলোমিটার দূরে`), optional Google Maps `DirectionsService` walking/driving route estimation, and a direct **Google Maps-এ খুলুন** navigation link.
  - Graceful interactive Bangladesh fallback map when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is not yet configured.
- **Coordinate Intelligence (`/add`)**:
  - Multi-step anonymous contribution flow requiring no login.
  - Automatically detects and converts **Decimal Degrees** (`24.8949, 91.8687`), **Bengali numerals** (`২৪.৮৯৪৯, ৯১.৮৬৮৭`), **DMS** (`24°53'41.6"N 91°52'07.3"E`), **DDM**, **Google Maps URLs**, and **short links** (`maps.app.goo.gl/...` via `/api/resolve-map-url`).
  - Validates coordinates against Bangladesh boundaries and detects swapped latitude/longitude.
  - Supports interactive map pin placement/dragging and current GPS location.
- **Trustworthy Bayesian Ratings & Tea Culture (`/stall/[id]`, `/search`)**:
  - 5-category rating system: চায়ের স্বাদ, চায়ের দাম, পরিবেশ, পরিচ্ছন্নতা, ব্যবহার ও সার্ভিস.
  - Bayesian weighted rating formula so single-review 5-star stalls do not outrank established community favourites.
  - Filter by tea types (লাল চা, দুধ চা, মালাই চা, আদা চা, লেবু চা, মসলা চা, সাত রঙা চা, etc.), district, price, and minimum rating.
- **Privacy, Anti-Spam & Moderation**:
  - No PII (names, emails, phones) required and no IP addresses stored or exposed publicly.
  - HMAC-hashed IP sliding-window rate limiting, honeypot protection, link filtering, and geospatial + name-similarity duplicate detection.
  - Configurable moderation workflow (`MODERATION_POLICY=queue` by default, or `auto_approve`).

---

## Tech Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS v4, Lucide Icons
- **Maps & Geospatial**: Google Maps JavaScript API (`@googlemaps/js-api-loader`, `@googlemaps/markerclusterer`), PostGIS `GEOGRAPHY(POINT, 4326)`, Haversine formula
- **Backend & Database**: Next.js Route Handlers, Supabase (PostgreSQL + PostGIS + Storage + RLS), Zod validation
- **Testing**: Vitest

---

## Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Google Maps and Supabase keys in `.env.local`.  
   *(If you run `npm run dev` before adding credentials, the app boots gracefully using an interactive Bangladesh fallback map and a local `.local-data/store.json` development store without fabricating fake stalls or stats.)*

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Run lint, tests, typecheck, and production build**:
   ```bash
   npm run lint
   npm test
   npm run typecheck
   npm run build
   ```

---

## Environment Variables (`.env.example`)

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Public (Browser) | Google Maps JS API & Directions API |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anonymous key (read-only via RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Used in Next.js API routes for validated anonymous writes & Storage uploads |
| `NEXT_PUBLIC_APP_URL` | Public | Base URL for metadata & sharing |
| `MODERATION_POLICY` | Server-only | `queue` (default) or `auto_approve` |
| `ADMIN_MODERATION_TOKEN` | **Server-only** | Bearer/header token (`x-admin-token`) for `/api/admin/moderation` |
| `RATE_LIMIT_SECRET` | **Server-only** | Secret salt for hashing client IPs in rate-limiter buckets |

---

## Google Maps API Setup

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable **Maps JavaScript API** (required) and **Directions API** (optional, for in-app walking/driving route previews).
3. Create an API Key and apply **Application restrictions → Websites (HTTP referrers)**:
   - `http://localhost:3000/*` (for local dev)
   - `https://your-production-domain.com/*`
4. Apply **API restrictions** limiting the key strictly to **Maps JavaScript API** and **Directions API**.
5. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`.

---

## Supabase & PostGIS Setup

1. Create a new project on [Supabase](https://supabase.com/).
2. Run the SQL migrations in order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):
   - `supabase/migrations/001_initial_schema.sql` — enables `uuid-ossp`, `postgis`, `pg_trgm`; creates `tea_stalls`, `reviews`, `photos`, `reports`, `contributions`, GiST/GIN indexes, and strict RLS policies.
   - `supabase/migrations/002_rpc_functions.sql` — creates `get_stalls_catalog`, `find_nearby_stalls_for_dedup`, and `get_platform_stats`.
   - `supabase/migrations/003_storage_bucket.sql` — creates the public `stall-photos` bucket (5 MB limit, JPG/PNG/WebP).
3. Copy Project URL, `anon` public key, and `service_role` secret key into `.env.local`. Never expose `SUPABASE_SERVICE_ROLE_KEY` to client components.

---

## Moderation Workflow

By default (`MODERATION_POLICY=queue`), newly submitted tea stalls enter `pending` status and are recorded in `contributions`. Maintainers can either use the built-in `/moderation` dashboard (unlocked with `ADMIN_MODERATION_TOKEN`) or call `/api/admin/moderation` with the `x-admin-token` header:

```bash
# List pending stalls and open reports
curl -H "x-admin-token: YOUR_ADMIN_MODERATION_TOKEN" http://localhost:3000/api/admin/moderation

# Approve a tea stall
curl -X POST http://localhost:3000/api/admin/moderation \
  -H "Content-Type: application/json" \
  -H "x-admin-token: YOUR_ADMIN_MODERATION_TOKEN" \
  -d '{"stallId":"<UUID>","status":"approved"}'
```

---

## Deployment

Deploy seamlessly to **Vercel**:
1. Push the repository to GitHub (`main` branch).
2. Import the repository in Vercel and configure all environment variables from `.env.example`.
3. Add your Vercel production domain to Google Cloud Console HTTP referrer restrictions.

---

## Contributing

Contributions to improve Bengali UX, district/upazila coverage, geospatial accuracy, or accessibility are warmly welcome. Please open an issue or submit a pull request.
