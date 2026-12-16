# FlyCheap AI (Farely) — Legal, Licensing, Data-Terms & Privacy Review

**Work ID:** `LEGAL-20261216T071509-170f82`  
**Scope:** Legal, regulatory, data-source terms, licensing, and privacy review of the FlyCheap AI / Farely product and repository (`docs/FLYCHEAP_AI_GOAL.md`, `docs/PRODUCT_OVERVIEW.md`, `docs/PRODUCT_PHILOSOPHY.md`, `docs/PRODUCT_ROADMAP.md`, `docs/factory/PRODUCT_PLAN.md`, and codebase).  
**Disclaimer:** This document is an engineering and product compliance review grounded in repository evidence and well-known statutory principles; it is not formal legal advice from qualified counsel in any jurisdiction `(to confirm)`.

---

## 1. Jurisdictions and users

### 1.1 Current launch wedge (V1)
- **Primary users:** Vietnamese independent, flexible, cost-conscious travelers departing from Hanoi (`HAN`) and Ho Chi Minh City (`SGN`) (with domestic trunk routes and Asia-Pacific hubs such as `BKK`, `SIN`, `ICN`, `TPE`, `KUL`, `NRT`). The UI (`index.html` with `lang="vi"`, `PrivacyPage.tsx`, `TermsPage.tsx`, `AuthPage.tsx`) is in Vietnamese and displays prices in `VND`/`USD`.
- **Operating jurisdiction:** The repository does not identify a registered corporate entity, business registration number, or physical address; the support contact in `PrivacyPage.tsx` and `TermsPage.tsx` is `support@farely.manhtx.com`, indicating an individual or early-stage Vietnam-focused operator `(to confirm)`.
- **Primary applicable jurisdiction (V1):** **Socialist Republic of Vietnam** (based on target market, Vietnamese-language UI, and `HAN`/`SGN` launch cohort).

### 1.2 Planned expansion jurisdictions (Post-V1 / Roadmap Phases 5–8)
- **ASEAN & Asia-Pacific:** Regional expansion (`Product Roadmap` Phase 5) may reach users in Singapore (PDPA), Thailand (PDPA), Japan (APPI), South Korea (PIPA), and Malaysia (PDPA).
- **Global scale (Phase 7–8):** Public web accessibility without geo-fencing means residents of the **European Economic Area / UK** (GDPR / UK GDPR), **United States** (FTC Act, CAN-SPAM, state privacy laws such as CCPA/CPRA if thresholds are met), and other jurisdictions can already access the site or sign up for alerts `(to confirm)`.

### 1.3 User categories & age boundary
- **Guest visitors:** Browse cached deals (`/`, `/deals`, `/explore`, `/search`, `/route/:routePair`, `/tet-2027`), store preferences/bookmarks in browser `localStorage`, and trigger indicative searches or click-outs.
- **Alert subscribers (unauthenticated or authenticated):** Submit an email address (or Telegram ID in `user_alerts` schema) to receive price alerts.
- **Registered account holders:** Authenticate via Supabase Auth (`/auth`), sync `user_preferences` and `user_bookmarks` across devices, and manage/export/delete data.
- **Minors:** No age-gate or minimum-age representation exists in `AuthPage.tsx`, `AlertsPage.tsx`, `WatchPage.tsx`, or `TermsPage.tsx`.

---

## 2. Laws that apply

### 2.1 Consumer protection & price transparency
- **Vietnam Law on Protection of Consumers' Rights 2023 (Law No. 19/2023/QH15, effective July 2024):** Prohibits misleading or incomplete information about goods/services, pricing, and transaction terms; requires clear disclosure of total costs, conditions, and third-party seller identity.
- **EU / UK / US (FTC Act § 5) unfair or deceptive practices (at global scale):** Prohibits "drip pricing" (hiding mandatory taxes/fees until checkout) and false urgency or fabricated savings claims.
- **Application to Farely:**
  - Farely is explicitly a **non-OTA** discovery and intelligence engine (no ticket issuance, payment processing, or refund handling). It must never imply a fare is guaranteed or bookable on Farely itself.
  - Headline fares must clearly distinguish `indicative` vs `live_source` vs `live_affiliate`, display observation timestamps / freshness (`<= 120m`, `121–360m`, `> 360m`), and separate known taxes/fees from user-estimated or unknown fees (`baggage`, `seat`, `payment`, `transit`).
  - Risky routing (`self-transfer`, `separate tickets`, `overnight transit`, `hidden city ticketing`) carries high consumer-harm risk if travelers miss connections or violate airline Conditions of Carriage; explicit pre-selection warnings and airline-policy disclosures are required.

