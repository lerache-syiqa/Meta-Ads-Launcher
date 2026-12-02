---
name: meta-ad-launcher
description: Set up, run, explain, fix and extend a Meta ad launcher - a Google Sheet plus Apps Script (bundled, ready to paste) that creates PAUSED Meta ads in existing ad sets through the Marketing API, from one row per ad, so a team can launch a week of ads in one click without the Meta connector. Covers the Meta app and system-user token, every tab and column, formats (single image, video, carousel, catalog/DPA, and "Collection" = a banner or video with catalog items), feed + story visuals in one ad, product sets, start and end dates, automated on/off rules for awareness ads, the Requests tab that lets a dashboard, script or agent ask the sheet to check or create ads, Meta error codes (190, 200, 2238100, rate limits) and what Meta has accepted. Use it whenever someone wants to launch, bulk-create or upload Meta / Facebook / Instagram ads from a sheet or with one click, automate ad uploads, build an "ad launcher", connect a dashboard to Meta ads, create ads paused, read how their existing ads are set up, or asks why a launcher row failed - even if they only say "can we stop uploading ads by hand?".
---

# Meta ad launcher

A paid team uploads the same kind of ad every week: a banner or video, copy per market, a landing page with tracking parameters, a product set, dates. Doing it by hand in Ads Manager is slow and error-prone. Meta's own Claude connector (the Ads MCP) can create ads, but it is rolled out account by account, with no setting to switch it on, and it only stages drafts. This launcher avoids both problems. It is a **Google Sheet with an Apps Script** that talks to Meta's **Marketing API** directly with a token from the team's own Meta app. One row is one ad. **Create** uploads the visuals and makes the creative and the ad, **always paused**, in an **existing ad set**. Someone then checks the ad in Ads Manager and publishes it there.

The code is in this skill, ready to paste: `assets/apps-script/Code.gs` (sheet, Drive and Meta calls) and `assets/apps-script/Builders.gs` (pure logic: checks, request bodies, fill rules). It was built for a real team's weekly uploads in November 2026, then stripped of every company name, ID and convention. Setup takes about an hour, most of it in Meta Business Settings.

**Related skills, if installed:** `paid-media-ops-hub` (team profile with IDs and markets), `paid-media-adops-checklist` (the per-market ad kit that feeds rows), `paid-media-connectors` (Meta MCP, Sheets call shapes), `paid-media-playbook` (naming, tracking parameters).

## Rules that always apply

1. **Never read, print or store secrets.** The Meta token lives in the script's Script Properties and is entered only through the sheet's own **Set Meta access…** dialog. Never ask anyone to paste a token into chat or a cell. Never print creators' partnership-ad codes (`instagram_boost_post_access_token`), and never write one where you can read it back. A token seen once in a transcript can't be taken back, and it lets anyone run ads.
2. **The launcher creates; it never changes.** It only POSTs new ad images, videos, creatives and ads, each ad with `status: PAUSED`. It never edits, pauses, activates or deletes an existing ad. The one exception is opt-in: for an **awareness** ad set, where Meta takes no ad-level dates, it makes Meta automated rules that switch only that ad on at its start and off at its end. It deletes only rules it recorded itself (hidden Rules tab). You, Claude, never activate, pause, edit or delete anything in Meta, and never create ads outside the sheet.
3. **Writes need a clear yes.** Writing or editing a row, ticking Launch, changing Settings or the Ad set map, and above all appending a Requests line (a Create makes real, paused ads) each need the user's explicit go after you say exactly what you will write. Reading the sheet needs no permission.
4. **Test before real.** The first ads go into a test ad account, or a switched-off ad set, and someone checks them in Ads Manager. Then the team copies its real settings (see "Copy the team's own setup").
5. **Read live before you explain.** Read the row's Status and Result, the Requests line and the Log. Ask Meta, or ask for **Refresh lists from Meta**, before you say a product set or ad set doesn't exist; the Lists tab is only as fresh as its last refresh.
6. **Say what's proven.** Keep "Meta accepted it (date, ad ID)" apart from "built and tested offline". See "What Meta has accepted".

## The pieces

| Piece | What it does |
|---|---|
| The sheet | Tabs: **Ads** (one row per ad), **Cards** (carousel cards), **Ad set map** (which ad set a market + group goes to), **Settings**, **Lists** (accounts, ad sets, Pages, Instagram accounts, catalogs, product sets, time zones read from Meta), **Log**, **Ad examples** (read-only copies of existing ads), **Requests** (other tools asking for Check/Create), hidden **Choices**, **Uploads** (cache of uploaded visuals) and **Rules** (rules the sheet made). Every column: `references/sheet-columns.md` |
| The script | Menu **Ad launcher**: Check ticked rows · Create ticked ads (paused) · Refresh lists from Meta · Read example ads from Meta… · Requests from other tools… · Set Meta access… · Set up the sheet |
| The timer | An optional trigger that runs every minute under the name of whoever switched it on. It runs Requests lines and tidies old rules once a day |
| A calling tool (optional) | A dashboard, script or agent that writes rows and appends Requests lines through the Google Sheets API. This is what makes "one click": `references/connect-a-tool.md` |
| Meta app + token | The team's own Meta app in its Business, with a **system user** token (it doesn't expire with a person's login) assigned the ad accounts, Pages, Instagram accounts and catalogs. Ads and rules show under that user's name. Anyone who can edit the sheet can make ads with the token, so share the sheet with the paid team only |

