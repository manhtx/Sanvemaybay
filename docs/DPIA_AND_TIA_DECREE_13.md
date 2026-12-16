# FlyCheap AI (Farely) — Data Processing & Cross-Border Transfer Impact Assessment (Vietnam Decree 13/2023/ND-CP)

**Document Status:** Internal compliance baseline (pre-commercial filing draft; runtime/filing items marked `(to confirm)`)  
**Applicable Regulation:** Decree No. 13/2023/ND-CP of the Government of the Socialist Republic of Vietnam on Personal Data Protection (effective 1 July 2023), specifically:
- **Article 11:** Explicit, informed, unbundled consent
- **Articles 9–16:** Data subject rights (access, rectification, erasure, restriction, objection, withdrawal of consent)
- **Article 24:** Dossier of Impact Assessment for Processing of Personal Data (DPIA)
- **Article 25:** Dossier of Impact Assessment for Cross-Border Transfer of Personal Data (TIA)

**Closes:** `docs/factory/LEGAL_REVIEW.md` Open Risk **R4**

---

## 1. Data Controller & Contact Information

| Field | Value in Repository | Notes |
|---|---|---|
| **Service / Product Name** | FlyCheap AI (Farely) | Non-OTA travel opportunity intelligence & price-alert web application |
| **Primary Target Market** | Socialist Republic of Vietnam (`HAN` / `SGN` launch wedge, `lang="vi"`) | Publicly accessible web service |
| **Privacy Contact** | `support@farely.manhtx.com` | Listed in `src/app/pages/PrivacyPage.tsx` |
| **Legal Entity / Registration / Address** | `(to confirm)` | Must be populated with registered entity name, tax/enterprise ID, and physical address prior to Ministry of Public Security (MPS / A05) filing |
| **Data Protection Contact / DPO** | `support@farely.manhtx.com` `(formal DPO appointment to confirm)` | Designated point of contact for data-subject requests |

---

## 2. Purpose, Legal Basis & Scope of Processing

1. **Service Delivery (User-Requested Price Alerts & Account Sync):**
   - Delivering email or Telegram price-drop notifications requested by the user (`setup-alert`, `alert-processor`).
   - Syncing saved preferences and bookmarked deals across devices for authenticated users (`user_preferences`, `user_bookmarks`).
2. **Abuse Prevention & Rate Limiting:**
   - Protecting public endpoints (`setup-alert`, `track-event`, `flight-search`) from automated abuse using salted one-way hashes (`request_rate_limits`) and Cloudflare Turnstile bot verification.
3. **Product Reliability & Performance Measurement:**
   - Collecting strictly allowlisted, anonymized product interaction and Web Vitals telemetry (`product_events` via `track-event`) to monitor reliability and latency.
4. **Lawful Basis under Decree 13/2023/ND-CP:**
   - **Explicit informed consent (Article 11):** Required for alert subscriptions (enforced via double opt-in confirmation tokens in `setup-alert`) and account registration (`/auth`), with clear links to `/privacy` and `/terms`.
   - **Legitimate operational security & abuse prevention (Article 17 where applicable / minimal hashed processing):** Salted SHA-256 rate-limit buckets (`request_rate_limits`) and Cloudflare Turnstile challenge verification.

---

## 3. Data Categories & Prohibited Data

| Data Category | Classification (Decree 13/2023/ND-CP) | Storage / Table | Fields & Minimization |
|---|---|---|---|
| **Account identity & credentials** | Basic personal data | Supabase Auth (`auth.users`) | Email address, Auth UUID, authentication metadata managed by Supabase Auth |
| **Alert subscription contact** | Basic personal data | `public.user_alerts` | Email address or Telegram chat/user ID, route/budget criteria, SHA-256 hashed confirmation token |
| **User preferences & bookmarks** | Basic personal data | `public.user_preferences`, `public.user_bookmarks`, browser `localStorage` | Saved routes, currency/filter preferences, bookmarked deal IDs |
| **Rate-limit / abuse keys** | Pseudonymized technical identifier | `public.request_rate_limits` | **Never plaintext IP or email:** stored exclusively as `SHA-256` hash with server-side `RATE_LIMIT_SALT` |
| **Product & Web Vitals events** | Anonymous / technical telemetry | `public.product_events` | Strict key allowlist (`product-event.ts`), 120-char / 1,500-byte caps, `user_id: null` on anonymous ingest |
| **Notification delivery logs** | Operational / basic personal data | `public.notification_deliveries` | Alert delivery status, deduplication keys, retry timestamps |
| **Account deletion audit state** | Operational audit record | `public.account_deletion_requests` | Auth UUID and bounded deletion counts only (no email or tokens) |
| **Prohibited / Sensitive Personal Data** | **Not collected** | N/A | Explicit policy & schema exclusion: **no** passport numbers, CCCD/national IDs, payment card numbers, bank details, health data, or airline booking credentials |

