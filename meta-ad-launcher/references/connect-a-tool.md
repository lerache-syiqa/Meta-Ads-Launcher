# Connecting a tool: "one click" from a dashboard, script or agent

The sheet does the Meta work. A calling tool only needs **Google Sheets access** to the launcher sheet. That tool can be a team dashboard (for example a claude.ai artifact using the viewer's Sheets connector), another Apps Script, or a scheduled Claude agent. It never needs a Meta token, which is the point: the token stays in one place, and every caller runs with its own Google identity.

The flow has three parts:
1. **Send:** write or update Ads rows (and Cards rows for carousels).
2. **Ask:** append one Requests line, "Check" or "Create", naming the Row IDs.
3. **Watch:** poll the Requests line and the rows until it's over.

"One click" is a button that does 2 and 3 for every ready row.

## 1. Send rows

- **Row ID:** give every row a stable, unique ID that the tool can find again. A good pattern is `auto-{source item id}-{market}-{group}`. The tool uses it to update the row later, to name rows in requests, and to show results.
- **A row that has a Meta ad ID is never sent again.** Report "already in Meta: …" instead. The launcher never changes an ad, so any edit after creation happens in Ads Manager.
- **Update only the tool's own columns.** Read `Ads!A1:AZ2000` uncached, find the row by Row ID, and write only the cells the tool owns, in runs of neighbouring cells. The team may have typed in other columns.
- **Never blank** Ad set, Facebook Page, Instagram account or Product set with an empty value: the sheet fills those. A non-empty value from the tool may overwrite them, e.g. a product set someone just approved.
- **New rows:** append with `appendCells`. Set Launch `true`, Status `Ready`, and leave Result empty.
- **Ad account** may be the bare number; the sheet adds the label when the row is touched.
- **Dates:** write them as `YYYY-MM-DD` text in Start date and End date (empty End = no end). A resend writes the dates again, so the tool must be the place where dates are changed.
- **Carousels:** blank that Row ID's old Cards rows, then append the new cards in order. Each card's headline and link must describe its own image; see SKILL.md.
- **Messages to show:**
  - "Sent: {market} {group}, …"
  - "Already in Meta: …"
  - "Dates not sent: the sheet has no Start date / End date columns. Run Set up the sheet, then send again."
  - "You can't edit the launcher sheet yet: ask its owner to share it with you."
- **Sheets API caveat:** rows written through the API fire no onEdit. The new row shows a plain TRUE instead of a checkbox, and a bare account number, until someone clicks in it or a Check or Create runs. That is cosmetic.

## 2. Ask: one Requests line

Before asking, read the Requests and Settings tabs.
- **Refuse** if there is no Requests tab or no "Requests from other tools" row: "The launcher sheet can't take requests yet: paste the newest script, run Set up the sheet, then switch on Requests from other tools."
- **Refuse** if the row says Off: "The launcher sheet isn't taking requests: open it and switch on Ad launcher → Requests from other tools."
- **Refuse** if none of the rows are in the sheet: "These rows aren't in the sheet: send them first."

Then append one line:

| Request ID | Asked | Asked by | Action | Row IDs | Status | Result | Finished | Rows left |
|---|---|---|---|---|---|---|---|---|
| `req-<time>-<random>` (one ad) or `batch-<time>-<random>` (many) | now, ISO text (`2026-11-19T10:05:00.000Z`) | the person's name | `Check` or `Create` | Row IDs, comma- or space-separated | `Waiting` | | | |

Which rows to name:
- **Check:** the tool's rows that have no Meta ad ID.
- **Create:** the rows whose Status starts with Checked, Waiting or Creating. The sheet itself only creates rows that are still ticked and have no Meta ad ID.

The timer picks the line up within about a minute and moves it through Running to **Done**, **Error** or **Expired**. It writes a Result such as "3 of 4 rows are ready." or "4 created (paused), 1 with errors.", and sets Finished. A Create that needs more than one run keeps the line **Waiting** with the remaining keys in "Rows left" and a progress Result ("Still creating: 4 of 12 created (paused) so far. The rest follows in the next minutes."). The sheet never runs a line older than **30 minutes**; it marks it Expired.

## 3. Watch

- **Polling:** every ~6 s for one ad, ~10 s for a batch, read the request line and the named rows.
- **Per-row display:**
  - "ready" (Status Checked), plus the warnings;
  - the error (Status Error, with the Result);
  - "not checked yet";
  - "created, paused" plus an Ads Manager link (the Meta ad ID cell holds `=HYPERLINK(link, id)`).
- **Not started after 8 minutes:** write `Withdrawn` on the line yourself and say: "No answer from the launcher sheet after 8 minutes, so the request was withdrawn. Check there that Requests from other tools is still switched on, then try again."
- **Started but not over after ~35 minutes:** say it is still working.
- **Leaving:** the person can leave the page, and the sheet carries on.

## The batch box ("Check all", "Create all")

- **List:** every ticked row without a Meta ad ID, whoever sent it, plus the rows of the latest batch (open, or asked in the last 12 hours), so made ads keep their link.
- **Counts:** "N waiting · N ready · N errors".
- **Check all** names every listed ticked row except those in "Creating…".
- **Create all** names the ready ones. If nothing is ready: "Nothing checked and ready to create yet: Check all first."
- **Another viewer's open batch:** follow it instead of starting a second one.
- **Rows without a Row ID** (typed by hand): count them, leave them out, and say "use the sheet's menu".

## Clear and Undo

People fix rows and create them from the sheet's menu, and then the tool's box keeps showing old errors. Clear handles that:
- **Clear** unticks Launch on every ticked row without a Meta ad ID (never a row in "Creating…"). It marks Waiting requests without a Result as `Cleared`, and marks the last batch line `Cleared`.
- **Refuse while the sheet is working on the last batch:** "The sheet is creating ads right now: clear when it's done."
- **Undo** re-ticks those rows by Row ID (rows may have moved), if they still have no ad.
- **Scope:** Clear changes nothing in Meta and deletes no rows.

## Gates worth adding in the tool

- **Approved copy only:** if copy comes from a review sheet with a status (e.g. Ready for approval → Approved), keep a row out of Send, hide Create, and leave it out of Create all until it's Approved. When the copy goes back for rewriting, hold rows that are still waiting by unticking Launch (`boolValue: false`), and send them again after approval. Ads that already exist are only named, because the launcher never changes an ad.
- **Product set proposal:** read product sets live from the catalog (a catalog read, not an ad-account call). Propose the most specific set: the brand's own set, else a theme set, else "all products". Let a person approve or change it, and send the approved one. Skip sets with 0 products.
- **Brand eligibility, discount claims and dates:** check them where the brief is made, before Send.

## Why requests instead of calling Meta from the tool

- One token, in one place, owned by the team's Meta app.
- Works on any ad account the Business owns, including accounts the Meta connector hasn't been enabled for.
- Every ad is created paused by code that the tests pin.
- A request that waits too long dies (30 minutes), so no ad appears long after someone asked.
- Anything that can write a Sheets row can drive it: a dashboard button, a scheduled agent, or another script.