### 2.2 Privacy and data protection
- **Vietnam Personal Data Protection Decree (Decree No. 13/2023/ND-CP) & Law on Personal Data Protection (effective 2026, to confirm implementing decrees):**
  - Requires explicit, informed, unbundled consent before processing personal data (Article 11 of Decree 13/2023/ND-CP) — silence or pre-checked boxes are invalid.
  - Requires a clear Privacy Notice covering purpose, data types, retention period, third-party processors/cross-border transfers, and data-subject rights (access, correction, deletion, withdrawal of consent).
  - **Cross-border transfer impact assessment (TIA):** Using US/EU-hosted infrastructure (Supabase, GitHub Actions, Vercel/CDN, Resend, Cloudflare Turnstile, Telegram) for Vietnamese residents triggers Vietnam cross-border data transfer filing/impact-assessment obligations under Decree 13/2023/ND-CP `(to confirm)`.
- **GDPR / UK GDPR (if accessible to EEA/UK residents):** Requires lawful basis (consent for marketing/alerts; contract/legitimate interest for core account/security), transparent privacy notice, data minimization, right of access/export/erasure, and Standard Contractual Clauses (SCCs) with sub-processors.
- **ePrivacy / Cookie & local storage rules:** `src/` uses `localStorage` and `sessionStorage` for preferences, bookmarks, watch drafts, and sampled Web Vitals, plus Cloudflare Turnstile (`challenges.cloudflare.com/turnstile/v0/api.js`) on alert forms. Strictly necessary storage (security/anti-bot, user-requested preferences) is typically exempt from cookie consent banners, whereas non-essential analytics (`product_events` / Web Vitals) may require notice/opt-out in EEA/UK `(to confirm)`.

### 2.3 Advertising, affiliate disclosure & anti-spam
- **Vietnam Law on Advertising (2012, as amended) & FTC Endorsement Guides (16 CFR Part 255) / EU UCPD:** Commercial/affiliate links must be clearly and conspicuously disclosed to consumers *before* they click, in plain language they understand, and must not bias editorial/algorithmic rankings without disclosure.
  - *Repository status:* `DealDetailPage.tsx` displays `"Liên kết đối tác: Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé, không làm tăng giá vé của bạn."` for `isPartnerAffiliateDeal` and `deal-redirect` sets `X-Affiliate-Disclosure`. However, `DealCard` / feed surfaces and `TermsPage.tsx` should also ensure affiliate relationships are disclosed before any outbound affiliate click.
- **Anti-Spam (Vietnam Decree 91/2020/ND-CP on spam messages/emails; US CAN-SPAM; GDPR/ePrivacy):**
  - Price-alert emails (via Resend) and Telegram alerts require verifiable opt-in consent, accurate sender identification, and a working one-click unsubscribe mechanism.
  - *Repository status:* `setup-alert` implements pending confirmation tokens (double opt-in) and `manage-alert` / `/alert-action` provides HMAC-signed one-click unsubscribe.

### 2.4 E-commerce & intermediary platform rules
- **Vietnam Decree 52/2013/ND-CP (as amended by Decree 85/2021/ND-CP) on E-Commerce:**
  - Websites providing information/comparison/affiliate redirection without direct online ordering or payment generally sit outside full e-commerce trading-floor licensing, *unless* they facilitate direct transactions or collect seller commissions as an intermediary marketplace `(to confirm)`.
  - **Planned Phase 7–8 (Premium Subscriptions & B2B Data):** Selling paid subscriptions directly in Vietnam will trigger e-commerce notification/registration obligations with the Ministry of Industry and Trade (MOIT), tax/e-invoicing rules, and payment-gateway compliance `(to confirm)`.

### 2.5 Accessibility
- **ADA Title III (US), European Accessibility Act (EU 2019/882, effective June 2025 for e-commerce/travel services), and Vietnam Law on Persons with Disabilities:** Public web services are expected to meet **WCAG 2.1 Level AA** (semantic HTML, keyboard navigation, color contrast, `aria-label`s, form error associations, screen-reader status announcements).
- *Repository status:* `index.html` sets `lang="vi"`, and pages such as `AuthPage.tsx` use `<main>` and `role="status"`, but no automated WCAG 2.1 AA audit (`axe-core` / Playwright accessibility check) is currently enforced in `package.json` scripts `(to confirm)`.

