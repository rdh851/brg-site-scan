# brg-site-scan

Scans every page of https://bestreviewguide.co with [Unlighthouse](https://unlighthouse.dev) (Lighthouse on each page) for SEO, accessibility, best-practice and speed problems.

- **When:** on demand (Actions tab, "BRG site scan", Run workflow) and the first Monday of each month around 9:30 AM Central.
- **Where the results are:** each run's Summary page shows the plain-language summary. The full report (one Lighthouse page per URL) is the run's `brg-site-scan-N` artifact, kept 90 days.
- **Read-only:** it only loads public pages. It never changes the site.
