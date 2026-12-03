# Changelog

## 1.2.1

- No Plugin Check warnings in a vendored copy: the queries on the kit's own tables (direct, uncached by design), the table names and run-time placeholder lists in them, and the host-prefixed hook names carry their reasons as PHP_CodeSniffer annotations. No change in behaviour.

## 1.2.0

- `vendor.mjs --no-uploads` makes a copy without file uploads: no `artifact` route, no staging folder, no `upload()` in the runners. For plugins with JSON results only, which must not ship code that writes uploaded files (WordPress.org plugin review).
- Kit setting `prefix`: the prefix of the tables, options, transients and cron hooks, for plugins whose stored names must start with their own prefix. The default is unchanged.
- The name of the staging folder no longer derives from the WordPress salts: its random part is stored in the option `<prefix>_staging_key`. An existing folder keeps its name.
- The names of the database locks start with the prefix of the kit.

## 1.1.0

- A finalization that keeps throwing fails the job after `finalize_attempts` (5) tries; a job stuck in finalizing can be cancelled after 5 minutes.
- Staged files are deleted when their job completes without failed units (`keep_artifacts` to keep them).
- `upload()` retries network errors, 5xx, 422 and 429 (4 attempts).
- `GET waiting` and `watchQueue()` take `types`: a helper only wakes for work its worker runs.

## 1.0.0

First public release.