---

## 3. Data sources and their terms of use

| Source / Integration | Current Status in Repo | Collection & Caching | Terms-of-Use & Legal Risk | Attribution & Labelling |
|---|---|---|---|---|
| **Google Flights via `fast-flights` (`3.1.0`)** | Active in `scripts/fast-flights-worker.py` & `.github/workflows/fast-flights-pipeline.yml` (hourly cron, up to 80 queries/run) | Automated HTML/protobuf fetch & parse; stored in `flights` (7d) & `price_history` | **High risk:** Google Terms of Service prohibit automated scraping/access without written permission. `fast-flights` is an unofficial scraper; Google may rate-limit, block IPs, or assert ToS breach. | Marked `indicative` in DB; must never be labeled `live_affiliate` or bookable. |
| **Travelpayouts / Aviasales Data API (v3)** | Optional in `scripts/fast-flights-worker.py` (`TRAVELPAYOUTS_TOKEN`, gated on owner ToS confirmation) | Cached/historical fares (`travelpayouts_aviasales`) | **Medium risk:** Permitted only with active Travelpayouts account & marker; Data API returns cached data, not live bookable inventory. | Must be labeled `indicative` (cached) and include partner disclosure if affiliate marker is attached. |
| **Travelpayouts / Aviasales Search API** | Referenced in `supabase/functions/flight-search` (Week Matrix) & `LIVE_PROVIDER_AFFILIATE_CONTRACT.md` | User-initiated only (POST-only, rate-limited) | **Strict ToS rule:** Travelpayouts Search API rules explicitly **prohibit** automated background collection and booking-link preloading; requires established audience approval `(to confirm)`. | Must remain strictly user-initiated; never run in background cron. |
| **Skyscanner Flights Live Prices API** | Planned (no key/adapter in runtime) | Not active | Requires formal Skyscanner Partnerships approval, server-side API key, and compliance with Skyscanner caching/display/refresh rules `(to confirm)`. | Must display Skyscanner/provider attribution and refresh-price validity per partner contract. |
| **Amadeus Flight Offers Search** | Prototype helper only (not wired to Edge Functions) | Not active | Requires Amadeus developer/production agreement, rate limits, and price-confirmation before booking handoff `(to confirm)`. | Not approved for production click-out until price-confirmation & deeplink flow exist. |
| **Resend, Telegram Bot API, Cloudflare Turnstile** | Active contracts in Edge Functions & `TurnstileWidget.tsx` | Transactional alerts & bot verification | Subject to each vendor's Acceptable Use Policy and anti-spam rules; free tiers have volume limits. | Turnstile badge/notice and email sender identity must be accurate. |

**Key caching & attribution rules:**
- **No live scraping on page load:** Public feed reads from `feed_snapshots` (15-minute TTL) and `observed_fare_snapshots`, separating user traffic from upstream ingestion.
- **No fabricated links:** `deal-redirect/index.ts` fails closed against `APPROVED_BOOKING_HOSTS` and `valid_until` / 48-hour observation windows; a Google Flights URL or route search URL must never be promoted to `live_affiliate`.

---

## 4. Licences of dependencies and content

### 4.1 Project licence & notices
- **`package.json`:** Marked `"private": true` with no `"license"` field, and no `LICENSE` file exists in the repository root. If the codebase remains proprietary/private, this is fine; if open-sourced later, a `LICENSE` file must be added.
- **`ATTRIBUTIONS.md`:** Credits `shadcn/ui` (MIT) and `Unsplash` (Unsplash License). A codebase search shows no active Unsplash image URLs in `src/` currently, so the Unsplash notice is precautionary/legacy.

