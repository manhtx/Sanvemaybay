# Farely unattended operations

The discovery workflow has two start times an hour because GitHub skips many of
them. Each run scans every route whose last attempt is at least four hours old,
six routes at a time and under seven Travelpayouts calls a second. A scan with a
failed month is discarded so it never replaces a complete one. Publication runs in a separate job and reads stored observations
even if discovery fails. To republish after an interrupted scan, use the
`publish_only` workflow input. Retention requires successful discovery and a
positive stored observation count.

Analysis resumes from the last completed run's timestamp with a 15-minute
overlap. The non-secret timestamp is stored in the Actions cache and advances
only after the analyzer exhausts the source. If the cache is missing, the
analyzer starts with the previous 24 hours and fails visibly on its batch limit.

The SerpApi schedule samples seven of the nine uncovered Hanoi routes each day in
rotation, so none waits more than two days. Each run checks remaining account
credits before making searches and stops on access denial or rate limiting; an
empty quota is a warning, not a failure. Scheduled runs request at most 217
searches per calendar month. Manual runs and other consumers share the same
account balance. Each sample covers a single outbound and return date pair.

Price history is kept as one lowest price per day and cohort in `fare_daily_lows`,
filled by a trigger on `fare_observations`. Baselines and route charts read that
table, so scan volume cannot shorten their 90 days. After each publication,
retention removes Travelpayouts ledger rows older than three days and replaced
Travelpayouts flights older than eight hours that the live feed does not use.

The database workflow exports public tables into an encrypted artifact for
seven days. It checks that the destination project matches the expected
production project before export. Logical table exports use separate pages and
do not provide a point-in-time database snapshot. A full recovery still needs
schema and Auth data, a separate storage destination and a verified restore.

The cloud jobs run without the owner's device. Public GitHub repositories can
lose scheduled workflows after 60 days of inactivity; the smoke workflow re-enables
them on each scheduled run as a precaution. Independent scheduling or
a hosting decision is required to cover that failure. Supabase Free can pause
inactive projects. Provider credentials, quotas, coverage and service availability
also affect freshness. Track these conditions separately from job success.
