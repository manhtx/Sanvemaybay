# FlyCheap AI — Product Plan

## Ambition

FlyCheap AI aims to become a global **AI Travel Opportunity Intelligence Engine**, shifting travel planning from *search-driven travel* ("Where do you want to go?") to *opportunity-driven travel* ("What are the best travel opportunities available right now?").

At full long-term global scale, the platform continuously monitors worldwide flight and travel markets, detects statistically anomalous pricing and high-value itineraries, computes true end-to-end trip costs and connection risks, and answers the core user question:

> *"If I want the best trip for my budget, where should I go, when, and how?"*

Long-term expansion progresses from a focused Vietnam flight-deal wedge to multi-origin domestic hubs, Asia-Pacific and global flight coverage, and ultimately a full **Travel Opportunity Intelligence Platform** spanning hotel intelligence, destination cost modeling, full trip budgeting, travel calendars, and AI trip planning—monetized through unbiased affiliate partnerships, premium subscriptions, and B2B data products while strictly remaining a non-OTA platform (no direct ticketing, payment processing, or refund management).

---

## Users and problem

### Target Users

- **Primary Users:** Frequent travelers, deal seekers, digital nomads, freelancers, remote workers, and cost-conscious travelers with flexible schedules or destinations who prioritize total value over rigid itineraries. The initial wedge focuses on Vietnamese independent travelers departing from Hanoi (HAN) and Ho Chi Minh City (SGN).
- **Secondary Users:** Travel hackers, backpackers, families planning trips early, and exploratory travelers open to discovering new destinations based on price anomalies.

### Problem

Finding genuinely good flight deals today is fragmented, time-consuming, and opaque:

- Travelers must manually search across multiple airline and OTA websites without knowing which destinations are currently discounted.
- Headline fares hide true trip costs (baggage, seat selection, payment fees, transit hotels, transit visas, and long layovers).
- Users lack historical context to judge whether a fare is a rare anomaly or normal seasonal pricing, and lack evidence-backed guidance on whether to buy now, monitor, or wait.
- Multi-leg and self-transfer itineraries expose travelers to uncalculated connection, terminal-change, and separate-ticket risks.

---

## Capabilities

### Implemented in Repository (Core V1 Wedge)

- **Opportunity-First Deal Feed & Discovery:** Ranked homepage feed (`/`), `/deals`, `/explore`, `/search`, `/route/:routePair`, and `/tet-2027` supporting filtering by origin, destination, budget, region, date range, max stops, and max flight duration, with transparent rule-based preference ranking.
- **Deterministic Deal Detection & Confidence Gating:** Statistical comparison against historical baselines (`analyze-price`), separating Deal Score from Confidence Score and quarantining extreme low-sample outliers (`n < 3`).
- **Price History & Analytics:** Append-only `price_history` time-series with 7/30/90/180-day charts, median/percentile/volatility/weekday summaries, and a conservative rule-based `forecastPrice` baseline (requires >= 14 valid observations and displays limitations).
- **True Cost & Risk Analysis:** Itemized fee breakdown (base fare, taxes, baggage, seats, payment, transit) distinguishing provider-known, user-entered, and unknown costs; explicit self-transfer/separate-ticket risk ratings (`combineSelfTransferOptions` enforcing >= 120-minute same-airport buffers).
- **Buy Decision & Grounded AI Explanation:** Rule-based decision states (`BUY_NOW`, `BUY_SOON`, `MONITOR`, `WAIT`, `INSUFFICIENT_DATA`) paired with schema-validated `ai-explainer` summaries separating deterministic Facts, System Inference, and AI Explanation with rule-based fallback.
- **Freshness Lifecycle & Outage Resilience:** Explicit freshness badges (`<= 120m` healthy, `121–360m` degraded, `> 360m` stale warning), 15-minute TTL `feed-snapshot` caching with browser fallback during provider outages, and fail-closed HTTPS redirect validation (`live_source` / `live_affiliate` vs `indicative`).
- **Accounts, Preferences, Bookmarks & Smart Alerts:** Supabase Auth (`/auth`), RLS-isolated `user_preferences` and `user_bookmarks` (`/saved`) with local guest fallback, `/watch` alert creation protected by Cloudflare Turnstile and rate limiting, 24-hour deduplicated email/Telegram dispatch (`alert-processor`), HMAC-signed one-click unsubscribe (`/alert-action`), and transactional account deletion (`manage-user-data`).
- **Observability & Data Lifecycle:** PII-scrubbed, allow-listed `product_events` (`track-event`), `/metrics` dashboard, and bounded `retention-cleanup`.

