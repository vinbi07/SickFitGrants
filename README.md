# SickFit Grants Tracker

Grant tracker built with:

- Frontend: React + Vite + TypeScript
- API layer: Supabase Edge Functions
- Database: Supabase Postgres

## Quick Start

1. Install dependencies in each app:
   - `npm install`
   - `npm install --prefix frontend`
   - `npm install --prefix backend`
2. Configure frontend env:
   - Copy `frontend/.env.example` to `frontend/.env`
   - Fill `VITE_SUPABASE_URL`
   - Fill `VITE_SUPABASE_ANON_KEY`
3. Configure Supabase Edge Function secrets:
   - `PROJECT_URL` with your Supabase project URL
   - `SERVICE_ROLE_KEY` with your Supabase service role key
   - optional `EXTRA_GRANT_SOURCE_URLS`
4. Apply [schema.sql](/C:/Users/Vinbi/SickFitGrants/backend/supabase/schema.sql:1) to your Supabase project.
5. Deploy or serve the functions from `backend/supabase/functions`.
6. Start the frontend:
   - `npm run dev --prefix frontend`
7. Open frontend at http://localhost:5173

## Notes

- Scan jobs live in Supabase instead of Express memory.
- Edit the full source list in `backend/data/grant-sources.json`.
- `EXTRA_GRANT_SOURCE_URLS=` still works as an optional comma-separated function secret.
- `PROJECT_URL` and `SERVICE_ROLE_KEY` are custom Edge Function secrets so they can be entered in the Supabase dashboard without the reserved `SUPABASE_` prefix.
- Instagram URLs are currently detected and skipped by the backend. This scanner is built for public web pages, not Instagram posts/profiles.
