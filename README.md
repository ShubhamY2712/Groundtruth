# Groundtruth: India GCC planner

Plan a first Global Capability Centre (GCC) in India on numbers you can trace.

Groundtruth ranks Indian cities by the fully-loaded cost of your team. It counts only the state incentives you qualify for and lays out a week-by-week setup roadmap. Where public sources disagree, it shows every value, and every number links to the public source it came from.

**[Live demo](https://groundtruth-bay.vercel.app)** · **[Pitch deck (PDF)](docs/Groundtruth-deck.pdf)** · By Shubham Yawalkar, October 2026

![Plan page: the three best-fit cities for a 60-person team](docs/screenshots/plan.jpg)

## The problem

India has more than 2,000 GCCs, but even the basics depend on who you ask:

- GCC counts range from 536 to 2,117.
- Office rents for the same city and quarter differ by up to 37%.
- Most headline state incentives exclude the metros where most GCCs go.

First-time, mid-market companies make a decision that locks in cost for years. Most do it on referrals, without an India team or a Big 4 budget. Groundtruth is a planner built for that buyer.

## What you can do

| Tab | What it does |
|---|---|
| **Plan** | Opens with the answer: the three best-fit cities for your team, with year-one or 3-year net cost and whether each state's incentive applies yet. Below it, six metros and five tier-2 cities as bars, a table or an India map, ranked by net cost or talent depth. Select a city to see its cost breakdown in a side panel. Also: editable assumptions, a rent-source switch that exposes a live source conflict, and a board memo (preview or Markdown) with a link that reopens the scenario. |
| **Roadmap** | Week-by-week Gantt plan that stretches with team size and setup model, plus a break-even chart showing when an own entity beats managed employment, derived from each vendor's own numbers. |
| **State incentives** | Eligibility at your headcount across 11 cities, and nine state policies with status (notified, partial, unverified, draft) and the catch in each. |
| **Where sources disagree** | Eight contested numbers plotted with their spread, the planner's default and why, plus a searchable register of 30 sources, with commercial interests flagged. |
| **Providers** | Track records graded A–D by evidence strength: client-verified, press-reported deal, secondary list, or self-reported. |
| **Ask** | A drawer opened from the header on any tab. Plain-English questions answered from your plan first, then backed by the sourced facts. When the data isn't there, it says so instead of guessing. |

| Map | City breakdown |
|---|---|
| ![Map view with a city selected](docs/screenshots/map.png) | ![City side panel](docs/screenshots/city.jpg) |
| **Roadmap** | **Break-even** |
| ![Setup roadmap](docs/screenshots/roadmap.jpg) | ![Break-even chart](docs/screenshots/breakeven.png) |
| **Ask** | **Where sources disagree** |
| ![Ask drawer](docs/screenshots/ask.jpg) | ![Source conflicts](docs/screenshots/sources.jpg) |

The app follows the system light or dark setting, works with a keyboard (including a city picker for the map) and fits phone screens.

## How the numbers work

- **Talent:** engineers × the city's median pay, split by senior share, plus employer on-costs (an assumption, default 12%). Pay medians come from Flexiple's public talent graph. No source publishes tier-2 pay by role, so tier-2 pay is the nearest metro's median minus an editable discount (default 20%; sources say 15–35%).
- **Office:** seats × sq ft per seat × rent × 12. Metro rents come from Knight Frank or CRE Matrix (Q1 2026, switchable). Tier-2 rent is the nearest metro's rent minus an editable discount, except Ahmedabad, which has a published figure.
- **Incentives** are coded as rules (`lib/calc.ts`), so eligibility follows your headcount, salary thresholds, zones and parent-company status. Unverified or draft policies count as ₹0. Gujarat's figures are labelled estimates because its eligibility thresholds weren't in the sources checked.
- **Setup model and break-even:** each vendor's per-person fee × its own stated break-even headcount gives the monthly entity running cost it implies.
- **Ask** (`lib/ask.ts`) detects the intent and the cities or states in a question. It computes the answer from your current plan, then retrieves the supporting facts. An optional API route can have Google's Gemini (free tier) reword the answer, using only those facts. Any AI answer that contains a figure not found in the facts is discarded, and the computed answer shows instead.

Assumptions are shown as dashed chips in the app. Incentive amounts are indicative, not legal or tax advice.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Vitest · Vercel. The fonts (Inter, JetBrains Mono) are self-hosted. The India map is a projected SVG generated at build time with d3-geo, so there is no map library at runtime.

```
app/
  page.tsx              → renders the client app
  api/ask/route.ts      → optional Gemini-worded answers for Ask
components/             → one panel per tab, plus shared UI (chips, sliders, cards)
lib/
  calc.ts               → cost model, incentive rules, setup-model advice
  roadmap.ts            → week-by-week plan
  ask.ts                → intent detection, computed answers, fact retrieval
  memo.ts               → Markdown board memo
  data/                 → cities, states, sources, conflicts, providers, facts, map
  __tests__/            → unit tests for the model, Ask and roadmap
scripts/build-map.mjs   → regenerates lib/data/india-map.ts from the boundary file
docs/                   → pitch deck and screenshots
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run lint && npm run typecheck
```

Requires Node 20 or newer. `npm run build:map` regenerates the India map; you only need it if the boundary file changes.

### Optional: AI-worded answers in Ask

Ask works without any key: it returns the computed answer with its sourced facts. A Gemini key only lets Gemini reword that answer.

1. Create a free API key at [Google AI Studio](https://aistudio.google.com/apikey). No billing account is needed.
2. Locally: copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`.
3. On Vercel: Project → Settings → Environment Variables, add `GEMINI_API_KEY` for Production and Preview, then redeploy.

`GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`. When the free daily limit runs out, Ask falls back to the computed answer.

## Data and limits

- All data is compiled from public sources as of October 2026. The full list is in the app's source register (`lib/data/sources.ts`).
- Pay medians are city-wide, not matched by role or level.
- Tier-2 GCC counts and talent pools are mostly unpublished, so the app shows "not published" instead of a number.

## About

Groundtruth began as a take-home for Flexiple's AI Product internship in October 2026 and is now developed as an independent project.

## Credits

Map boundary: Survey of India outline via the [DataMeet India community](https://github.com/datameet/maps) (CC BY 4.0).

## License
© 2026 Shubham Yawalkar
