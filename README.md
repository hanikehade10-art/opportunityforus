# OpportunityForUs (OFU)

**Opportunities Without Limits.**  
*Built in Nigeria. Open to everyone. Designed for global impact.*

- **Website:** https://opportunityforus.tech (and https://www.opportunityforus.tech)
- **Public Contact:** hello.opportunityforus@gmail.com

---

## Central Rule

**OpportunityForUs is for EVERYONE.**  
Educational background, qualifications, profession, skill level, social status, financial status, and location must never decide whether the platform is meant for someone. Education, schools, degrees, and CVs are always optional. People in skilled trades, agriculture, creative work, community initiatives, business, education, and employment are all first-class audiences.

---

## Architecture

- **Frontend:** React + TypeScript + Tailwind CSS (Vite), mobile-first and lightweight for basic phones and slow data.
- **Server:** Express (`server.ts`, added in backend steps) for privileged operations, server-side input validation, moderation logging, and future Phase 2 AI grounding.
- **Database & Authentication:** Supabase (PostgreSQL with Row-Level Security + Supabase Auth).
- **Email:** Custom SMTP configured for `opportunityforus.tech`.

---

## Brand Design Tokens

Defined in `src/index.css`:

- **Midnight Navy (primary brand identity, headers, dark sections, footer, headings):** `#0B1F44`
- **Midnight Navy Hover:** `#071633`
- **Gold (primary CTA buttons, highlights, active accents — always `#0B1F44` text on Gold):** `#FCA311`
- **Gold Hover:** `#E5920A`
- **Ivory (main page background & breathing space):** `#F8FAFC`
- **Slate Blue (secondary accents, links, verified marks, orbital motifs):** `#4B6CB7`
- **White (cards, elevated surfaces, text on Midnight Navy):** `#FFFFFF`
- **Body Text:** `#0F172A`
- **Muted Text:** `#475569`

---

## Environments & Secrets Handling

- Maintain separate Supabase projects/branches and secrets for **local**, **preview**, and **production**.
- Copy `.env.example` to `.env.local` for local development (`.env*` is git-ignored).
- Never store secrets, passwords, API keys, or `SUPABASE_SERVICE_ROLE_KEY` in source code, browser bundles, or chat.
- Pre-launch search indexing is disabled (`noindex, nofollow` + `public/robots.txt`). Public indexing will be enabled at launch while account and admin routes remain `noindex` permanently.

---

## Scripts

```bash
npm run dev      # Start development server on port 3000
npm run build    # Build production bundle to dist/
npm run lint     # Type-check with TypeScript (tsc --noEmit)
```
