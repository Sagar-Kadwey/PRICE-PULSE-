# PRICE PULSE

**Simple, guardrail-safe pricing intelligence for small businesses.**

PRICE PULSE helps small retailers, D2C brands, and marketplace sellers answer three everyday questions in minutes—without needing a data analyst or spreadsheets:

1. **Am I selling my products at the right price?**
2. **Should I increase, decrease, or keep my current prices?**
3. **How will a price change affect my profit?**

---

## Key Features

- **Beginner-Friendly Onboarding & Home Dashboard**: First-time Welcome screen with one-click access to either upload your own CSV data or explore the built-in **GreenLeaf Organics** 40-product demo store.
- **Simple 4-Item Navigation**: Focused on `Home`, `My Products`, `Price Advice`, and `Settings`, with advanced tools (`Upload Data`, `What-If Simulator`, `Market & Matching`, `Reports & Export`, and `Data Sources`) tucked under **More Tools**.
- **Deterministic Pricing Engine**: All margin, pack-size normalisation, market median, outlier filtering, sales trend, stock cover, guardrail, and simulation math runs deterministically in TypeScript (`src/engine/pricingEngine.ts`). AI never invents numbers.
- **Built-in Profit Guardrails**: Every suggestion and manual price edit is checked against your minimum profit margin floor (including optional packaging, shipping, marketplace fees, and tax). Prices never change automatically—every update requires confirmation and supports one-click **Undo**.
- **Smart CSV Uploader**: Drag-and-drop import for Products, Sales History, and Market Prices CSVs with automatic file-type detection, intelligent column alias mapping, pack-size extraction from product titles, plain-English validation hints, and downloadable templates.
- **What-If Price Simulator**: Interactive slider and live preview comparing **Current vs. New** price, profit per unit, margin %, revenue, and gross profit across two clearly labelled scenarios (*If sales stay the same* vs. *If customer demand adjusts — Simulated*).
- **Market Comparison & Match Review**: Pack-size normalised unit-price comparisons (weight in `g`, volume in `ml`, count in `pieces`), IQR outlier detection, stale-data filtering, manual match confirmation, competitor price-change alerts, and a 30-pair match accuracy labelling tool.
- **Bilingual Support & Indian Formatting**: Switch between **English** and **Hindi** (`हिन्दी`) with `en-IN` number and `₹` currency formatting.
- **Ask Price Pulse Assistant (Offline-Safe)**: Optional Gemini-backed Q&A grounded strictly on your loaded store data, with an automatic deterministic rule-based fallback when no API key is configured.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons, Motion, Recharts, PapaParse
- **Backend**: Node.js + Express (`server.ts`) serving Vite in development and built static assets in production
- **Optional AI**: `@google/genai` (server-side only via `/api/assistant` and `/api/match-assist`)
- **Persistence**: Modular `localStorage` persistence layer (`src/storage/storageLayer.ts`)

---

## Getting Started

### Prerequisites

- Node.js 20+ (or compatible runtime)
- npm

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env` if you want to enable optional Gemini assistance:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables AI-assisted wording in **Ask Price Pulse** and ambiguous match review. The app works fully offline without it using deterministic fallbacks. |
| `PORT` | Optional | Server port (defaults to `3000`). |

### Running Locally

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite development server on port `3000`. |
| `npm run build` | Builds the production frontend bundle into `dist/`. |
| `npm run start` | Runs the production server (`node server.ts`). |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`). |
| `npm run test:engine` | Runs all 18 deterministic pricing engine unit tests. |

---

## Project Structure

```text
├── server.ts                          # Express backend, Gemini proxy routes, Vite middleware
├── src/
│   ├── App.tsx                        # Main application state, routing, and onboarding flow
│   ├── types/pricing.ts               # Core data models & engine types
│   ├── engine/
│   │   ├── pricingEngine.ts           # Pure deterministic pricing, matching, & simulation engine
│   │   └── engine.test.ts             # 18 unit tests covering formulas, guardrails, & portfolio checks
│   ├── data/greenLeafDemo.ts          # 40-product GreenLeaf Organics demo dataset (synthetic)
│   ├── storage/storageLayer.ts        # LocalStorage persistence & state helpers
│   ├── utils/format.ts                # Indian currency/number formatting, CSV export, i18n helper
│   ├── components/
│   │   ├── layout/AppShell.tsx        # Responsive 4-item sidebar + mobile floating pill nav
│   │   ├── panels/AskAssistantDrawer.tsx
│   │   └── ui/                        # Reusable primitives, badges, and meters
│   └── pages/
│       ├── WelcomePage.tsx            # First-time user onboarding screen
│       ├── HomePage.tsx               # Simple daily pricing summary & top 3 opportunities
│       ├── UploadPage.tsx             # Smart drag-and-drop CSV importer with column mapping
│       ├── ProductsPage.tsx           # Clean catalog table/cards + add/edit/detail drawers
│       ├── RecommendationsPage.tsx    # Price Advice (Too High / Too Low / Good Price) + Undo & Bundles
│       ├── SimulatorPage.tsx          # What-If price simulator with plain-English trade-offs
│       ├── MarketIntelligencePage.tsx # Unit-price range bars, match review, & price-change alerts
│       ├── ReportsPage.tsx            # CSV report exports & 30-pair match accuracy tracker
│       ├── CompliancePage.tsx         # Data sources, audit log, & legal data policy
│       └── SettingsPage.tsx           # Store settings, profit guardrails, & advanced pricing rules
```

---

## Backend API Endpoints

- `GET /api/health` — Returns server status and whether Gemini is configured.
- `POST /api/assistant` — Answers pricing questions strictly from the provided deterministic engine snapshot (returns `503` if unconfigured so the client seamlessly uses the local engine fallback).
- `POST /api/match-assist` — Evaluates ambiguous product title pairs (match scores 50–89) for same product type and variant conflicts.

---

## Data Trust & Legal Notice

- All demo competitor prices in **GreenLeaf Organics** are synthetic and clearly labelled (`Synthetic`).
- No automated web scraping is built into the application.
- **Non-coordination policy**: Advice is for your own store's prices only. PRICE PULSE does not help businesses coordinate prices.