---

## 4. Data Retention Periods (Matching `retention-cleanup`)

Automated retention is implemented in `supabase/functions/retention-cleanup/index.ts`, which invokes `public.run_retention_cleanup(p_dry_run)` (`supabase/migrations/20260820000500_retention_cleanup.sql`) and `public.cleanup_account_deletion_requests(p_dry_run)` (`supabase/migrations/20260820000700_idempotent_account_deletion.sql`). Both functions are restricted to `service_role` only.

| Data Category / Table | Retention Period | Cleanup Mechanism |
|---|---|---|
| `public.request_rate_limits` | **2 days** | Purged by `run_retention_cleanup` where `updated_at < now() - interval '2 days'` |
| `public.flights` (raw flight observations) | **7 days** | Purged by `run_retention_cleanup` where `"timestamp" < now() - interval '7 days'` |
| `public.user_alerts` (pending confirmation or unsubscribed) | **30 days** | Purged by `run_retention_cleanup` where `(status = 'pending_confirmation' AND confirmation_expires_at < now() - interval '30 days')` OR `(status = 'unsubscribed' AND updated_at < now() - interval '30 days')` |
| `public.user_alerts` (active alerts) | **Until user unsubscribes or deletes account** | One-click HMAC-SHA256 unsubscribe (`manage-alert`) or account deletion (`manage-user-data`) |
| `public.product_events` | **90 days** | Purged by `run_retention_cleanup` where `created_at < now() - interval '90 days'` |
| `public.scan_runs` | **90 days** | Purged by `run_retention_cleanup` where `started_at < now() - interval '90 days'` |
| `public.notification_deliveries` | **180 days** | Purged by `run_retention_cleanup` where `created_at < now() - interval '180 days'` |
| `public.account_deletion_requests` (`status = 'completed'`) | **180 days** | Purged by `cleanup_account_deletion_requests` where `status = 'completed' AND completed_at < now() - interval '180 days'` (failed/incomplete rows kept for reconciliation) |
| `auth.users`, `user_preferences`, `user_bookmarks` | **Account lifetime** | User-initiated reset/unbookmark or atomic account deletion via `manage-user-data` |

---

## 5. Sub-Processors & Cross-Border Data Flows (TIA)

Because Farely uses cloud infrastructure operated outside Vietnam (United States, European Union, or Singapore regions depending on vendor routing), transferring Vietnamese residents' personal data (primarily email addresses, Auth UUIDs, and optional Telegram IDs) to these sub-processors constitutes **cross-border transfer of personal data** under **Article 25 of Decree 13/2023/ND-CP**.

| Sub-Processor | Role & Processing Activity | Data Shared | Destination / Hosting Region | Contractual & Technical Safeguards |
|---|---|---|---|---|
| **Supabase** | Primary PostgreSQL database, Supabase Auth, and Deno Edge Functions | Auth credentials/UUIDs, `user_alerts`, `user_preferences`, `user_bookmarks`, operational logs | Outside Vietnam (US / EU / SG project region `(to confirm exact region)`) | TLS in transit, encryption at rest, owner-only RLS, `service_role` isolation, Supabase DPA `(to confirm execution)` |
| **Resend** | Transactional email delivery (double opt-in confirmation & price alerts) | Recipient email address, alert subject/route content, HMAC unsubscribe link | Outside Vietnam (US / global email infrastructure) | TLS in transit, minimal payload (no sensitive PII), double opt-in & one-click unsubscribe, Resend DPA `(to confirm execution)` |
| **Telegram (Telegram Bot API)** | Optional price-alert delivery channel when user explicitly opts in | Telegram chat/user ID, alert route/price summary | Outside Vietnam (Telegram global infrastructure) | Only invoked when user provides Telegram ID and requests Telegram alerts; TLS in transit |
| **Cloudflare Turnstile** | Anti-bot & abuse verification on alert registration forms | Browser/request verification token and IP metadata evaluated by Cloudflare | Global edge network (including outside Vietnam) | Strictly necessary security/anti-bot check; Farely does not store plaintext IP addresses |
| **GitHub (GitHub Actions)** | Source-code hosting and scheduled workflow execution (ingestion & `retention-cleanup`) | No direct user PII in repository; invokes Edge Functions using internal secrets | Outside Vietnam (US / GitHub-hosted runners) | Internal secret authentication (`x-internal-secret`), no user emails/PII committed to repo |