### Planned (Post-Wedge Expansion)

- **Intelligence Expansion:** Multi-origin Vietnam coverage (SGN, DAD, HPH), broader Asia-Pacific and long-haul route coverage, full virtual interlining optimization, flexible destination/date matrix search, live promotion/bank-offer matching (`matchPromotions`), and benchmarked ML/statistical price forecasting.
- **Travel Opportunity Platform:** Hotel intelligence, destination daily cost modeling, full Trip Budget Optimizer (flight + hotel + visa + local transport + insurance + buffer), Travel Calendar, and AI Trip Planner.
- **Global Scale & Monetization:** Multi-region/multi-currency feeds, approved affiliate integrations with strict non-bias guarantees, Premium subscription tier, and B2B data products.

---

## Data and interfaces

### Core Data Model (`supabase/migrations/`, 38 migrations / 17 tables)

- **Market & Inventory:** `tracked_routes` (enabled origin/destination pairs), `flights` (indicative candidate ingest), `deals` (normalized published opportunities), `price_history` (append-only observations), `feed_snapshots` (singleton 15-minute TTL public feed cache).
- **Users, Alerts & Telemetry:** `user_alerts` / `price_alerts`, `notification_log` (24-hour deduplication and bounded retry state), `user_preferences`, `user_bookmarks`, `product_events` (PII-scrubbed allow-listed analytics), `request_rate_limits`.

### External & Internal Interfaces

- **Ingestion Workers:** `scripts/fast-flights-worker.py` (candidate discovery via `fast-flights`, marked `indicative`), plus adapter contracts and replay fixtures for Amadeus and SerpApi. Scheduled hourly via `.github/workflows/fast-flights-pipeline.yml`.
- **Public & Authenticated Edge Functions:** `feed-snapshot`, `observed-fares`, `flight-search`, `deal-redirect`, `setup-alert`, `manage-alert`, `manage-user-data`, `track-event`.
- **Internal Service Edge Functions (`x-internal-secret`):** `flight-ingest`, `analyze-price`, `ai-explainer`, `alert-processor`, `refresh-observed-fares`, `retention-cleanup`.
- **External Services:** Resend (email alerts), Telegram Bot API (Telegram alerts), Cloudflare Turnstile (`siteverify`).

### Data & Security Invariants

- Deterministic code owns all prices, schedules, currencies, freshness, scores, and risk calculations; AI only explains supplied evidence.
- User-owned tables enforce strict owner-only Row Level Security (RLS); `VITE_*` client bundles contain zero service secrets.
- Historical observations are append-only; live booking redirects must pass an approved HTTPS domain allowlist.

---

## Stack

Retain the existing repository stack:

- **Frontend:** React 18 (`18.3.1`), TypeScript (`5.9.3`), Vite (`6.4.3`), React Router (`7.18.1`), Tailwind CSS (`4.1.12`), Radix UI, Lucide React, Recharts (`2.15.2`), Motion (`12.23.24`), React Hook Form (`7.55.0`).
- **Backend & Database:** Supabase (PostgreSQL 16/17, Row Level Security, Auth, `pg_cron`) and Supabase Edge Functions (Deno TypeScript).
- **Ingestion & Ops Automation:** Python (`scripts/fast-flights-worker.py` with `fast-flights`), Node.js operational/audit scripts (`scripts/*.mjs`), GitHub Actions (`.github/workflows/fast-flights-pipeline.yml`).
- **Messaging & Abuse Protection:** Resend, Telegram Bot API, Cloudflare Turnstile, HMAC-signed alert tokens.
- **Verification & Tooling:** Vitest (`3.2.6`), Node test runner (`scripts/*.node-test.mjs`), Deno test (`supabase/functions/_shared`), Playwright (`1.62.1`), ESLint (`9.32.0`), TypeScript (`tsc --noEmit`).

---

## Milestones

