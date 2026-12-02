# Ad launcher sheet: tabs, columns and settings

Every tab the script uses, what each column takes, and what the script writes itself. Column headers are matched by name, ignoring case and extra spaces, so a team can reorder columns or add its own (the script ignores unknown headers). **Set up the sheet** adds any missing column at the end of a tab and never removes or renames one.

| Tab | Made by | Visible | What it is |
|---|---|---|---|
| Ads | Set up | yes | One row per ad to create |
| Cards | Set up | yes | The cards of carousel rows |
| Ad set map | Set up | yes | Which ad set (and product set) an account + market + group goes to |
| Settings | Set up | yes | Two columns, Setting and Value |
| Log | Set up | yes | Everything the script did |
| Requests | Set up | yes | Check/Create requests from other tools |
| Uploads | Set up | hidden | Drive files already uploaded to each ad account |
| Rules | Set up | hidden | The Meta automated rules the sheet made |
| Lists | Refresh lists from Meta | yes | Ad accounts, ad sets, Pages, Instagram accounts, product sets |
| Choices | Refresh lists / Set up | hidden | One dropdown list per account × market × group |
| Ad examples | Read example ads from Meta… | yes | Settings of existing ads, read only |

## Ads

A row is created only when **Launch** is ticked and **Meta ad ID** is empty. Required for a row to count as an ad: a Row ID or an Ad name.

| Column | Takes | Filled by the script? |
|---|---|---|
| Row ID | Any unique text. The Cards tab and the Requests tab refer to rows by it. | No |
| Launch | Checkbox. Tick to include the row in Check and Create. Only rows that hold something get a checkbox, so an empty row has no FALSE in it and rows appended by other tools land right under the last ad. | Unticked after the ad is made |
| Status | Other tools may write `Ready`. | Yes: `Checked`, `Error`, `Creating…`, `Waiting for video`, `Waiting (Meta limit)`, `Created (paused)` |
| Result | — | Yes: what Check found (errors, then warnings, then when the ad will run), or what Create did, or Meta's own error text |
| Meta ad ID | Leave empty. Any value means the ad exists and the row is never created again. | Yes: `=HYPERLINK(Ads Manager link, ad ID)` |
| Ad account | Dropdown from Lists (`id - name`). A bare number or `act_123…` also works: the script rewrites it to the dropdown's wording. | Rewrites a bare number |
| Ad set | Dropdown narrowed to the row's account, market and group. Empty = filled in (see below). | Fills an empty cell |
| Market | One of Settings → Markets (dropdown). | No |
| Group | Free text; the dropdown suggests Sales, Awareness, Catalog, Other plus every group the Ad set map uses. `Other` or empty = any ad set. | No |
| Ad name | Required. The creative gets the first 100 characters, the ad the first 400. | No |
| Format | `Single image`, `Carousel`, `Video`, `Catalog` or `Collection` (dropdown). Also read: "static"/"banner"/"image" = Single image, "dpa"/"dynamic" = Catalog. | No |
| Facebook Page | Dropdown from Lists. Empty = Settings → Facebook Page {market}, else Default Facebook Page. Required. | Fills an empty cell |
| Instagram account | Dropdown from Lists. Empty = Settings → Default Instagram account. Without one the ad runs with the Page's name on Instagram (a warning). | Fills an empty cell |
| Primary text | The ad's message. Empty gives a warning. | No |
| Headline | Over 40 characters gives a warning (not for Catalog). Catalog ads default to `{{product.name}}`. | No |
| Description | Optional. | No |
| Website URL | `https://…`. Required except for Catalog rows. UTMs pasted on the URL move to URL parameters when that cell is empty. | No |
| URL parameters | UTMs, with or without the leading `?`. Meta gets exactly one leading `?`. | No |
| Call to action | `SHOP_NOW` (default when empty), `LEARN_MORE`, `GET_OFFER`, `ORDER_NOW`, `BUY_NOW`, `SIGN_UP`, `NO_BUTTON`. | No |
| Feed visual (1:1 or 4:5) | Drive link or file ID. Required for Single image, Video and Collection. Images: png/jpg/gif/webp up to 30 MB. Videos (and GIFs in Video rows): up to 45 MB. | No |
| Story visual (9:16) | Optional Drive link. With it, one ad carries both versions: the 9:16 one in Stories, Reels, Instagram search and Audience Network, the feed one everywhere else. Not allowed in a dynamic-creative ad set. | No |
| Product set | Dropdown of the market's product sets. Required for Catalog and Collection; on a Video it adds catalog items. Ignored in Awareness ad sets. | Fills an empty cell (Catalog, Collection, Video rows) |
| Source | Free text for the tool or person that wrote the row. Not read by the script. | No |
| Sent by | Free text. Not read by the script. | No |
| Last update | — | Yes: time of the script's last write to the row |
| Start date | `2026-11-20`, `2026-11-20 09:00`, `2026-11-20T09:00` or a date cell, in the **ad account's** time zone. Empty = none. A start in the past is left out with a note. | No |
| End date | Same forms. Without a time it runs until 23:59. Must be after the start and in the future. | No |