---

## 6. Technical, Organizational & Rights Safeguards

1. **Access Control & Secret Hygiene:**
   - Client bundle (`VITE_*`) contains zero service secrets (`SUPABASE_SERVICE_ROLE_KEY` and `RATE_LIMIT_SALT` remain server-side only).
   - User-owned tables enforce PostgreSQL Row-Level Security (RLS).
   - `run_retention_cleanup`, `cleanup_account_deletion_requests`, `prepare_account_deletion`, and `account_deletion_requests` revoke access from `PUBLIC`, `anon`, and `authenticated`.
2. **Pseudonymization & Minimization:**
   - Rate-limit keys are hashed with `SHA-256` + `RATE_LIMIT_SALT`.
   - Alert confirmation tokens are stored as SHA-256 hashes.
   - `product_events` enforces a strict metadata allowlist and payload caps.
3. **Data Subject Rights (Decree 13/2023/ND-CP Articles 9–16):**
   - **Access & Portability:** Authenticated users can export their data via `DataRightsPanel` / `manage-user-data`.
   - **Erasure & Account Deletion:** Authenticated users can trigger atomic account deletion via `DataRightsPanel` / `manage-user-data` (idempotently tracked via `account_deletion_requests`).
   - **Withdrawal of Consent / Unsubscribe:** Every price-alert email includes a one-click HMAC-SHA256 unsubscribe link (`manage-alert` / `/alert-action`).
   - **Support Channel:** Users may submit privacy/rights requests to `support@farely.manhtx.com`.

---

## 7. Risk Assessment & Pending Operational Controls

| Risk Area | Likelihood / Impact | Mitigation & Residual Status |
|---|---|---|
| **Unauthorized access to `user_alerts` / `auth.users`** | Low / Medium | Mitigated by owner-only RLS, TLS, and `service_role` separation; production RLS/grants audit `(to confirm)` |
| **Over-retention of expired/unsubscribed data** | Low / Low | Mitigated by `run_retention_cleanup` & `cleanup_account_deletion_requests` code; production scheduled execution `(to confirm)` |
| **Cross-border transfer regulatory non-compliance** | Medium / Medium | Mitigated by this DPIA/TIA baseline, Privacy Notice disclosures (`PrivacyPage.tsx`), and data minimization; formal filing of DPIA/TIA dossiers with MPS (A05) within 60 days of commercial processing/transfer `(to confirm)` |
| **Unverified end-to-end deletion in staging/production** | Low / Medium | `manage-user-data` implementation exists in repository; live staging test-account export/delete verification `(to confirm)` |

---

## 8. Review & Filing Checklist (Before Commercial Launch)

1. Confirm and populate legal entity name, enterprise registration number, physical address, and exact Supabase project region in Section 1 and Section 5.
2. Execute/confirm Data Processing Agreements (DPAs) with Supabase, Resend, and Cloudflare (where applicable on free/standard terms).
3. Verify `retention-cleanup` (`dry_run: true` then `false`) and `manage-user-data` export/delete against staging/production.
4. Submit the completed Vietnamese-language DPIA (Article 24) and Cross-Border Transfer Impact Assessment (Article 25) dossiers to the Ministry of Public Security (Department of Cybersecurity and High-Tech Crime Prevention — A05) within 60 days of commencing commercial personal data processing/transfer.