### 4.2 Direct npm dependencies (67 packages in `package.json`)
Inspected directly from `node_modules/*/package.json`:
- **MIT (61 packages):** Including `react`, `react-dom`, `react-router`, `@supabase/supabase-js`, `@radix-ui/*`, `recharts`, `motion`, `react-hook-form`, `tailwindcss`, `vite`, `vitest`, `eslint`, `date-fns`, `clsx`, `tailwind-merge`, `sonner`, `vaul`, `cmdk`, etc.
- **Apache-2.0 (4 packages):** `@playwright/test`, `class-variance-authority`, `typescript`, `web-vitals`. Requires preserving copyright/license notices and `NOTICE` files (if any) in source/distributions.
- **ISC (2 packages):** `canvas-confetti`, `lucide-react`. Permissive (MIT-equivalent); requires preserving copyright/license notice.
- **Copyleft check:** Zero GPL/AGPL/SSPL direct dependencies found in `package.json`. Transitive `node_modules` and `deno.lock` licences were not exhaustively scanned `(to confirm)`.

### 4.3 Backend & ingestion dependencies
- **Deno Edge Functions (`supabase/functions/`):** Import `@supabase/supabase-js@2` via `esm.sh` (MIT) and Web Crypto / Deno standard APIs (MIT) `(to confirm transitive esm.sh bundle notices)`.
- **Python worker (`.github/workflows/fast-flights-pipeline.yml`):** Installs `fast-flights==3.1.0` (well-known MIT; exact wheel metadata `(to confirm)`) and `typing_extensions>=4.12.0` (PSF-2.0, permissive).
- **Airline/Airport names & IATA codes:** Factual identifiers (IATA codes, airline names in `AIRLINE_NAME_TO_IATA`) are non-copyrightable facts, though airline trademarks/logos (if added later) require nominative fair-use care and must not imply endorsement.

---

## 5. Personal data held and how it is protected

| Data Category | Storage / Surface | Protection & Access Controls | Retention & Deletion |
|---|---|---|---|
| **Auth credentials & User ID** | Supabase Auth (`auth.users`) | Managed by Supabase Auth; client bundle (`VITE_*`) holds zero service secrets; server-only `SUPABASE_SERVICE_ROLE_KEY` | Retained for account lifetime; deleted via `manage-user-data` (`SECURITY DEFINER` function + Auth Admin delete) |
| **Email address & Telegram ID** | `user_alerts` / `price_alerts` | Service-role / owner RLS isolation; double opt-in confirmation token (SHA-256 hashed in DB); HMAC-SHA256 one-click unsubscribe | Pending/unsubscribed alerts purged after **30 days** by `run_retention_cleanup` |
| **Preferences & Bookmarks** | `user_preferences`, `user_bookmarks`, browser `localStorage` | Strict owner-only RLS in PostgreSQL; local guest data stays on device | Until user resets, unbookmarks, or deletes account |
| **IP address (for abuse/rate limits)** | `request_rate_limits` (via `setup-alert`, `track-event`, `flight-search`) | **Never stored in plaintext:** hashed with `SHA-256` + server-side `RATE_LIMIT_SALT` (`hashRateLimitKey`) | Purged after **2 days** by `run_retention_cleanup` |
| **Product & Web Vitals events** | `product_events` (via `track-event`) | Strict metadata key allowlist (`product-event.ts`), 120-char/1,500-byte caps, `user_id: null` on anonymous ingest | Purged after **90 days** by `run_retention_cleanup` |
| **Notification delivery logs** | `notification_deliveries` | Owner/backend access; deduplication & retry state | Purged after **180 days** by `run_retention_cleanup` |
| **Account deletion audit state** | `account_deletion_requests` | `service_role` only (revoked from `public`/`anon`/`authenticated`); stores UUID & bounded counts only (no email/token) | Completed requests purged after **180 days**; failed states kept for reconciliation |
| **Prohibited data** | None collected | Explicit policy & schema exclusion: no passport numbers, national IDs (CCCD), payment cards, or airline passwords | N/A (not collected) |

**Gap noted in repository:** `DATA_INVENTORY_AND_RETENTION.md` states that `run_retention_cleanup` and `manage-user-data` deletion have repository implementations, but **production execution / staging deletion tests and a formal vendor register / PII log redaction audit remain pending** `(to confirm)`.

---

## 6. Rules every feature must keep

Reviewers can check every rule below against code, PRs, UI, or database migrations:

