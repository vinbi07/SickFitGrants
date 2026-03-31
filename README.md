# SickFit Grants Tracker

Full-stack migration of the SickFit manual grant tracker into:

- Frontend: React + Vite + TypeScript
- Backend: Node.js + Express + TypeScript
- AI route: Gemini 1.5 Pro via @google/generative-ai

## Quick Start

1. Install dependencies in each app:
   - `npm install`
   - `npm install --prefix frontend`
   - `npm install --prefix backend`
2. Create backend env file:
   - Copy `backend/.env.example` to `backend/.env`
   - Fill `GEMINI_API_KEY`
3. Start both apps:
   - `npm run dev`
4. Open frontend at http://localhost:5173

## Notes

- API key stays server-side in backend env.
- Frontend stores grants in localStorage for now.
- Next step can be Supabase/Postgres migration.