### Milestone 0 — Product Foundation & Architecture Contract (`done`)
- **Scope:** Finalize product vision, philosophy, non-OTA boundaries, technical architecture, database schema, API contracts, and operational SLOs.
- **Exit Criteria:**
  - Core vision and architecture specifications authored in `docs/` and `.flycheap/`.
  - Database schema contract (38 migrations, 17 tables) and 14 Edge Function boundaries defined with RLS and secret isolation.

### Milestone 1 — Data Validation Prototype (`done`)
- **Scope:** Automated collection, normalization, append-only `price_history`, statistical baselines, and initial HAN wedge routes.
- **Exit Criteria:**
  - Positive finite currency and time-consistency validation enforced (`GATE-DATA-01`).
  - Observation validity >= 98% and fetch success >= 90% in pipeline design, with historical observations persisted (`observed_fares_count: 623` in `.flycheap/STATUS.json`; `tracked_routes_seeded: 88` in staging per `.flycheap/STATE.json`).

### Milestone 2 — Personal MVP (`done`)
- **Scope:** Cached Deal Feed, Deal Detection, 7/30/90/180-day price history, grounded AI explanation, rule-based Buy Decision, basic Hidden Cost breakdown, and Telegram/Email alerts.
- **Exit Criteria:**
  - Feed serves from `feed-snapshot` TTL cache without live scraping on page load.
  - AI output schema-validated with deterministic fallback (`GATE-DATA-03`) and 24-hour alert deduplication enforced (`GATE-ALERTS-01`).
  - Core unit, contract, and Deno function suites recorded passing in `.flycheap/STATUS.json` (185 tests passed, 0 failed).

### Milestone 3 — Public Beta & Core V1 Technical Completion (`done`)
- **Scope:** Full public responsive web app (`/`, `/deals`, `/deal/:id`, `/explore`, `/search`, `/watch`, `/saved`, `/auth`, `/privacy`, `/metrics`), Turnstile-protected alerts, HMAC unsubscribe, RLS-isolated preferences/bookmarks, transactional account deletion, and freshness lifecycle.
- **Exit Criteria:**
  - All 11 Core V1 feature areas in `.flycheap/FEATURE_CONTRACT.json` marked `PASSING`.
  - 10 of 11 release gates in `.flycheap/RELEASE_GATES.json` marked `PASSING` (`GATE-SEC-01/02`, `GATE-DATA-01/02/03`, `GATE-RISK-01`, `GATE-INTEL-01`, `GATE-ALERTS-01`, `GATE-MIGR-01`, `GATE-BUILD-01`); staging and production environments deployed and verified in `.flycheap/STATE.json`.

### Milestone 4 — Production Empirical Validation & Launch Cohort Truth Gate (`next`)
- **Scope:** Complete the longitudinal 72-hour production soak, pass `audit:production-truth` on the <= 5-route HAN/SGN launch cohort with approved `live_source` / `live_affiliate` inventory, and validate repeat engagement with 20–100 beta users.
- **Exit Criteria:**
  - `npm run audit:production-truth` exits 0 with >= 1 qualified live deal in the launch cohort.
  - Active-feed stale rate = 0%; observed feed age p95 <= 2 hours; provider request success >= 90% per 24h; booking-link validity >= 99%; alert delivery success >= 95% per 24h with 0% duplicate rate.
  - `GATE-E2E-01` promoted from `IN_PROGRESS` to `PASSING` in `.flycheap/RELEASE_GATES.json`.

### Milestone 5 — Product V1+ Decision Depth & Route Optimization (`open`)
- **Scope:** Live promotion/bank-offer feed integration (`matchPromotions`), multi-leg and self-transfer route optimization with full terminal/visa/buffer validation, and user-validated true-cost comparison.
- **Exit Criteria:**
  - Promotion matching active on >= 1 approved normalized promotion feed.
  - Multi-leg/self-transfer recommendations enforce >= 120-minute buffers and explicit risk disclosures, demonstrating measurable booking-click lift or decision-time reduction in `product_events`.

### Milestone 6 — Intelligence Expansion (`open`)
- **Scope:** Multi-origin Vietnam expansion (HAN, SGN, DAD, HPH), broader Asia-Pacific and long-haul coverage, full virtual interlining, flexible destination/date matrix search, and benchmarked price forecasting beyond the 14-observation rule baseline.
- **Exit Criteria:**
  - >= 4 Vietnam origin hubs and international corridors operating at >= 90% provider request success.
  - Price forecast model outperforms the rule-based baseline in documented backtesting and outputs direction, probability, confidence, horizon, and limitations.