## One ad, end to end

1. **A row arrives**: typed by hand, pasted, or written by a tool. It holds the ad account, market, group, ad name, format, copy, landing page, URL parameters, visuals (Drive links), and optionally a product set and dates. Carousels also get one Cards row per card.
2. **The sheet fills the gaps** when the row is edited or at Refresh, Check or Create. A cell that already holds something is never changed. It fills:
   - **Ad set:** the one Ad set map row for account + market + group. Else the newest live ad set whose campaign or ad set name contains the market code and the group word, but only when all such ad sets sit in one campaign. Otherwise Check says why, and you pick it or add a map row;
   - **Facebook Page:** Settings → "Facebook Page {market}", else the default;
   - **Instagram account:** the default from Settings;
   - **Product set:** a set named after a brand or word in the ad name, else the map's set, else "All products {market}". The most specific set wins.

   The Log says what was filled and why.
3. **Check** makes no Meta calls. Each ticked row without an ad becomes `Checked` with "OK" or warnings, or `Error` with what is missing.
4. **Create** does the following:
   - uploads each visual once per ad account;
   - makes the creative and the **paused** ad, with dates where Meta takes them;
   - makes any awareness rules;
   - writes the Meta ad ID as an Ads Manager link, sets `Created (paused)` and unticks Launch.

   Apps Script stops a run at 6 minutes, so the script works about 5 minutes per run and a big batch carries on in the next minute.
5. **A person publishes it in Ads Manager.** Advise publishing a day ahead, so Meta's review is done before the start date.

## Formats

| Format | What Meta gets |
|---|---|
| **Single image** | One banner. No catalog items |
| **Video** | One video (a GIF counts as a video). Catalog items only when the row has a product set and the ad set isn't awareness |
| **Collection** | A banner **or video with catalog items under it**: Ads Manager's "Add catalog items", plus the carousel and collection display formats. It is **not** an Instant Experience. Many shops run every sales ad this way; read your own ads to check (below) |
| **Carousel** | 2–10 cards from the Cards tab, in a fixed order, without Meta's end card |
| **Catalog** | Dynamic product ads: a product set + template text. Needs an ad set that promotes a catalog |

A feed visual (1:1 or 4:5) and a story visual (9:16) go into **one** ad, as Ads Manager does it: the 9:16 in Stories, Reels, Instagram search and Audience Network, and the feed visual everywhere else. Awareness rows may only be Single image, Video or Carousel. Partnership (creator) ads are **not** built; make them by hand. Exact request bodies: `references/meta-payloads.md`.

## Settings that shape every ad

- **Identity:** Facebook Page per market, default Instagram account.
- **Product sets:** "All products {market}".
- **Website:** "Website {market}", the home page used for awareness carousels and as the fallback conversion domain.
- **Tracking:** Website events pixel and App events app.
- **Switches:** Multi-advertiser ads, Enhance CTA, Relevant comments, Text improvements, Creative enhancements (Off = every visual Advantage+ change off; "Meta default" sends no switch at all), Carousel and Collection formats.
- **Awareness dates:** Rules, or Off.

Each has an escape hatch when Meta refuses it, and the row's Result names it. Defaults and meanings: `references/sheet-columns.md`.

## Dates and awareness rules

- **Time zone:** dates are read in the **ad account's time zone**, which comes from Lists, so refresh once. A start without a time is 00:00; an end without a time is 23:59.
- **Sales and app ad sets:** `ad_schedule_start_time` / `ad_schedule_end_time` go on the ad. A start in the past is dropped with a warning ("starts when you publish it"). An end in the past, or before the start, is an error.
- **Awareness ad sets** (detected by the campaign objective) take no ad dates. With Settings → Awareness dates = **Rules**, the sheet makes:
  - an "on" rule at the start and an "off" rule at the end;
  - Meta checks them every half hour, and they act only within 3 hours of the moment, so a later manual pause sticks;
  - ads switching at the same moment share one rule;
  - a day after its moment, the sheet deletes the rule (an account holds at most 250 rules).

  With **Off**, no rules are made, and the row says when to switch the ad on by hand.

## Carousels: the card must match its image

Each card's headline, description and link must describe **what is on that card's image**. Never pair them by file order. A real carousel once reached Meta with one brand's banner under another brand's discount and link, because file names sorted differently from the brief. If cards come from a tool, have it read each banner, or check every card against its image, before Create. An awareness carousel's "See more" link is the market home page. The launcher sends no `portrait_customizations`: Meta refuses it outside Stories-only ad sets (error 2238100).

## Setting it up for a team

