# CUBS site survey

Field site selection survey for CUBS (Cities of Tomorrow). Reviewers pick a 1st, 2nd and 3rd candidate
play space in each of six HDB towns. They can add reasons and comments, then submit.

## What is here

| Path | What it is |
|---|---|
| `index.html` | Two-tab page: **Site selection** (the survey) and **Map explorer** |
| `CUBS_Site_Selection_2026-12-16/CUBS_Site_Picker_2026-12-16.html` | The survey (self-contained, about 13 MB) |
| `CUBS_GIS_2026-12-16/CUBS_Findings_and_Maps_2026-12-16.html` | Map explorer (about 18 MB) and its `demo_photos/` |
| `apps-script/Code.gs` | Reference Google Apps Script that receives submissions into a Google Sheet |

The pages are static. They run on any static host, such as GitHub Pages, and need no build step.
Choices are saved in the reviewer's browser (`localStorage`), and both tabs share them.

## How a submission reaches the team

1. The reviewer adds their name, role and email, then presses **Submit and save CSV**.
2. The page sends one `POST` to the Google Apps Script web app named in the picker's data
   (`"submit":"https://script.google.com/macros/s/…/exec"`). The body is JSON:
   `{"sent": "<ISO time>", "rows": [[name, role_or_organisation, email, town, choice, site, reason, type, comment, why, priorities, submission_id, submitted_at_sgt], …]}`,
   with 18 rows (6 towns × 3 choices).
3. The Apps Script appends those rows to a Google Sheet. File > Download > CSV gives every response.
4. The reviewer's browser also downloads a CSV copy of their answers as a backup.

### Reading the responses

- The script in use (December 2026) keeps only the first 11 columns, so the Sheet has no
  `submission_id` or `submitted_at_sgt`. The notification email for each submission gives the time and
  name. The reviewer's CSV copy has both columns: `submission_id` is the same on all 18 rows of one
  submission, and `submitted_at_sgt` is when they pressed Submit, in Singapore time, from their device's clock.
- Reviewers may submit again to change their answers. Each submission adds 18 new rows. Keep only
  each email's latest 18 rows: the last ones in the Sheet, or the latest `submission_id` once the
  script stores it.
- Drop rows with an empty `site`: they are choices the reviewer left blank.
- `comment` is repeated on a town's 3 rows, and `priorities` on all 18 rows. Count each once.

**Limitation:** the page sends with `mode: 'no-cors'`, so it cannot read the script's reply. It shows
"Submitted. Thank you" whenever the request leaves the browser, even if the script failed. Before
sending the link out, make a test submission and check that it appears in the Sheet.

## Setting up or checking the Apps Script

`apps-script/Code.gs` can be pasted over the script you already have. It keeps the same URL if you
use *Manage deployments > Edit > New version*. It writes all 13 columns plus `received_at` to the
first tab, and fills in the missing header cells. It stores formula-looking text (`=…`, `+…`, `-…`, `@…`)
as plain text, and replies `{"ok":true,"id":…}` or `{"ok":false,"error":…}`.

In December 2026, a script set up under the City Syntax Google Workspace account was refused to
anonymous visitors (403 "You need access"), even with *Who has access: Anyone* and every Drive sharing
setting allowing it. So the survey stayed on the original script.

The URL in the page must point to a live deployment with **Who has access: Anyone**. If it is
limited to your Google account or organisation, outside reviewers' submissions are lost without an
error. The steps are at the top of `apps-script/Code.gs`. Quick check: open the `/exec` URL in a
private window.

- With `Code.gs`, it says *CUBS survey endpoint is live*.
- With a script that has no `doGet`, it says *Script function not found: doGet*. That still means
  the deployment is public.
- If it asks you to sign in, or says *You need access*, the deployment is not public.

To change the URL, replace the `"submit":"…"` value in the picker HTML (it appears once).

## Google place photos

The pages show live Google place photos using a Google Maps Platform API key (`"gk"`, once in each HTML file).
The key is restricted in Google Cloud Console to this site (HTTP referrer `https://city-syntax.github.io/*`)
and to Places API (New) only, with daily caps of 1,000 place lookups and 1,000 photos. Copies opened from a
file on a computer cannot use it, so they show no Google photos; everything else works. Photos are credited
on the pages (Google Maps contributors, and PlaySG for the playground photos).

## Hosting on GitHub Pages

Settings > Pages > Build and deployment > *Deploy from a branch*: `main`, `/ (root)`.
The site is at https://city-syntax.github.io/cubs-site-survey/. `.nojekyll` makes Pages serve the
files as they are.
