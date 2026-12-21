# Farely unattended operations

The discovery workflow scans a rolling batch of up to 36 tracked routes per
hour by default. Publication runs in a separate job and reads stored observations
even if discovery fails. To republish after an interrupted scan, use the
`publish_only` workflow input. Retention requires successful discovery and a
positive stored observation count.

Analysis resumes from the last completed run's timestamp with a 15-minute
overlap. The non-secret timestamp is stored in the Actions cache and advances
only after the analyzer exhausts the source. If the cache is missing, the
analyzer starts with the previous 24 hours and fails visibly on its batch limit.

The SerpApi schedule gives the nine uncovered Hanoi routes a round-trip sample
on even days through day 30. It rotates up to 45 other routes on day one each
month. Each run checks remaining account credits before making searches and
stops on access denial or rate limiting. With all nine routes enabled, the
scheduled runs request at most 180 searches per calendar month. Manual runs and
other consumers share the same account balance. Each sample covers a single
outbound and return date pair.

The database workflow exports public tables into an encrypted artifact for
seven days. It checks that the destination project matches the expected
production project before export. Logical table exports use separate pages and
do not provide a point-in-time database snapshot. A full recovery still needs
schema and Auth data, a separate storage destination and a verified restore.

The cloud jobs run without the owner's device. Public GitHub repositories can
lose scheduled workflows after 60 days of inactivity. Independent scheduling or
a hosting decision is required to cover that failure. Supabase Free can pause
inactive projects. Provider credentials, quotas, coverage and service availability
also affect freshness. Track these conditions separately from job success.