1. **No direct booking, payment, or prohibited PII:** No feature, form, or database migration may collect passport/CCCD numbers, payment card details, airline booking credentials, or process ticket payments.
2. **Fail-closed link & affiliate gating:** Every outbound click-out (`deal-redirect` and UI booking buttons) must validate `valid_until > now()`, an approved HTTPS host in `APPROVED_BOOKING_HOSTS`, and `link_kind` (`live_affiliate` or `live_source`); `indicative`, `historical`, and `stale` rows must never be presented as bookable.
3. **Conspicuous pre-click affiliate disclosure:** Every UI surface rendering a `live_affiliate` or partner-marked link must display a clear Vietnamese disclosure (e.g., `"Liên kết đối tác..."`) adjacent to the action *before* the user clicks.
4. **No commission bias in ranking:** `Deal Score`, feed sorting, and `Buy Decision` algorithms must never weight or boost offers by affiliate commission rate or partner payout.
5. **Source-truth & freshness transparency:** Every displayed fare must show its data source, observation timestamp / freshness state (`<= 120m`, `121–360m`, `> 360m`), and `indicative` vs `live` status; AI explanations (`ai-explainer`) must only summarize verified database facts and fall back deterministically when data is insufficient.
6. **Explicit total-cost & risky-itinerary warnings:** Cost breakdowns must separate verified fare/taxes from user-entered or unknown fees (never treating unknown baggage/visa/transit fees as `0`); `self-transfer`, `separate tickets`, `overnight transit` (`>= 120m` buffer check), and `hidden city` suggestions must require an explicit risk warning before user selection.
7. **Respect provider ToS on automated vs user-initiated calls:** Background cron workers must never call APIs whose terms forbid automated polling (such as Travelpayouts Search API); user-initiated search endpoints (`flight-search`) must remain POST-only and rate-limited.
8. **Unbundled informed consent at collection points:** Sign-up (`AuthPage.tsx`) and alert subscription (`AlertsPage.tsx`, `WatchPage.tsx`) must present an unchecked, explicit consent notice linking to `/privacy` and `/terms` before submitting personal data (email/Telegram ID).
9. **Double opt-in & one-click unsubscribe on alerts:** Every unauthenticated email/Telegram alert must require confirmation before active delivery and include a working HMAC-signed one-click unsubscribe link in every notification.
10. **Strict RLS, hashed rate-limit keys, and zero client secrets:** Every user-owned table must enforce owner-only RLS; `VITE_*` env vars must contain zero service/secret keys; IP addresses and emails used for rate-limiting must be SHA-256 salted hashes (`RATE_LIMIT_SALT`), never plaintext.
11. **Enforced data retention & atomic account deletion:** `run_retention_cleanup` must run on schedule (`flights` 7d, `request_rate_limits` 2d, `product_events`/`scan_runs` 90d, `pending`/`unsubscribed` alerts 30d, `notification_deliveries`/completed deletion logs 180d), and `manage-user-data` must atomically purge all user-owned rows before deleting the Auth identity.
12. **Accessible UI baseline (WCAG 2.1 AA):** All interactive forms, navigation, and status/error messages must use semantic HTML, keyboard focusability, `aria-label` / `role="status"` attributes, and `lang="vi"` (or active locale).

---

## 7. Open legal risks and the free way to close each