Follow `references/setup.md` step by step with the user. In short:
1. Gather the business ID, the ad accounts, Pages and Instagram accounts per market, the catalogs, the pixel and app, and the market codes. A team profile, if present, often has them.
2. Have the user create the Meta app and a system user, assign the assets, and generate the token. The user does this in Meta Business Settings; never handle the token yourself.
3. Make a Google Sheet. Paste `Code.gs` and `Builders.gs` into Extensions → Apps Script, save, reload.
4. Run **Ad launcher → Set Meta access…** (the user pastes the token into the dialog), then **Set up the sheet**. Fill Settings (Business ID, accounts, Markets), then run **Set up the sheet** again; it adds the per-market rows. Then **Refresh lists from Meta**.
5. **Copy the team's own setup:** paste 3–10 of the team's recent ad links into **Read example ads from Meta…**. Compare how those ads are built (catalog items, switches, tracking, display formats, placements) with the Settings defaults, list the differences in plain words, and let the user decide.
6. Make one test ad in a test account or a switched-off ad set. Open it in Ads Manager with the user and check the visuals, text, link with parameters, catalog items and dates. Then fill the Ad set map for real use.
7. Optional: connect a dashboard or agent (`references/connect-a-tool.md`) and switch on **Requests from other tools…**.

## When someone asks you to…

- **"Why didn't my ad go to Meta?"** Read the row (Status, Result, Meta ad ID, Launch), then its Requests line and the last Log lines. Match the text in `references/troubleshooting.md` and explain the fix in plain words. Don't re-run anything without a yes.
- **"Which ad set or product set will it use?"** Read the row, the Ad set map and Lists (note the refresh date), and apply the fill order above. For product sets, check Meta itself by catalog ID if a connector can.
- **"Fill in this row" / "put it in that ad set".** Say the exact cells and values, and write only after a yes. Never touch Launch, Meta ad ID or Requests unless asked.
- **"Create it now."** Prefer that the user presses the button. If they explicitly ask you to, Check first. Then append one Requests line exactly as `references/connect-a-tool.md` describes, and say it will make paused ads within about a minute, only for rows that are still ticked and have no Meta ad ID.
- **"Change how the launcher builds X."** Change the local `.gs` files and run the tests. Then hand the user the files to paste, with steps: Extensions → Apps Script → paste over the file → save → reload the sheet. Add **Set up the sheet** when columns or Settings rows changed. A fix isn't live until it's pasted.

## Changing the code

- Pure logic goes in `Builders.gs` (no SpreadsheetApp, DriveApp or UrlFetchApp); IO goes in `Code.gs`. Apps Script may load files in any order, so no top-level code may use another file's globals.
- Tests: `sh scripts/tests/run.sh <scratch folder>` runs every suite in both load orders against fake Sheets, Drive and Meta. Set `TZ` to a few zones, e.g. `TZ=Europe/Amsterdam`, `TZ=Asia/Jakarta`, `TZ=America/Los_Angeles`. The runner uses macOS JavaScriptCore (`osascript -l JavaScript`, bundled `run_pure.js`). On another OS, run the same files in any plain JS engine that offers a `print`-style output.
- Add a test for every behaviour you change. Keep the "only these Meta calls" assertion in `flow_linked_test.js` true.
- Before changing a request body, read a real ad with **Read example ads from Meta…** and compare. Meta's docs and Meta's behaviour differ often.

## What Meta has accepted

On Marketing API v26, in November 2026, the code this skill was made from created real paused ads:
- an image **Collection** with feed + story visuals in one ad, catalog items, the switches, Instagram identity, conversion domain, tracking specs (pixel + app events), URL parameters and a start date;
- awareness **carousels** (7 cards), after the 2238100 fix;
- awareness **GIF videos**, with Meta accepting the first automated on-rules.

Refused and fixed along the way:
- error 2238100 (`portrait_customizations` on carousels);
- a GIF rejected as "not a video";
- display formats missing until the format transformation spec was added.

**Not proven on Meta:**
- plain mp4 Video rows;
- a video Collection;
- sales carousels;
- the Catalog (DPA) format;
- an end date on a sales ad;
- markets beyond the first two the team used;
- rules actually firing;
- adding ads to an existing rule.

The company-neutral version sends the same request bodies for the same inputs; the tests pin them. It has not itself been run against Meta, so the first test ad (setup step 6) is the proof.

## Reference files

| File | Read it when |
|---|---|
| `references/setup.md` | Setting the launcher up: Meta app, system user, token, paste, first run |
| `references/sheet-columns.md` | Reading or writing any tab: exact headers, statuses, Settings rows and defaults, Lists, Requests and Rules columns |
| `references/meta-payloads.md` | What exactly goes to Meta per format, media limits, rules, retries |
| `references/connect-a-tool.md` | A dashboard, script or agent should send rows and ask for Check/Create ("one click") |
| `references/troubleshooting.md` | A row's Error or Result, a Meta error code, a request that never ran, stale lists |
| `assets/apps-script/` | The code to paste |
| `scripts/tests/` | The offline test suites and runner |
