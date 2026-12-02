# Changelog

## 0.1 (2026-11-24)

- First version. Reads the public job boards of named companies on Greenhouse, Lever (including the EU site) and Ashby.
- Filters: keywords, leave-out words, places, remote only, lowest yearly USD salary, posted within N days, most jobs per run.
- One row per job with salary, remote flag, posted date, company's own listing and apply links; email addresses and phone numbers removed from job text.
- Pay per job (`job` event), charged only for returned rows. Missing companies, blocked or down boards and empty runs are free.
