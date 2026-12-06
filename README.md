# Plutox

Plutox is a real-time stock research and analysis dashboard. It provides live price data, company insights, sentiment analysis, and a suite of experimental tools including correlation heatmaps, portfolio stress testing, P&L tracking, and whisper alerts.

A public marketing page sits at `/`, where anyone can search a ticker. The research app itself lives behind authentication at `/dashboard` — a visitor who searches from the landing page is sent through sign-in and then dropped straight onto the stock they asked for.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router) |
| **Language** | TypeScript 5 |
| **Auth** | [Clerk](https://clerk.com/) (`@clerk/nextjs`) |
| **UI** | React 19, Lucide React icons |
| **Styling** | Tailwind CSS 4, `@tailwindcss/typography` |
| **Animations** | Framer Motion |
| **Data** | [yahoo-finance2](https://github.com/gadicc/node-yahoo-finance2) |
| **Blog/Content** | MDX via `next-mdx-remote`, `gray-matter` |
| **Theming** | `next-themes` (dark / light mode) |
| **Utilities** | `clsx`, `tailwind-merge`, `date-fns` |

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** (comes with Node)

### Install Dependencies

```bash
npm install
```

### Configure Environment

Copy `.env.example` to `.env.local` and fill in the variables listed in
[Environment Variables](#environment-variables) below. The two Clerk keys turn on sign-in — create
a free application at [dashboard.clerk.com](https://dashboard.clerk.com) and copy its publishable and
secret keys. Everything else is optional; price and fundamentals data comes from Yahoo Finance and
needs no key. Public pages still load when the Clerk keys are absent.

`.env.local` is gitignored and must never be committed.

### Run the Development Server

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm start
```

### Lint & Typecheck

```bash
npm run lint
npm run typecheck
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in the values you have. `.env.local` is gitignored.
`.env.example` lists names only and contains no secrets.

Set the same names as environment variables in your hosting provider for production. **Never commit
real values.**

Both Clerk keys are required for sign-in and for every protected route. If either key is missing,
public pages still render and protected routes return 503 instead of a server error.

### Required

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Client | Clerk publishable key from the Clerk dashboard. Safe to expose to the browser. Use the development key locally and the production key on Vercel. |
| `CLERK_SECRET_KEY` | **Server — secret** | Clerk secret key from the Clerk dashboard. Grants full access to your Clerk instance; treat it like a password and never expose it to the client. |

### Auth routing

These match the routes implemented in this app. Change them only if you move the pages.

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/dashboard` |

### Optional

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Client | Public origin for canonical URLs, Open Graph, the sitemap, and the OpenRouter referer. Overrides the automatic host. On Vercel production an unset value uses `https://www.plutox.site`. Locally it defaults to `http://localhost:3000`. |
| `OPENROUTER_API_KEY` | **Server — secret** | Enables AI news-sentiment scoring (senLogic) and forecast assumptions via [OpenRouter](https://openrouter.ai/keys). |
| `ALPHA_VANTAGE_API_KEY` | **Server — secret** | News headlines feeding sentiment analysis. [Get a key](https://www.alphavantage.co/support/#api-key). |
| `FMP_API_KEY` | **Server — secret** | Supplementary fundamentals for the DCF model. [Financial Modeling Prep](https://site.financialmodelingprep.com/developer/docs). |

Variables prefixed `NEXT_PUBLIC_` are inlined into the client bundle and are visible to anyone using
the site. Never give a secret that prefix. Without `OPENROUTER_API_KEY` and `ALPHA_VANTAGE_API_KEY`,
sentiment analysis and forecast assumptions fall back to sample data rather than failing.

### Following

Following is a separate, invite-only preview. It stays hidden until `COPY_TRADING_ENABLED` is
`1`, `true`, or `yes`. Access is an email allowlist (`COPY_TRADING_ALLOWLIST`, 5 people at most).
There is no public sign-up.

Sign-in uses SnapTrade OpenID Connect. SnapTrade is an OIDC provider
(`https://api.snaptrade.com/.well-known/openid-configuration`, issuer `https://api.snaptrade.com`).
The grant asks for `openid profile email read` only. SnapTrade requires `read` on every
authorization, and this app never asks for `trade`. A brokerage link uses the Connection Portal
with `connectionType=read`. The verified `sub` becomes the local user. The session is an httpOnly
cookie whose id is stored in Postgres, so the identity source can be replaced later.
`SNAPTRADE_CLIENT_ID` is the OAuth client id. `SNAPTRADE_CONSUMER_KEY` holds the OAuth client
secret (the value SnapTrade shows once). With `SNAPTRADE_MOCK=1` the same screens run on fixture
data and do not call SnapTrade.

Access tokens and refresh tokens are encrypted at rest with AES-256-GCM. `TOKEN_ENCRYPTION_KEY`
is 32 bytes of base64. Each value gets a random IV and a `v1:` prefix so the key can be rotated.
Outside mock mode, saving or reading a token fails if that key is missing.

Holdings quantities are broker-sourced. Weights multiply those quantities by Plutox prices from
Yahoo (the same source as `/api/quote`), captured when the daily snapshot is taken. Brokerage
prices are not stored for display. A page or job only receives a snapshot once it is at least 24
hours old, and the page shows that as at time. Equities and ETFs at or above
`FOLLOWING_MIN_AVG_DOLLAR_VOLUME` (default 1,000,000) are included. Alerts are sentences loaded
when someone opens the alerts page. Nothing is emailed or pushed.

People agree with an unticked checkbox and a separate "Agree and Continue" button. The proof
stored for each acceptance is the person, a version constant next to the consent text, a hash
of that text, and the time. There is no environment default for those versions.

Real SnapTrade keys do not show one tester's holdings to another unless
`SNAPTRADE_SHARING_CONSENT_ON_FILE=1`. While user-facing copy still contains square-bracket
placeholders, `COPY_TRADING_ENABLED` stays off outside mock mode. `npm run check:legal-placeholders`
exits with an error while those placeholders remain. It is not part of `npm run build`.

Set `DATABASE_URL` to the Neon pooled connection string. Apply `drizzle/0000_following.sql` with
`npm run db:migrate`. Use `DATABASE_URL_UNPOOLED` (no `-pooler` host) for that command when you
have it. Without `DATABASE_URL`, mock mode keeps data in process memory only.
`CRON_SECRET` protects `GET /api/cron/following-sync` (daily 22:15 UTC). Vercel sends
`Authorization: Bearer <CRON_SECRET>`.

Every sentence the preview shows is listed in `docs/following-copy.md`.

---

## Routes & Access Control

Access is enforced in `src/proxy.ts` (Next.js 16 renames the middleware file from `middleware.ts` to
`proxy.ts`). Any route not listed as public requires a session.

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Marketing landing page with ticker search |
| `/blog`, `/blog/[slug]` | Public | MDX articles |
| `/sign-in`, `/sign-up` | Public | Clerk auth flows |
| `/api/search` | Public | Ticker autocomplete for the landing page (symbol names only) |
| `/dashboard` | **Protected** | Stock research dashboard (`/dashboard?ticker=AAPL`) |
| `/valuation`, `/options`, `/pnl-calculator` | **Protected** | Analysis tools |
| `/senlogic`, `/correlation`, `/stress-test`, `/whisper-alerts` | **Protected** | Experiments |
| `/api/stock`, `/api/options`, `/api/valuation/*`, `/api/sentiment/*` | **Protected** | Market data (returns `401` JSON when unauthenticated) |

Protected pages redirect unauthenticated visitors to `/sign-in` with the original destination
preserved in `redirect_url`, so users land where they intended after signing in.

---

## Deployment (Vercel)

1. Push the repository to GitHub, then import it at [vercel.com/new](https://vercel.com/new). Next.js
   is detected automatically — no `vercel.json` needed.
2. In the Clerk dashboard, create a **production instance** for your domain and complete the DNS
   records it asks for. Production uses a separate key pair from development.
3. Add every variable from [Environment Variables](#environment-variables) in
   **Vercel → Settings → Environment Variables**, using your production Clerk keys
   and setting `NEXT_PUBLIC_SITE_URL` to your real domain. Paste secrets
   directly into Vercel — do not put them in a file in the repo.
4. Deploy. Confirm that `/` loads for signed-out visitors and that `/dashboard` redirects to sign-in.

---

## File Structure

```
plutox/
├── public/                          # Static assets (SVGs, icons)
├── src/
│   ├── proxy.ts                     # Clerk auth + route protection (Next 16 middleware)
│   ├── app/                         # Next.js App Router (pages & API)
│   │   ├── layout.tsx               # Root layout
│   │   ├── page.tsx                 # Public marketing landing page
│   │   ├── globals.css              # Global styles
│   │   ├── dashboard/page.tsx       # Stock research app (protected)
│   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   ├── sign-up/[[...sign-up]]/page.tsx
│   │   ├── api/
│   │   │   ├── search/route.ts      # Stock search API endpoint
│   │   │   ├── stock/route.ts       # Stock data API endpoint
│   │   │   └── sentiment/
│   │   │       └── [ticker]/route.ts  # Sentiment analysis API
│   │   ├── blog/
│   │   │   ├── page.tsx             # Blog listing page
│   │   │   └── [slug]/page.tsx      # Individual blog post
│   │   ├── correlation/page.tsx     # Correlation heatmap tool
│   │   ├── pnl-calculator/page.tsx  # P&L calculator page
│   │   ├── senlogic/page.tsx        # SenLogic sentiment tool
│   │   ├── stress-test/page.tsx     # Portfolio stress test
│   │   └── whisper-alerts/page.tsx  # Whisper alerts page
│   │
│   ├── components/                  # Reusable UI components
│   │   ├── navbar.tsx               # Top navigation bar (auth-aware)
│   │   ├── clerk-provider-themed.tsx # Clerk provider wired to the app's dark/light theme
│   │   ├── landing/
│   │   │   └── landing-search.tsx   # Landing search that routes guests via sign-in
│   │   ├── stock-search.tsx         # Stock search input
│   │   ├── stock-dashboard.tsx      # Main stock dashboard
│   │   ├── company-info.tsx         # Company info panel
│   │   ├── market-clock.tsx         # Live market clock
│   │   ├── grid-background.tsx      # Grid background effect
│   │   ├── SentimentBadge.tsx       # Sentiment indicator badge
│   │   ├── theme-provider.tsx       # Theme context provider
│   │   ├── theme-toggle.tsx         # Dark/light mode toggle
│   │   ├── blog/                    # Blog components
│   │   │   ├── BlogCard.tsx
│   │   │   ├── BlogList.tsx
│   │   │   ├── SearchInput.tsx
│   │   │   └── TagFilter.tsx
│   │   ├── correlation/            # Correlation tool components
│   │   │   ├── CorrelationHeatmap.tsx
│   │   │   ├── HeatmapGrid.tsx
│   │   │   ├── RiskInsights.tsx
│   │   │   └── useCorrelationStore.ts
│   │   ├── pnl/                    # P&L tracker components
│   │   │   ├── CalendarView.tsx
│   │   │   ├── DayDetails.tsx
│   │   │   ├── TradeForm.tsx
│   │   │   └── usePnLStore.ts
│   │   ├── stress-test/            # Stress test components
│   │   │   ├── ImpactVisualization.tsx
│   │   │   ├── RiskAlert.tsx
│   │   │   ├── ScenarioSelector.tsx
│   │   │   ├── StressTestContainer.tsx
│   │   │   └── useHoldingsStore.ts
│   │   └── whisper/                # Whisper alerts components
│   │       ├── WhisperAlertCreator.tsx
│   │       ├── WhisperContainer.tsx
│   │       ├── WhisperNotification.tsx
│   │       └── useWhisperStore.ts
│   │
│   ├── content/posts/              # Blog content (MDX)
│   │   ├── aapl-earnings.mdx
│   │   ├── ai-web-dev.mdx
│   │   └── getting-started-nextjs.mdx
│   │
│   └── lib/                        # Shared utilities & logic
│       ├── utils.ts                # General utility functions
│       ├── blog.ts                 # Blog data helpers
│       ├── correlation-calculator.ts
│       ├── stress-calculator.ts
│       ├── stress-scenarios.ts
│       ├── whisper-evaluator.ts
│       └── whisper-templates.ts
│
├── next.config.ts                  # Next.js configuration
├── tsconfig.json                   # TypeScript configuration
├── eslint.config.mjs               # ESLint configuration
├── postcss.config.mjs              # PostCSS configuration
├── package.json                    # Dependencies & scripts
└── package-lock.json               # Dependency lock file
```

---

## Key Features

- **Landing Page & Auth** — Public page explaining the product, with a ticker search that carries the
  visitor through sign-up and onto their requested stock.
- **Stock Search & Dashboard** — Look up any ticker for real-time price data, company info, and market stats.
- **Sentiment Analysis (SenLogic)** — AI-driven sentiment scoring for any stock.
- **Correlation Heatmap** — Visualise how different assets move relative to each other.
- **Portfolio Stress Test** — Simulate market scenarios against your holdings.
- **P&L Calculator** — Track daily trades with a calendar-based P&L view.
- **Whisper Alerts** — Set custom price/condition alerts with notifications.
- **Blog** — Articles and insights powered by MDX.

---

## Disclaimer

Plutox is a research tool and does not provide financial advice. Market data is supplied as-is and may
be delayed or incomplete.