| # | Open Legal Risk | Severity | Free Way to Close |
|---|---|---|---|
| **R1** | **Unlicensed scraping (`fast-flights` / Google Flights):** Automated hourly scraping of Google Flights conflicts with Google ToS and risks IP blocks or cease-and-desist claims. | **High** | Keep `fast-flights` strictly labeled `indicative` during internal/beta validation, cap query volume (`FAST_FLIGHTS_MAX_QUERIES`), and replace it as primary feed source with an approved free-tier/partner API (e.g., Skyscanner Partner API upon free partnership approval, or Travelpayouts Data API where ToS permits) before public commercial scale. |
| **R2** | **Missing explicit consent & age boundary at sign-up / alert creation:** `AuthPage.tsx`, `AlertsPage.tsx`, and `WatchPage.tsx` lack an explicit consent checkbox/link to `/privacy` and `/terms`, and no minimum-age (e.g., 16+/18+) rule is stated (violates Vietnam Decree 13/2023/ND-CP Art. 11). | **High** | Add an unchecked consent checkbox (or explicit action-consent notice for alerts) linking to `/privacy` and `/terms` in `AuthPage.tsx`, `AlertsPage.tsx`, and `WatchPage.tsx`, and add a minimum-age clause (e.g., 16+ / legal capacity) in `TermsPage.tsx`. Cost: $0. |
| **R3** | **Incomplete Privacy & Terms disclosures:** `PrivacyPage.tsx` and `TermsPage.tsx` do not list third-party sub-processors (Supabase, Cloudflare Turnstile, Resend, Telegram, GitHub/hosting), cross-border data transfers, exact retention windows, or AI-explanation limitations, nor the operator's legal name/domicile. | **High** | Update `PrivacyPage.tsx` and `TermsPage.tsx` to list all sub-processors, cross-border storage/transfer notice, exact retention periods matching `run_retention_cleanup`, an "AI-assisted informational summary, not travel/financial advice" disclaimer, and operator contact/entity details. Cost: $0. |
| **R4** | **Vietnam Decree 13/2023/ND-CP Cross-Border Transfer & Data Processing Impact Assessment:** Processing Vietnamese users' emails/accounts on foreign cloud vendors without a documented TIA/DPIA. | **Medium** | Draft and maintain a free internal Markdown DPIA & Cross-Border Transfer Impact Assessment document in `docs/` using the Ministry of Public Security (MPS) template fields (to be filed when operating commercially in Vietnam) `(to confirm)`. Cost: $0. |
| **R5** | **Affiliate disclosure missing on feed cards / search results:** `DealDetailPage.tsx` discloses `"Liên kết đối tác"`, but feed cards or `TermsPage.tsx` may not clearly disclose affiliate relationships before users click or browse. | **Medium** | Add a concise affiliate disclosure note in the site footer (`Root.tsx`) and on any card/button that links out to a `live_affiliate` URL, plus a clear affiliate-commission section in `TermsPage.tsx`. Cost: $0. |
| **R6** | **Unverified production retention & deletion execution:** `retention-cleanup` and `manage-user-data` exist in code, but production runtime execution and staging A/B account deletion tests are marked pending in `DATA_INVENTORY_AND_RETENTION.md`. | **Medium** | Run `retention-cleanup` (`dry_run: true` then `false`) via the existing GitHub Actions workflow, execute the staging test-account export/delete test, and verify logs contain only hashed user IDs. Cost: $0. |
| **R7** | **Missing open-source license notice / attribution hygiene:** `package.json` includes 4 Apache-2.0 and 2 ISC direct dependencies, and `ATTRIBUTIONS.md` references `Unsplash` (unused in `src/`). | **Low** | Generate a static `THIRD_PARTY_NOTICES.md` from `node_modules` / `deno.lock` / Python packages via a free Node/Python script during release prep, and remove the unused Unsplash line from `ATTRIBUTIONS.md` if no Unsplash assets are shipped. Cost: $0. |
| **R8** | **No automated WCAG 2.1 AA accessibility check:** Accessibility regressions could create legal exposure as the service scales to EU/US users. | **Low** | Add a free `@axe-core/playwright` (or open-source `axe-core` check) in a new Playwright test file to verify contrast, labels, and landmarks on core routes. Cost: $0. |

---

## ASSUMPTIONS:
1. **Operator identity & primary jurisdiction:** Because no corporate entity name, registration number, or address is present in the repository (`PrivacyPage.tsx` lists `support@farely.manhtx.com`), this review assumes an individual or Vietnam-based startup operator targeting Vietnamese travelers (`HAN`/`SGN`) first, making Vietnamese law (Decree 13/2023/ND-CP, Consumer Protection Law 2023, Decree 52/2013/ND-CP, Decree 91/2020/ND-CP) the primary baseline, with GDPR/UK GDPR/FTC/EAA noted for global web access and Roadmap Phases 5–8.
2. **Non-OTA & free-tier scope:** Assumes Farely remains strictly a non-OTA intelligence/redirect platform with no direct ticket sales, payment processing, or paid user subscriptions during V1, and that all risk closures must be zero-cost.
3. **Production runtime state:** Because no live database, Supabase project, or test runner was executed during this documentation-only Work, runtime controls (RLS enforcement, `retention-cleanup` cron execution, Turnstile/Resend/Telegram credentials, and `manage-user-data` end-to-end deletion) are assessed from repository source code and marked `(to confirm)` where live verification is pending.
4. **Upstream API approvals:** Assumes no Skyscanner Partnership key or Travelpayouts Search API audience approval has been granted yet (consistent with `LIVE_PROVIDER_AFFILIATE_CONTRACT.md`), and that `fast-flights==3.1.0` and `typing_extensions` retain their standard permissive open-source licenses (MIT / PSF-2.0) `(to confirm)`.