### Milestone 7 — Travel Opportunity Platform (`open`)
- **Scope:** Expand from flights to Hotel Intelligence, Destination Cost Index, Total Trip Budget Optimizer (flight + hotel + visa + transport + insurance + buffer), Travel Calendar, and AI Trip Planner.
- **Exit Criteria:**
  - End-to-end trip budget estimates available for top destinations with >= 95% cost-component coverage.
  - Users can generate and save complete budget-constrained trip plans answering where, when, and how to travel.

### Milestone 8 — Global Scale & Sustainable Monetization (`open`)
- **Scope:** Global multi-region and multi-currency coverage, approved airline/OTA/hotel/insurance affiliate integrations, Premium subscription tier, and B2B travel intelligence data products.
- **Exit Criteria:**
  - Multi-region feeds meet Core Web Vitals targets (p75 LCP <= 2.5s, INP <= 200ms, CLS <= 0.1).
  - Affiliate and subscription revenue live with 0% Deal Score bias toward commission rates and free tier retaining core opportunity discovery.

---

## Risks

- **Provider Reliability & Commercial Terms:** Upstream flight sources (`fast-flights`, Amadeus, SerpApi) may rate-limit, change response schemas, or restrict commercial use. *Mitigation:* multi-adapter abstraction, `feed-snapshot` cache fallback, fail-closed normalization tests, and `audit:production-truth`.
- **Price Parity & Stale Inventory:** Displayed prices may expire or diverge at booking time, damaging user trust. *Mitigation:* strict `valid_until` filtering, freshness badges (`<=2h`, `2–6h`, `>6h`), `indicative` labeling, and price-parity sampling SLOs.
- **Low-Sample Outliers:** Sparse observations (`n < 3`) or error fares can create false-positive alerts. *Mitigation:* separate Deal Score vs Confidence Score and outlier quarantine (`GATE-INTEL-01`).
- **AI Hallucination:** LLM explanations could fabricate prices, schedules, or guarantees. *Mitigation:* deterministic truth dominance, schema-enforced `ai-explainer`, Fact vs Inference labeling, and rule-based fallback (`GATE-DATA-03`).
- **Self-Transfer & Hidden-City Liability:** Separate tickets or risky connections can strand travelers. *Mitigation:* >= 120-minute buffer checks, explicit risk warnings, and no default hidden-city recommendations.
- **Security, Privacy & Abuse:** Alert spam, secret leakage, or cross-user data access. *Mitigation:* Turnstile + atomic rate limits, HMAC-signed unsubscribe, strict RLS, transactional account deletion, and zero `VITE_*` secrets.
- **Monetization Bias:** Affiliate commissions could skew deal rankings. *Mitigation:* hard product invariant prohibiting commission-weighted Deal Scores.

---

## Assumptions

- **Verification Baseline:** Milestone `done` statuses reflect repository source code, migrations, contracts (`.flycheap/FEATURE_CONTRACT.json`, `.flycheap/RELEASE_GATES.json`, `.flycheap/STATE.json`, `.flycheap/STATUS.json`), and documentation. No tests or build commands were executed in this session (test policy is `none`, and `run_command` PTY creation is not permitted in this environment).
- **Milestone Status Mapping:** Milestones 0–3 are marked `done` because the corresponding code, 38 migrations, 14 Edge Functions, UI routes, and 185 recorded tests are present and verified in `.flycheap/STATUS.json` and `.flycheap/STATE.json`. Milestone 4 is marked `next` because production soak, `audit:production-truth`, and `GATE-E2E-01` finalization are the active immediate gate before broader expansion. Milestones 5–8 are marked `open`.
- **Non-OTA Boundary:** FlyCheap AI will remain an intelligence and discovery engine (never an OTA, ticket issuer, or payment processor) through global scale.
- **Launch Geography:** Initial live rollout targets Vietnamese flexible travelers (HAN/SGN hubs, VND/USD) before expanding to ASEAN/Asia-Pacific and global origins.
- **Runtime Credentials:** Production operation of `ai-explainer`, live flight providers, Resend, Telegram, and Turnstile assumes valid server-side secrets are provisioned in Supabase and GitHub Actions per `docs/PRODUCTION_DEPLOYMENT_RUNBOOK.md`.