**Formats.** Single image = one image (`link_data`). Video = one video, its thumbnail is the video's preferred frame saved as an ad image. Carousel = 2 to 10 cards from the Cards tab, kept in order, no Meta end card. Catalog = dynamic product ad from the product set. Collection = the feed image or video with the product set's items under it ("Add catalog items").

**Filled in for you** (when the sheet opens, on a click in a row, on an edit, at Refresh, Check and Create; only empty cells, only rows with a market and a Row ID or Ad name and no Meta ad ID; the Log says what came from where):
- **Ad set:** exactly one Ad set map row for the account + market + group; else the live (ACTIVE) ad set of that account whose campaign or ad set name has the market code and the group word, when all such ad sets are in one campaign (the newest of them is taken; the Log says "auto-picked"). Live ad sets in several campaigns, an `Other` or empty group, or a market not in Settings → Markets: left empty, and Check says why.
- **Facebook Page / Instagram account:** from Settings.
- **Product set** (Catalog, Collection, Video; never when the ad set's campaign objective is Awareness): a product set whose name, without market codes and the words all/product(s)/prospecting/retargeting/items, is a word or phrase of the ad name (longest match wins, then the one with the most products; sets with no products are skipped); else the Ad set map's product set; else Settings → All products {market}.

**Changing a row's account, market or group** empties an Ad set or Product set that no longer fits its new list (and a Page that belongs to another market), then fills the empty cells again. Cells changed in the same edit (a pasted row) are left alone.

## Cards

| Column | Takes |
|---|---|
| Row ID | The Row ID of the carousel's row in Ads. |
| Card | Order number (1, 2, 3 …). Cards are sent in this order. |
| Visual | Drive link of an image, a video or a GIF (a GIF goes up as a video). |
| Headline | The card's headline. |
| Description | Optional. |
| Website URL | The card's link. Empty = the row's Website URL (in an Awareness carousel: the market's home page). The row's URL parameters apply to every card. |

## Ad set map

| Column | Takes |
|---|---|
| Ad account | Dropdown from Lists. |
| Market | One of Settings → Markets. |
| Group | Free text. Every group used here joins the Group dropdown and gets its own ad set lists at the next Refresh. |
| Ad set | Dropdown narrowed like the Ads tab. Optional: a row without an ad set only adds its group to the list. |
| Product set | Optional. Fills the Product set of Collection, Catalog and Video rows that go to this ad set. |

Exactly one row per account + market + group decides. Two rows naming different ad sets decide nothing: Check says "2 Ad set map rows for NL Sales name different ad sets". A map row whose ad set the Lists put in another ad account is ignored by the auto-fill (Check flags it). A row that names its own ad set still takes the Product set of a map row with that same ad set.

## Settings

Set up adds every missing row with its default and never changes a value that is there. Values are read trimmed.

| Setting | Default | Meaning |
|---|---|---|
| API version | `v26.0` | Marketing API version. Change it when Meta retires this one (about two years after release). |
| Business ID | empty | The Business that owns the catalogs. Needed to list product sets. |
| Ad accounts to list | empty | Ad account IDs separated by commas or spaces. Empty = every ad account the token can see. |
| Markets | empty | The team's market codes, e.g. `NL, DE, UK` (2 to 4 letters, any separator). The script reads markets from campaign and ad set names by these codes, written in capitals as words of their own (`GB` counts as `UK` when `UK` is listed). After changing it, run **Set up the sheet** (adds the market rows and the Market dropdown) and **Refresh lists** (rebuilds the dropdown lists). |
| Default Facebook Page | empty | Page for rows whose market has no Page row. Dropdown from Lists. |
| Default Instagram account | empty | Instagram account for every row without one. Dropdown from Lists. |
| Creative enhancements | `Off` | `Off`: Meta's automatic creative changes (templates, touch-ups, animation, translation …) are opted out, and the four switches below apply. `Meta default`: no switch is sent at all and Meta decides. |
| Multi-advertiser ads | `On` | On/Off. |
| Enhance CTA | `On` | On/Off. |
| Relevant comments | `On` | On/Off. |
| Text improvements | `Off` | On/Off. |
| Carousel and Collection formats | `On` | On: catalog items may show as a carousel or collection, and a carousel as single media or a collection (Ads Manager: Format display options). If Meta refuses an ad over these, set Off and switch them on in Ads Manager. |
| Website events pixel | empty | Pixel ID every new ad tracks (Ads Manager: Tracking). Empty = not ticked. |
| App events app | empty | App ID for app events. Empty = not ticked. |
| Awareness dates | `Rules` | For campaigns that take no dates on their ads (Awareness, Traffic): `Rules` makes Meta automated rules that switch the ad on and off; `Off` makes none and the row says when to switch it by hand. |
| Requests from other tools | `Off` | Written by **Requests from other tools…**: `Off` or `On: who@…`. |
| Facebook Page {M} | empty | Added for each market M in Markets. That market's Page. |
| All products {M} | empty | Added for each market. The product set used when nothing more specific fits (must be in Lists, with products). |
| Website {M} | empty | Added for each market. The market's home page, e.g. `https://northwind.nl/`. Used as an Awareness carousel's See more URL, and for the ad's conversion domain when the row has no link. |

## Requests (other tools ask for Check or Create)

A dashboard, script or agent can't press the menu. It appends a line here; a timer in the sheet runs waiting lines once a minute and writes the outcome into the same line. The timer runs only after someone chooses **Ad launcher → Requests from other tools… → Yes** (it runs under that person's Google account and Drive access).

| Column | Written by | Takes |
|---|---|---|
| Request ID | the tool | Any unique text. |
| Asked | the tool, then the sheet | The moment of the request as ISO text (`2026-11-19T10:05:00.000Z`) or a date cell. The sheet moves it forward while a long Create makes progress. |
| Asked by | the tool | A name for the Log. Empty = "another tool". |
| Action | the tool | `Check` or `Create`. |
| Row IDs | the tool | Row IDs from the Ads tab, separated by commas, spaces, semicolons or new lines. |
| Status | the tool writes `Waiting`; then the sheet | `Waiting` → `Running` → `Done`, `Error` or `Expired` (or back to `Waiting` while a Create carries on). |
| Result | the sheet | Check: "2 of 2 rows are ready." Create: "2 created (paused), 1 with errors." While carrying on: "Still creating: 1 of 4 created (paused) so far …". Or the reason for Error/Expired. |
| Finished | the sheet | When it ended. |
| Rows left | the sheet | The rows a Create still has to do; the next minute's run takes them. |

Rules of the protocol:
- Only lines whose Status is `Waiting` are picked up. Only **ticked** Ads rows without a Meta ad ID are checked or created, so the tool must also tick Launch on its rows. A row still `Creating…` is left alone by Check.
- A request whose Asked is more than **30 minutes** old ends as `Expired` ("Not picked up within 30 minutes: ask again."). A Create that carries on expires after 30 minutes without a new ad.
- Unknown action, no Row IDs, or no readable Asked time: `Error` with the reason.
- New requests run before batches that carry on. One run starts no new request after 3.5 minutes and stops creating at about 5 minutes (Google stops a run at 6).
- If ads are being created from the menu at that moment, the request waits for the next minute.
- The tab keeps its last 200 lines: once there are 250 or more, older ones go when none of them is still waiting or running.
- The same timer tidies the sheet's own rules once a day (below).

## Rules (hidden)

One line per ad and rule the sheet made for an ad's dates (campaigns without ad dates): Rule ID, Ad account, Ad ID, Row ID, Ad name, Kind (`on`/`off`), When, From (epoch), To (epoch), Made, Deleted. Every ad that switches on (or off) at the same moment in the same account shares one Meta rule named `Ad launcher · on 23 Nov 2026 00:00 · 3 ads`. A rule acts only in the 3 hours after its moment and is checked every half hour. A day after that window the sheet deletes the rule in Meta and fills Deleted. It changes or deletes only rules listed here, never anyone else's rules and never an ad.

## Log

Time, Who (the Google account running it), Row ID, What, Result. What is one of: `Create`, `Rule`, `Filled`, `Request`, `Requests`, `Refresh lists`, `Set Meta access`, `Read example ads`, `Tidy rules`, `Merge rules`, `Fill empty cells`.

## Uploads (hidden)

Drive file, Ad account, Kind (`image`/`video`), Image hash / video ID, Uploaded. A visual is uploaded once per ad account and reused. Video thumbnails are stored as `thumb:{video id}`.

## Lists and Choices

**Lists** is rewritten by **Refresh lists from Meta**: blocks side by side, each with its own header: Ad accounts (+ Time zone), Ad sets (+ Account, Campaign, Status, Catalog, Product set, Campaign type, Dynamic creative, Objective; only ACTIVE, PAUSED, CAMPAIGN_PAUSED, IN_PROCESS and WITH_ISSUES ad sets), Facebook Pages, Instagram accounts, Product sets (+ Catalog, Catalog name, Products). Don't edit it by hand.

**Choices** (hidden) holds one dropdown list per ad account × market × group (`Ad set|account|market|group`, an empty part = any) and one per market's product sets (`Product set|market`). An ad set list narrows by account always, then by market and group unless that leaves nothing; active ad sets come first. A market's product sets are those of catalogs whose name has the market code, else every product set.

## Ad examples

Filled by **Read example ads from Meta…** (only GET calls): Ad ID or link, Read, Ad name, Status, Campaign, Ad set, Kind (a guess), Ad, Creative, object_story_spec, asset_feed_spec, degrees_of_freedom_spec, Instant Experience, Note, Rules (the automated rules that switch the ad). Tokens and partnership ad codes are replaced by `(hidden)`. Leave the prompt empty to read the listed ads again.
