# Setting up the Meta ad launcher

The launcher is a Google Sheet with a script inside it (`assets/apps-script/Code.gs` and `Builders.gs`). The team writes one row per ad. The script creates each ad, **always paused**, in an ad set that already exists, through Meta's Marketing API. Someone checks the ad in Ads Manager and publishes it there.

What it can change in Meta: it uploads images and videos, creates creatives and paused ads, and makes (and later deletes) its own automated rules for ads whose campaign takes no dates. It never edits, pauses, switches on or deletes an existing ad, and it never touches rules it didn't make.

Plan on about 45 minutes, once. Meta renames buttons now and then: if a label looks slightly different, pick the closest match.

## What you need

| Thing | What it is | Where it lives |
|---|---|---|
| Meta app | The "key holder" software must go through to talk to Meta | developers.facebook.com |
| System user | A robot user in your Meta Business that owns the key, so the key doesn't depend on a person's login | Business Settings |
| The sheet with the script | Reads the rows and creates the ads | Google Sheets |

Have ready:
- your Facebook login (the one you use for Ads Manager), on a laptop;
- Admin rights in your company's Meta Business;
- a new, empty Google Sheet;
- the two files `Code.gs` and `Builders.gs`.

## 1. Create the Meta app (10 min)

1. Go to **developers.facebook.com** and log in. The first time, click **Get started** and finish the sign-up (accept the terms, verify your email or phone, pick "Marketer" or similar).
2. Top right: **My Apps → Create app**.
3. **App details:** give it a name (for example "Ad Launcher") and your work email. **Next**.
4. **Use cases:** pick **Create & manage ads with Marketing API** (filter on "Ads" if you don't see it). **Next**.
5. **Business:** pick your company's Business portfolio. Click **Next** until you can click **Create app**.
6. **App settings → Basic:** fill in the **Privacy policy URL** (your website's privacy page), a **Category** ("Business and pages" or the closest) and an **App icon** if it asks. **Save changes**.
7. Switch the app to **Live** (**Publish** in the left menu, or the Development/Live switch). If it asks for a data-deletion URL, the privacy page works there too. Meta won't run ads made by an app that is still in Development (error 1885183).

## 2. Create the system user and give it access (10 min)

1. Go to **business.facebook.com/settings** and check the Business name top left.
2. **Users → System users → Add.** Name it (for example "Ad Launcher"), role **Employee**, **Create system user**.
3. Click the system user, then **Assign assets**. Add each type and **Save** after each:

   | Type | Pick | Access |
   |---|---|---|
   | Apps | your launcher app | Full control / Manage app |
   | Ad accounts | the ad accounts the launcher may use (start with a test account) | Full control, or at least "Manage campaigns" |
   | Pages | the Facebook Page(s) your ads run under | Create ads |
   | Instagram accounts | the Instagram account(s) your ads run under | Ads / Manage ads |
   | Catalogs | each catalog your catalog and collection ads use | Advertise |

4. **Accounts → Instagram accounts → (your account) → Connected assets:** check that every ad account above is listed, and add it if not. Without this Meta refuses Instagram placements (error 1815199).

## 3. Create the key (2 min)

Do step 4 first if you can: copying the script files replaces your clipboard, and a copied token would be lost.

1. On the system user, click **Generate token**.
2. **App:** your launcher app. **Expiration:** Never.
3. Tick these permissions:
   - `ads_management`
   - `ads_read`
   - `business_management`
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_ads`
   - `catalog_management`

   `instagram_basic` isn't offered for a Marketing API app. Leave it out: the script works without it.
4. **Generate token**, then **Copy**. The token starts with `EAA`.
   - **Never paste it into a chat, Slack, a document or a sheet cell.** It goes straight into the script in step 5.
   - If you lose it, generate a new one.

## 4. Put the script in the sheet (5 min)

1. In the sheet: **Extensions → Apps Script**. An editor opens with a `Code.gs` file.
2. Select everything in `Code.gs` and replace it with the contents of `assets/apps-script/Code.gs`.
3. Click **+** next to "Files", choose **Script**, name it `Builders`, and replace its contents with `assets/apps-script/Builders.gs`.
4. Rename "Untitled project" (for example "Ad Launcher") and **save** (Cmd+S / Ctrl+S).
5. Close the editor tab and **reload the sheet**. An **Ad launcher** menu appears next to Help.

## 5. Connect the sheet to Meta (2 min)

1. **Ad launcher → Set Meta access…** Google asks for permission the first time:
   1. **Continue**, pick your account.
   2. "Google hasn't verified this app": **Advanced → Go to (project name) (unsafe)**. It is your own script, so this is expected.
   3. **Allow**. The script asks because it edits this sheet, reads the Drive visuals and connects to Meta.
   4. If nothing happens, click **Set Meta access…** again.

   If Google says your organisation blocks this, your Google Workspace admin has to allow Apps Script.
2. Paste the token and click **OK**. The token is stored in the script's **Script Properties**, never in a cell.
3. Leave the "App secret" box empty and click **OK** (fill it only if your Meta app requires an app secret proof).
4. It says "Connected as … (token ending …xxxx)".

## 6. Set up the sheet and fill Settings (5 min)

1. **Ad launcher → Set up the sheet.** It makes the tabs (Ads, Cards, Ad set map, Settings, Log, Requests, and the hidden Uploads and Rules) and the Settings rows with their defaults. It never overwrites a value you filled in, so you can run it again any time.
2. In **Settings**, fill in:
   - **Business ID:** your Meta Business ID (Business Settings → Business info). Needed to list product sets.
   - **Ad accounts to list:** the ad account IDs the launcher may use, separated by commas. Empty = every ad account the token can see.
   - **Markets:** the market codes your team writes in its campaign and ad set names, for example `NL, DE, UK`. The script recognises a market only by these codes, in capitals, as words of their own ("NL - Prospecting - Sales").
3. Run **Ad launcher → Set up the sheet** again. For each market it adds **Facebook Page {market}**, **All products {market}** and **Website {market}**, and the Market column gets its dropdown.

## 7. Refresh the lists (1 min)

1. **Ad launcher → Refresh lists from Meta.** The **Lists** tab fills with your ad accounts (with their time zones), ad sets, Pages, Instagram accounts and product sets. The dropdowns come from it.
2. Back in **Settings**, now with dropdowns, fill in:
   - **Facebook Page {market}** for each market, and **Default Facebook Page** for rows without a market;
   - **Default Instagram account**;
   - **All products {market}:** the product set a catalog or collection ad gets when nothing more specific fits;
   - **Website {market}:** the market's home page, for example `https://northwind.nl/`;
   - **Website events pixel** and **App events app** if your ads track them (empty = not ticked);
   - check the switches: **Multi-advertiser ads**, **Enhance CTA**, **Relevant comments** (On) and **Text improvements** (Off) start the way Meta accepted them on ads made through the API; **Carousel and Collection formats** On; **Creative enhancements** Off (Meta makes no visual changes); **Awareness dates** Rules. Change them to match how your team sets ads in Ads Manager.

   `references/sheet-columns.md` explains every setting.
3. Run **Refresh lists from Meta** again whenever campaigns, ad sets or product sets change, or after you change Markets or add a group in the Ad set map.

## 8. First test, in a test ad account (10 min)

The script only makes paused ads, so nothing runs until someone publishes it. Still, test first in a test ad account, or in a campaign that is switched off.

1. On **Ad set map**, add one row: your test **Ad account**, a **Market**, a **Group** (for example `Sales`) and an **Ad set** of a switched-off campaign. (Or put the ad set straight into the Ads row.)
2. On **Ads**, fill one row: a **Row ID**, tick **Launch**, the same account, market and group, an **Ad name** starting with `TEST - `, **Format** `Single image`, a **Primary text**, a **Headline**, a **Website URL** (`https://…`), and a **Feed visual** (a Drive link you can open).
3. **Ad launcher → Check ticked rows.** **Result** shows `OK` or exactly what's missing.
4. **Ad launcher → Create ticked ads (paused).** The row shows **Created (paused)** and **Meta ad ID** becomes a link.
5. Open the link and check the ad in Ads Manager. **Don't publish it.** Look at the preview in Feed and Stories, the texts, the link and the URL parameters.
6. **Ad launcher → Read example ads from Meta…** and paste the new ad's ID together with one of your own, well set-up ads. Their settings land side by side in the **Ad examples** tab (it only reads; nothing changes in Meta). Compare them, or ask Claude to.
7. Repeat for a video, a carousel (cards on the **Cards** tab) and a catalog ad (an ad set that promotes a product set).
8. Test dates once: give a row a **Start date** and **End date** (`2026-11-25`, `2026-11-30 18:00`). **Result** says when the ad will run.
9. Delete the test ads in Ads Manager when you are done. The script never deletes anything.

## 9. Go live with the team

1. Share the sheet with the people who create ads only, as **Editors**. Anyone who can edit it can create ads with the stored key.
2. Daily use: fill or paste the rows, tick **Launch**, run **Check ticked rows**, then **Create ticked ads (paused)**, then publish in Ads Manager.
3. Empty cells fill themselves when a row has its market: the ad set (the Ad set map, else the one live ad set whose campaign or ad set name has the market code and the group word), the Page, the Instagram account and the product set. The **Log** says what was filled and why. A cell that holds something is never changed.
4. A new Meta app has a low rate limit (about 5 ads per 5 minutes). A row that says **Waiting (Meta limit)**: run the menu again 5 minutes later. After a few weeks, request **Ads Management Standard Access** under the app's **App Review**.
5. To switch the launcher off: Business Settings → **System users** → your system user → revoke the token.

## 10. Requests from other tools (optional)

A dashboard, a script or an agent can ask the sheet to check or create ads without anyone opening it: it appends a line to the **Requests** tab (protocol in `references/sheet-columns.md`), and a timer in the sheet runs it within about a minute.

1. **Ad launcher → Requests from other tools… → Yes.**
2. Google asks for permission once more ("run when you are not present"). Allow it.
3. **Settings → Requests from other tools** now says `On:` with your address.

The timer runs under the name of whoever switched it on, with their access to the Drive visuals. If their access ends, someone else switches it on the same way. A request not picked up within 30 minutes is never run. Ads are still created paused. To switch it off, use the same menu item, or delete the trigger under **Extensions → Apps Script → Triggers**.

## 11. Campaigns that take no dates (Awareness, Traffic)

Meta takes start and end dates on ads only in sales and app campaigns (the script reads each campaign's objective at Refresh). In other campaigns:
- **Formats:** an ad set whose campaign objective is Awareness takes a Single image, a Video or a Carousel; a Collection or Catalog row is refused at Check, and a product set in the row is left out (no catalog items).
- **Dates:** right after making the ad, the sheet makes Meta **automated rules**: one that switches the ad on at the start and one that switches it off at the end, named `Ad launcher · on 23 Nov 2026 00:00 · …`. Ads that switch at the same moment share one rule. Meta checks rules every half hour, so the switch happens within about half an hour. Each rule acts only in the 3 hours after its moment, so pausing the ad by hand later isn't overruled. No end date = no off rule.
- **If Meta refuses a rule,** the ad is still made (paused) and the row says which rule failed. Tick the row and **Create** again: only the missing rule is made, never a second ad.
- **Clean-up:** an ad account holds at most 250 rules. A day after a rule's moment the sheet deletes it (at every Create, and once a day from the requests timer). It only deletes rules listed in its hidden Rules tab.
- **Settings → Awareness dates = Off** makes no rules; the row says when to switch the ad on and off by hand.
- An Awareness **carousel's See more URL** is Settings → Website {market} (else the row's own site), whatever page the row names; each card keeps its own link.

## Good to know

- **A visual used by several rows** is uploaded once per ad account.
- **Videos:** a video Meta is still processing shows **Waiting for video**: run the menu again a few minutes later. A GIF in a Video row goes up as a video, as in Ads Manager. Videos over 45 MB need a smaller export.
- **Long runs:** Google stops a run after 6 minutes. The script stops itself at about 5 and says how many rows are left; a stopped run's ad is found, not made twice.
- **Older Advantage+ shopping campaigns:** Meta may refuse new ads in them through the API. The row warns you.
- **URL parameters** go to Meta starting with `?`, as Ads Manager writes them. Type them with or without the `?`.
- **Launch checkbox:** only rows that hold an ad have one. Don't add checkboxes to the whole column with Insert → Checkbox: every empty row would then hold FALSE, and rows other tools append would land on row 1001. **Set up the sheet** or **Refresh lists** cleans that up.
- **Updating the script:** paste both files again (step 4), save, reload the sheet, then run **Set up the sheet** and **Refresh lists from Meta** once. Rows, the key and the settings stay.
