# Troubleshooting

Start every diagnosis by **reading, not guessing**:
- the row's Status and Result (Ads tab);
- the request's line (Requests tab);
- the last lines of the Log tab;
- whether the sheet runs the newest script (a fix that is waiting to be pasted isn't live).

All of these are plain Sheets reads. Never "test" by creating an ad.

## In the sheet

| What you see | Why | What to do |
|---|---|---|
| Ad account cell red: "Invalid: Input must fall within specified range" | A tool wrote the bare account number; the dropdown only knows "123… - Account name". Cosmetic: the script reads both | Click anywhere in the row (or Check, or Create): the sheet writes the label. A resend writes the bare number again; that's expected |
| Launch shows the text TRUE, no checkbox, dropdowns list everything | The row was written through the Sheets API, which fires no onEdit | Click in the row: it gets its checkbox, label and filled cells |
| A sent row lands far down (e.g. row 1001) | Someone put checkboxes down the whole Launch column. Sheets stores FALSE in each, which counts as data for the next append | Never add checkboxes to a whole column. Run **Set up the sheet** or **Refresh lists from Meta**: they remove FALSE-only rows |
| `Error`: "No ad set for {market} {group}: pick one in this row or in the Ad set map." | No map row and no unique live ad set matched (campaign renamed, new campaign not in Lists yet), or the row has no market or group | **Refresh lists from Meta**, then click the row; or fill the Ad set map; or pick the ad set by hand |
| Warning: "Ad set … isn't in the lists" | Lists older than the ad set | Refresh lists |
| Warning: the ad set "seems to be for" another market or group | Names disagree with the row | Look before you create; it's a warning, not a block |
| `Error`: awareness ads must be a Single image, a Video or a Carousel | A Collection or Catalog row in an awareness ad set | Change the format or the ad set |
| `Error`: "Pick the product set." | A Collection, Catalog or Video-with-items row without a set, and nothing to fill it from | Pick one, or fill "All products {market}" in Settings |
| `Error`: the product set is in another catalog than the ad set's | Catalog ad set + a set from another catalog | Pick a set from the ad set's catalog |
| `Error`: "Refresh the lists from Meta, so the dates use the ad account's time zone." | Lists has no Time zone column yet | Refresh lists |
| Warning: "Start date is in the past: the ad starts when you publish it." | The start has already passed, so it's left out (for awareness: no on rule) | Fine; tell the team to switch it on |
| `Error`: "End date is in the past." / "End date must be after the start date." | | Fix the dates where they come from (the calling tool, or the row) |
| Warning about an older Advantage+ shopping campaign | The campaign is the legacy `AUTOMATED_SHOPPING_ADS` type | Meta may refuse API ads there: migrate it to Advantage+ sales, or upload by hand |
| `Error`: the ad set uses dynamic creative, which can't take a separate Stories version | Dynamic-creative ad set + a story visual | Clear the story visual, or pick another ad set |
| `Waiting (Meta limit)` | A new Meta app starts on a limited tier (about 5 ads per 5 minutes) | Wait 5 minutes and run again; a timer batch carries on by itself. Long term: request **Ads Management Standard Access** in App Review |
| `Waiting for video` | Meta is still processing the upload (over 90 s) | Run Create again in a few minutes |
| "… is over 45 MB" / "over 30 MB, Meta's image limit" | Too big for the API path | Export a smaller file, or upload that one in Ads Manager |
| "Can't open Drive file …" | The person running (or whoever switched the timer on) can't open the visual | Share the folder with them, or have someone with access run it |
| `Creating…` stuck after a stopped run | The run hit Google's 6-minute limit mid-ad | Create again. The sheet first looks in the ad set for an ad with that exact name, and only makes one if none exists. Check leaves "Creating…" rows alone on purpose |
| "Ad … made (paused), but the on rule failed: …" | Meta refused the awareness rule | Tick the row and Create again: only the missing rule is made, never a second ad. If it keeps failing, set Awareness dates to Off and switch the ad on by hand |

## Meta error codes in the Result

The Result shows Meta's own title and message, the blamed fields in `[ ]`, `(code N/subcode, trace …)` and a hint. Quote it to the user as is.

| Code | Meaning | Fix (the user does it; never ask for the token in chat) |
|---|---|---|
| 190 | Access token expired or revoked; typical when a person's own user token was used | **Set Meta access…** with a fresh token. The lasting fix is a system-user token (`setup.md`) |
| 200, 10, 294 | A permission or an asset is missing (ad account, Page, catalog) | Check the system user's assigned assets and the token's permissions |
| 1885183 | The Meta app is still in Development mode | Switch the app to Live |
| 1815199 | The Instagram account isn't connected to the ad account | Business Settings → Instagram accounts → the account → Connected assets: add the ad account |
| 2238100 "Carousel forced delivery mode is only accepted for Instagram story only placement" | The creative had `portrait_customizations.carousel_delivery_mode: "fixed_num_cards"` | The bundled code no longer sends it. If it comes back, the sheet runs an old Builders.gs: paste the current one |
| 100 / 33 on a rule | The rule no longer exists in Meta | Handled automatically: marked deleted, a new rule is made |
| Anything blaming `ad_formats`, `format_transformation_spec` or `pe_carousel` | Meta refuses the display formats | Settings → Carousel and Collection formats = Off, create again, then switch the formats on in Ads Manager |
| Anything about `creative_features_spec` / `degrees_of_freedom` | A switch name Meta doesn't know (Meta renames them) | Settings → Creative enhancements = "Meta default" |
| Anything about `tracking_specs` | App events refused | Empty Settings → App events app, create again, and tick App events in Ads Manager |

## Requests (a calling tool)

| What you see | Why | What to do |
|---|---|---|
| The tool says the sheet can't take requests yet | No Requests tab, or no "Requests from other tools" row in Settings | Paste the current script, **Set up the sheet**, then switch requests on |
| The tool says the sheet isn't taking requests | Settings says Off | **Ad launcher → Requests from other tools…** → Yes. Google asks once to "run when you are not present" |
| A request stays `Waiting`, then the tool withdraws it | The timer isn't running: switched off, the person who switched it on lost access, or the trigger was deleted | Settings shows `On: <who>`; Extensions → Apps Script → Triggers shows `runRequests`. Someone with access switches it on under their own name |
| `Expired` "Not picked up within 30 minutes: ask again." | The request waited too long. The sheet never runs a stale request, so no ad appears long after someone asked | Ask again |
| `Expired` "Stopped: no new ad for 30 minutes …" | A Create batch made no progress (a video still processing, or Meta's limit) | Read the rows' Results, then ask again later |
| A batch reports errors, but the ads exist | Someone fixed the rows and created them from the sheet's own menu | Clear the tool's batch (see `connect-a-tool.md`) |

## Stale data and versions

- **The Lists tab is days old.** Before you say a product set, ad set or Page doesn't exist, ask for **Refresh lists from Meta**, or read Meta directly by catalog ID if a Meta connector is available (a catalog read is not an ad-account call).
- **A fix in local files isn't live until pasted.** Ask the user, or look in the Log for a behaviour only the new code has.
