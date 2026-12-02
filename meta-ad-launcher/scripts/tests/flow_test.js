/* Meta ad launcher: the whole flow on fake Sheets/Drive/Meta, for a fictional company (Northwind Outlet, invented IDs).
   Run with gas_mock.js before this file. */
var NL = "100000000000011", TESTS = "100000000000012", NL_LABEL = NL + " - Northwind NL";
var PIXEL = "100000000000041", APP = "100000000000042";
var STATE = { ads: {}, nextId: 1000, videoPolls: 0, failCreative: null, existingAds: {} };
META.handle = function (method, path, p, call) {
  if (method === "GET" && path === "me") return { body: { id: "100000000000091", name: "Northwind Ad Launcher" } };
  if (path === "me/adaccounts") return { body: { data: [{ id: "act_" + NL, account_id: NL, name: "Northwind NL", account_status: 1 }, { id: "act_" + TESTS, account_id: TESTS, name: "Northwind Tests", account_status: 1 }, { id: "act_1", account_id: "100000000000013", name: "Northwind PL" }] } };
  if (path === "act_" + NL + "/adsets") return { body: { data: [
    { id: "200000000000001", name: "NL - Sales - WK40", effective_status: "ACTIVE", campaign: { name: "NL - Prospecting - Sales" }, promoted_object: { pixel_id: PIXEL, custom_event_type: "PURCHASE" } },
    { id: "200000000000002", name: "DE - Awareness - Broad", effective_status: "ACTIVE", campaign: { name: "DE - Awareness", objective: "OUTCOME_AWARENESS" } },
    { id: "200000000000003", name: "NL - Catalog - Broad", effective_status: "ACTIVE", campaign: { name: "NL - Prospecting - Catalog" }, promoted_object: { product_set_id: "100000000000061", product_catalog_id: "100000000000051" } }],
    paging: { next: "https://graph.facebook.com/v23.0/act_" + NL + "/adsets?after=abc&access_token=SECRET" } } };
  if (path === "act_" + TESTS + "/adsets") return { body: { data: [{ id: "200000000000009", name: "Test - ad set", effective_status: "PAUSED", campaign: { name: "Launcher test" } }] } };
  if (path === "me/accounts") return { body: { data: [{ id: "100000000000023", name: "Northwind", instagram_business_account: { id: "100000000000031", username: "northwind" } }] } };
  if (path === "100000000000001/owned_product_catalogs") return { body: { data: [{ id: "100000000000051", name: "Global catalog" }] } };
  if (path === "100000000000051/product_sets") return { body: { data: [{ id: "100000000000061", name: "All products", product_count: 41000 }] } };
  if (/\/adimages$/.test(path)) { var h = "hash" + (STATE.nextId++); return { body: { images: { bytes: { hash: h, url: "https://scontent/x.jpg" } } } }; }
  if (/\/advideos$/.test(path)) return { body: { id: "vid" + (STATE.nextId++) } };
  if (/^vid\d+$/.test(path)) { STATE.videoPolls++; return { body: { status: { video_status: STATE.videoReady ? "ready" : "processing" } } }; }
  if (/^vid\d+\/thumbnails$/.test(path)) return { body: { data: [{ uri: "https://scontent/thumb1.jpg", is_preferred: false }, { uri: "https://scontent/thumb2.jpg", is_preferred: true }] } };
  if (/\/adcreatives$/.test(path)) {
    if (STATE.failCreative) return { code: 400, body: { error: STATE.failCreative } };
    if (STATE.limitAfter != null && STATE.limitAfter-- <= 0) return { code: 400, body: { error: { message: "User request limit reached", code: 17, error_subcode: 2446079 } } };
    return { body: { id: "cr" + (STATE.nextId++) } };
  }
  if (/\/ads$/.test(path) && method === "POST") { var id = "ad" + (STATE.nextId++); STATE.ads[id] = p; return { body: { id: id } }; }
  if (/^\d+\/ads$/.test(path) && method === "GET") return { body: { data: STATE.existingAds[path.split("/")[0]] || [] } };
  return null;
};
/* paging: the "next" URL is called as a full URL; route it */
var __handle = META.handle;
META.handle = function (method, path, p, call) { if (p && p.after === "abc") return { body: { data: [{ id: "200000000000004", name: "NL - Value - WK40", effective_status: "ACTIVE", campaign: { name: "NL - Prospecting - Value" } }] } }; return __handle(method, path, p, call); };
function settingRow(name) { return tab("Settings").rows().map(function (r) { return r[0]; }).indexOf(name) + 1; }
function setSetting(name, value) { tab("Settings").set(settingRow(name), 2, value); }
function settingNow(name) { var hit = tab("Settings").rows().filter(function (r) { return r[0] === name; })[0]; return hit ? hit[1] : undefined; }

section("set up and connect");
setupSheet();
ok("tabs made, Sheet1 removed, Uploads and Rules hidden", SS.sheets.map(function (s) { return s.name + (s.hidden ? " (hidden)" : ""); }), ["Ads", "Cards", "Ad set map", "Uploads (hidden)", "Log", "Requests", "Rules (hidden)", "Settings"]);
ok("Settings: the generic defaults, no company in them; no market yet, so no market rows, and Set up says what's next", [tab("Settings").rows().map(function (r) { return r.join(" = "); }), SS.toasts.pop()],
  [["Setting = Value", "API version = v26.0", "Business ID = ", "Ad accounts to list = ", "Markets = ", "Default Facebook Page = ", "Default Instagram account = ", "Creative enhancements = Off", "Multi-advertiser ads = On", "Enhance CTA = On",
    "Relevant comments = On", "Text improvements = Off", "Carousel and Collection formats = On", "Website events pixel = ", "App events app = ", "Awareness dates = Rules", "Requests from other tools = Off"],
   "Sheet ready. Next: fill Settings → Markets and run Set up the sheet again."]);
ok("Ads headers in order, with Group", [tab("Ads").rows()[0], tab("Ads").rows()[0][8], tab("Ad set map").rows()[0]], [ADS_COLS.map(function (c) { return c[1]; }), "Group", ["Ad account", "Market", "Group", "Ad set", "Product set"]]);
ok("an empty sheet has no Launch checkboxes yet (each would hold FALSE, and that counts as data); Format is a dropdown; Market has none without markets", [!!tab("Ads").checkCols[2], tab("Ads").getLastRow(), (tab("Ads").rules["11:2"] || {}).list, tab("Ads").rules["8:2"]], [false, 1, FORMAT_NAMES, undefined]);
setSetting("Markets", "NL, DE, BE, UK, FR");
setSetting("Business ID", "100000000000001");
setSetting("Ad accounts to list", TESTS + ", " + NL);
setSetting("Website events pixel", PIXEL);
setSetting("App events app", APP);
setupSheet();
var MARKET_ROWS = ["NL", "DE", "BE", "UK", "FR"].map(function (m) { return ["Facebook Page " + m, "All products " + m, "Website " + m]; }).reduce(function (a, b) { return a.concat(b); }, []);
ok("with Markets filled in, Set up again adds a Page, an all-products set and a website row per market, empty; what was filled stays", [tab("Settings").rows().slice(17).map(function (r) { return r[0] + "=" + r[1]; }), settingNow("Business ID"), settingNow("Markets"), settingNow("Website events pixel"), SS.toasts.pop()],
  [MARKET_ROWS.map(function (n) { return n + "="; }), "100000000000001", "NL, DE, BE, UK, FR", PIXEL, "Sheet ready. Next: Ad launcher → Set Meta access."]);
ok("the Market column offers the team's markets, in the Ads tab and the Ad set map", [(tab("Ads").rules["8:2"] || {}).list, (tab("Ad set map").rules["2:2"] || {}).list], [["NL", "DE", "BE", "UK", "FR"], ["NL", "DE", "BE", "UK", "FR"]]);
setSetting("Facebook Page NL", "100000000000021 - Northwind");
setSetting("Facebook Page DE", "100000000000022 - Northwind");
setSetting("Facebook Page FR", "100000000000023 - Northwind");
setSetting("Facebook Page BE", "100000000000024 - Northwind");
setSetting("Facebook Page UK", "100000000000021 - Northwind");
setSetting("Website NL", "https://www.northwind.nl");
setSetting("Website DE", "https://northwind.de");
setSetting("Markets", "NL, DE, BE, UK, FR, ES");
var ROWS_BEFORE = tab("Settings").getLastRow();
setupSheet(); SS.toasts.pop();
ok("Set up a third time: only the new market's rows are added, a filled market row keeps its value", [tab("Settings").getLastRow() - ROWS_BEFORE, tab("Settings").rows().slice(-3).map(function (r) { return r[0]; }), settingNow("Facebook Page NL"), settingNow("Website NL"), tab("Settings").rows().filter(function (r) { return r[0] === "Facebook Page NL"; }).length],
  [3, ["Facebook Page ES", "All products ES", "Website ES"], "100000000000021 - Northwind", "https://www.northwind.nl", 1]);
setSetting("Markets", "NL, DE, BE, UK, FR");
setupSheet(); SS.toasts.pop();
UI.prompts = ["not-a-token"]; setMetaAccess();
ok("a wrong paste is refused, nothing stored", [UI.alerts.pop(), PROPS.META_TOKEN], ["That doesn't look like a Meta access token (it starts with EAA).", undefined]);
UI.prompts = ["EAAB" + "x".repeat(40) + "WXYZ", ""]; setMetaAccess();
ok("connected: only the last 4 characters shown", UI.alerts.pop(), "Connected as Northwind Ad Launcher (token ending …WXYZ). Next: Ad launcher → Refresh lists from Meta.");
ok("token in the hidden settings, never in a cell", [!!PROPS.META_TOKEN, JSON.stringify(SS.sheets.map(function (s) { return s.cells; })).indexOf("EAAB") < 0], [true, true]);

section("lists");
refreshLists();
var L = tab("Lists").rows();
ok("only the accounts in Settings", L.slice(1).map(function (r) { return r[0]; }).filter(function (x) { return /^\d+ - Northwind (NL|Tests|PL)$/.test(x); }), [NL_LABEL, TESTS + " - Northwind Tests"]);
var adsetCol = L[0].indexOf("Ad sets");
ok("ad sets from both pages of Meta's answer", L.slice(1).map(function (r) { return r[adsetCol]; }).filter(Boolean), ["200000000000001 - NL - Sales - WK40", "200000000000002 - DE - Awareness - Broad", "200000000000003 - NL - Catalog - Broad", "200000000000004 - NL - Value - WK40", "200000000000009 - Test - ad set"]);
ok("the paging URL's own token is dropped (sent once, in the params)", callsTo("act_" + NL + "/adsets").every(function (c) { return (c.params.access_token || "").indexOf("SECRET") < 0; }), true);
ok("catalog ad set keeps its product set", L.slice(1).filter(function (r) { return /Catalog/.test(r[adsetCol]); }).map(function (r) { return [r[adsetCol + 4], r[adsetCol + 5]]; })[0], ["100000000000051", "100000000000061"]);
var lk = lookups_();
ok("lookups read back, with the team's markets", [Object.keys(lk.adsets).length, lk.adsets["200000000000003"].catalog, lk.productSets["100000000000061"].catalog, lk.markets, lk.adsets["200000000000002"].objective], [5, "100000000000051", "100000000000051", ["NL", "DE", "BE", "UK", "FR"], "OUTCOME_AWARENESS"]);
ok("ad set dropdown points at the Lists column", !!(tab("Ads").rules["7:2"] || {}).range, true);

section("lists without instagram_basic");
var __lists = META.handle, NO_PERM = { code: 400, body: { error: { message: "(#10) Application does not have permission for this action", code: 10 } } };
META.handle = function (method, path, p, call) {
  if (path === "me/accounts" && /username/.test(p.fields || "")) return NO_PERM;
  if (path === "me/accounts" && /instagram/.test(p.fields || "")) return { body: { data: [{ id: "100000000000023", name: "Northwind", instagram_business_account: { id: "100000000000031" } }] } };
  return __lists(method, path, p, call);
};
refreshLists();
var L2 = tab("Lists").rows(), pgCol = L2[0].indexOf("Facebook Pages"), igCol = L2[0].indexOf("Instagram accounts");
ok("username refused: the refresh still runs, Instagram listed by id", [L2[1][pgCol], L2[1][igCol]], ["100000000000023 - Northwind", "100000000000031 - Instagram of Northwind"]);
META.handle = function (method, path, p, call) {
  if (path === "me/accounts") return /instagram/.test(p.fields || "") ? NO_PERM : { body: { data: [{ id: "100000000000023", name: "Northwind" }] } };
  return __lists(method, path, p, call);
};
refreshLists();
L2 = tab("Lists").rows();
ok("Instagram field refused too: Pages and ad sets still listed, Instagram empty", [L2[1][pgCol], L2[1][igCol] || "", L2.slice(1).filter(function (r) { return r[adsetCol]; }).length], ["100000000000023 - Northwind", "", 5]);
META.handle = __lists;
refreshLists();

section("create");
setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "NL", group: "Sales", adset: "200000000000001 - NL - Sales - WK40" });
setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "NL", group: "Value", adset: "200000000000004 - NL - Value - WK40" });
setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "DE", group: "Awareness", adset: "200000000000002 - DE - Awareness - Broad" });
setSetting("Default Facebook Page", "100000000000023 - Northwind");
setSetting("Default Instagram account", "100000000000031 - @northwind");
var FEED = "https://drive.google.com/file/d/1FeedNorthwindAAAAAAAAAAAAA/view", STORY = "https://drive.google.com/file/d/1StoryNorthwindAAAAAAAAAAAA/view";
DRIVE["1FeedNorthwindAAAAAAAAAAAAA"] = { mime: "image/png", name: "1x1 NL.png" };
DRIVE["1StoryNorthwindAAAAAAAAAAAA"] = { mime: "image/png", name: "9x16 NL.png" };
["1", "2", "3"].forEach(function (n) { DRIVE["1CardNorthwindAAAAAAAAAAAA" + n] = { mime: "image/png", name: "1x1 DE_" + n + ".png" }; });
var common = { launch: true, status: "Ready", account: NL_LABEL, body: "Fjord Wear is nieuw bij Northwind.", title: "Tot 60%", desc: "Jouw outlet", url: "https://www.northwind.nl/merken/fjord-wear", params: "utm_source=facebook&utm_medium=paid", feed: FEED, story: STORY, format: "Single image" };
var rSales = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-501-NL-Sales", market: "NL", group: "Sales", name: "NL - NewBrand - FjordWear - Static - WK44" }));
var rVal = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-501-NL-Value", market: "NL", group: "Value", name: "NL - NewBrand - FjordWear - Static - WK44 " }));
var rCar = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-502-DE-Awareness", market: "DE", group: "Awareness", format: "Carousel", name: "DE - Campaign - NewBrands - Carousel - WK44", url: "https://www.northwind.de/", feed: "", story: "", desc: "Dein Outlet", body: "Neue Marken bei Northwind." }));
[["2", "Bis zu 60%", "https://www.northwind.de/marken/fjord-wear"], ["1", "Bis zu 65%", "https://www.northwind.de/"], ["3", "Bis zu 60%", "https://www.northwind.de/marken/mira-co"]].forEach(function (c) {
  setRow("Cards", CARD_COLS, { key: "auto-502-DE-Awareness", n: +c[0], visual: "https://drive.google.com/file/d/1CardNorthwindAAAAAAAAAAAA" + c[0] + "/view", title: c[1], desc: "Dein Outlet", url: c[2] });
});
var rCat = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "m-catalog-1", market: "NL", group: "Catalog", adset: "200000000000003 - NL - Catalog - Broad", format: "Catalog", name: "NL - AllProducts - Catalog - WK44", feed: "", story: "", title: "", url: "", productSet: "100000000000061 - All products" }));
var rBad = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-x-FR-Sales", market: "FR", group: "Sales", name: "FR - x" }));
var rOld = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "done-before", launch: true, adId: "30000099 ", market: "NL", group: "Sales", name: "already made" }));
var before = META.calls.length;
createTicked();
var made = META.calls.slice(before);
ok("images uploaded once per file: NL Sales and NL Value share the two visuals", made.filter(function (c) { return /adimages$/.test(c.path); }).length, 2 + 3);
ok("4 creatives and 4 paused ads; the bad row and the done row make nothing", [made.filter(function (c) { return /adcreatives$/.test(c.path); }).length, Object.keys(STATE.ads).length, Object.keys(STATE.ads).map(function (k) { return STATE.ads[k].status; }).join(",")], [4, 4, "PAUSED,PAUSED,PAUSED,PAUSED"]);
var crs = made.filter(function (c) { return /adcreatives$/.test(c.path); }).map(function (c) { return { oss: J(c.params.object_story_spec), afs: J(c.params.asset_feed_spec), tags: c.params.url_tags, ps: c.params.product_set_id }; });
ok("NL Sales: feed + story in one ad, UTMs as url_tags, starting with \"?\"", [crs[0].afs.images.length, crs[0].afs.asset_customization_rules.length, crs[0].tags], [2, 2, "?utm_source=facebook&utm_medium=paid"]);
ok("carousel: cards in card order with their own links", crs[2].oss.link_data.child_attachments.map(function (a) { return a.name + " " + a.link; }), ["Bis zu 65% https://www.northwind.de/", "Bis zu 60% https://www.northwind.de/marken/fjord-wear", "Bis zu 60% https://www.northwind.de/marken/mira-co"]);
ok("the DE Awareness carousel's See more URL is Settings → Website DE, not the row's own site", [crs[2].oss.link_data.link, crs[2].oss.link_data.call_to_action.value.link], ["https://northwind.de/", "https://northwind.de/"]);
ok("catalog: product set on the creative", crs[3].ps, "100000000000061");
ok("the right ad sets", Object.keys(STATE.ads).map(function (k) { return STATE.ads[k].adset_id; }), ["200000000000001", "200000000000004", "200000000000002", "200000000000003"]);
ok("rows written back: ad ID link, status, Launch unticked", [cell("Ads", ADS_COLS, rSales, "status"), /^=HYPERLINK\("https:\/\/adsmanager\.facebook\.com\/adsmanager\/manage\/ads\?act=100000000000011&selected_ad_ids=ad\d+","ad\d+"\)$/.test(cell("Ads", ADS_COLS, rSales, "adId")), cell("Ads", ADS_COLS, rSales, "launch")], ["Created (paused)", true, false]);
ok("every row that holds an ad has its Launch checkbox; the empty rows under them have none and stay empty", [[rSales, rBad, rOld].map(function (r) { return !!(tab("Ads").rules["2:" + r] || {}).checkbox; }), !!tab("Ads").rules["2:" + (rOld + 1)], tab("Ads").get(rOld + 1, 2), tab("Ads").getLastRow() - rOld], [[true, true, true], false, "", 0]);
ok("the bad row says why, including why no ad set was picked", [cell("Ads", ADS_COLS, rBad, "status"), cell("Ads", ADS_COLS, rBad, "result")], ["Error", "No ad set for FR Sales: pick one in this row or in the Ad set map. No live ad set in that ad account has FR and Sales in its campaign or ad set name."]);
ok("the row that already had an ad ID is left alone", cell("Ads", ADS_COLS, rOld, "status"), "Ready");
ok("uploads remembered for next time", tab("Uploads").getLastRow() - 1, 5);
ok("summary", SS.toasts.pop(), "4 created (paused), 1 with errors.");
ok("log: who, which row, what happened", tab("Log").rows().slice(-2).map(function (r) { return r.slice(1, 4).concat([String(r[4]).slice(0, 9)]); }), [["alex@northwind.nl", "m-catalog-1", "Create", "Ad ad1012"], ["alex@northwind.nl", "auto-x-FR-Sales", "Create", "Error: No"]]);

section("again, and after a stop half-way");
var n0 = META.calls.length; createTicked();
ok("second run: only the bad row is still ticked, nothing sent to Meta", [META.calls.length - n0, SS.toasts.pop()], [0, "0 created (paused), 1 with errors."]);
var rHalf = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "half", status: "Creating…", market: "NL", group: "Sales", name: "NL - half way" }));
STATE.existingAds["200000000000001"] = [{ id: "300000000000777", name: "NL - half way" }];
var c0 = Object.keys(STATE.ads).length; createTicked();
ok("an ad the last run made is found, not made twice", [Object.keys(STATE.ads).length - c0, cell("Ads", ADS_COLS, rHalf, "status"), cell("Ads", ADS_COLS, rHalf, "result")], [0, "Created (paused)", "Found it in the ad set (created by the last run). Paused: check it in Ads Manager, then publish."]);

section("video and Meta errors");
DRIVE["1VideoNorthwindAAAAAAAAAAAA"] = { mime: "video/mp4", name: "4x5 NL.mp4", size: 20 * 1024 * 1024 };
DRIVE["1BigVidNorthwindAAAAAAAAAAA"] = { mime: "video/mp4", name: "huge.mp4", size: 80 * 1024 * 1024 };
var rVid = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "vid", format: "Video", market: "NL", group: "Sales", name: "NL - video", feed: "https://drive.google.com/file/d/1VideoNorthwindAAAAAAAAAAAA/view", story: "" }));
createTicked();
ok("video still processing: waits, no ad yet", [cell("Ads", ADS_COLS, rVid, "status"), callsTo(/advideos$/).length, callsTo(/advideos$/)[0].video], ["Waiting for video", 1, true]);
STATE.videoReady = true; createTicked();
var vcr = callsTo(/adcreatives$/).slice(-1)[0], vds = J(vcr.params.object_story_spec).video_data;
ok("next run: same video reused, its preferred frame downloaded and saved as an ad image, ad made", [callsTo(/advideos$/).length, META.downloads, /^hash\d+$/.test(vds.image_hash), vds.image_url, cell("Ads", ADS_COLS, rVid, "status")], [1, ["https://scontent/thumb2.jpg"], true, undefined, "Created (paused)"]);
ok("creatives and ads carry a retry key; uploads don't", [callsTo(/adcreatives$/).every(function (c) { return /^uuid-/.test(c.headers["X-Client-Idempotent-Key"]); }), callsTo(/\/ads$/).filter(function (c) { return c.method === "POST"; }).every(function (c) { return /^uuid-/.test(c.headers["X-Client-Idempotent-Key"]); }), callsTo(/adimages$/).some(function (c) { return c.headers["X-Client-Idempotent-Key"]; })], [true, true, false]);
ok("ads say which site the pixel tracks: the row's link, else (the catalog ad has none) Settings → Website NL", J(Object.keys(STATE.ads).map(function (k) { return STATE.ads[k].conversion_domain; })), ["northwind.nl", "northwind.nl", "northwind.de", "northwind.nl", "northwind.nl"]);
var rBig = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "big", format: "Video", market: "NL", group: "Sales", name: "NL - big video", feed: "1BigVidNorthwindAAAAAAAAAAA", story: "" }));
STATE.failCreative = null; createTicked();
ok("a video over 45 MB is refused with what to do", cell("Ads", ADS_COLS, rBig, "result"), "huge.mp4 is over 45 MB: export a smaller file, or upload this one in Ads Manager.");
/* designers' "video banner" files are often GIFs: a Video row with GIFs goes up as videos */
DRIVE["1GifFeedNorthwindAAAAAAAAA"] = { mime: "image/gif", name: "4x5 NL .gif", size: 9 * 1024 * 1024 };
DRIVE["1GifStoryNorthwindAAAAAAAA"] = { mime: "image/gif", name: "9x16 - NL.gif", size: 14 * 1024 * 1024 };
var vidCalls = callsTo(/advideos$/).length, imgCalls = callsTo(/adimages$/).length;
var rGif = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "gif", format: "Video", market: "NL", group: "Sales", name: "NL - Campaign - FestiveSeason - Video - WK49",
  feed: "https://drive.google.com/file/d/1GifFeedNorthwindAAAAAAAAA/view", story: "https://drive.google.com/file/d/1GifStoryNorthwindAAAAAAAA/view" }));
STATE.failCreative = null; createTicked();
ok("a Video row with GIFs: both go up as videos, as in Ads Manager, and the ad is made", [callsTo(/advideos$/).length - vidCalls, callsTo(/advideos$/).slice(-2).map(function (c) { return c.params.name; }), cell("Ads", ADS_COLS, rGif, "status")],
  [2, ["4x5 NL .gif", "9x16 - NL.gif"], "Created (paused)"]);
ok("only the videos' frames went up as images, never the GIFs themselves", callsTo(/adimages$/).slice(imgCalls).every(function (c) { return /^thumb-/.test(c.params.name); }), true);
var rErr = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "err", market: "NL", group: "Sales", name: "NL - meta says no", story: "" }));
STATE.failCreative = { message: "Invalid parameter", code: 100, error_subcode: 1885183, error_user_title: "App in development mode", error_user_msg: "Switch the app to Live." };
createTicked();
ok("Meta's own reason lands in the row", [cell("Ads", ADS_COLS, rErr, "status"), cell("Ads", ADS_COLS, rErr, "result")], ["Error", "App in development mode: Switch the app to Live. (code 100/1885183)"]);
ok("every call carries the token in the body or query, never in a cell", META.calls.every(function (c) { return /^EAAB/.test(c.params.access_token); }), true);
ok("the API version from Settings", META.calls[0].version, "v26.0");

section("collection and Meta's rate limit");
var rCol = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "col", format: "Collection", market: "NL", group: "Sales", name: "NL - collection", story: "" }));
tab("Ad set map").set(2, 5, "100000000000061 - All products");
STATE.failCreative = null; createTicked();
var ccr = callsTo(/adcreatives$/).slice(-1)[0];
ok("collection: the map's product set is attached as catalog items", [J(ccr.params.creative_sourcing_spec), J(ccr.params.degrees_of_freedom_spec).creative_features_spec.product_extensions.enroll_status, cell("Ads", ADS_COLS, rCol, "status")], [{ associated_product_set_id: "100000000000061" }, "OPT_IN", "Created (paused)"]);
var rL1 = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "lim1", market: "NL", group: "Sales", name: "NL - limit 1", story: "" }));
var rL2 = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "lim2", market: "NL", group: "Sales", name: "NL - limit 2", story: "" }));
STATE.limitAfter = 0; var adsBefore = Object.keys(STATE.ads).length; createTicked();
ok("rate limit: the run stops, the row waits, the next row is untouched", [Object.keys(STATE.ads).length - adsBefore, cell("Ads", ADS_COLS, rL1, "status"), cell("Ads", ADS_COLS, rL1, "result"), cell("Ads", ADS_COLS, rL2, "status")],
  [0, "Waiting (Meta limit)", "Meta's limit for new apps was reached: run it again in 5 minutes.", "Ready"]);
ok("the summary says to run it again", /still to do: run it again/.test(SS.toasts.pop()), true);
STATE.limitAfter = null; createTicked();
ok("next run: both made", [cell("Ads", ADS_COLS, rL1, "status"), cell("Ads", ADS_COLS, rL2, "status")], ["Created (paused)", "Created (paused)"]);

section("read example ads (only reads)");
function own0(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
var EX_COLL = "300000000000001", EX_PART = "300000000000002", EX_GONE = "404404404";
var EX_LINK = "https://adsmanager.facebook.com/adsmanager/manage/ads/edit/standalone?act=" + NL + "&business_id=100000000000001&columns=name%2Cdelivery&date=2026-10-05_2026-10-12%2Clast_7d&quick_view_id=100000000000071&selected_ad_ids=" + EX_COLL + "&selected_adset_ids=200000000000001&selected_campaign_ids=400000000000001&sort=delivery_info~1&treenav=true&current_step=0";
var EX = {};
EX[EX_COLL] = { id: EX_COLL, name: "DE - Campaign - Collection - WK45", effective_status: "ACTIVE", conversion_domain: "northwind.de", adset: { name: "DE - Sales - Broad - WK10" }, campaign: { name: "DE - Prospecting - Sales", objective: "OUTCOME_SALES" },
  creative: { id: "777", object_type: "SHARE", url_tags: "utm_source=fb", object_story_spec: { page_id: "100000000000022", link_data: { link: "https://fb.com/canvas_doc/998877", message: "Hallo" } }, degrees_of_freedom_spec: { creative_features_spec: { standard_enhancements: { enroll_status: "OPT_OUT" } } } } };
EX[EX_PART] = { id: EX_PART, name: "=DE - Partnership - WK45", effective_status: "PAUSED", adset: { name: "DE - Sales - Broad - WK10" }, campaign: { name: "DE - Prospecting - Sales", objective: "OUTCOME_SALES" },
  creative: { id: "778", object_type: "VIDEO", source_instagram_media_id: "1790", instagram_branded_content: { sponsor_id: "100000000000031" } } };
function unknownErr(field, node) { return { code: 400, body: { error: { message: "(#100) Tried accessing nonexisting field (" + field + ") on node type (" + node + ")", code: 100 } } }; }
var __ex = META.handle, EX_ASKED = [];
META.handle = function (method, path, p, call) {
  if (!/^\d+$/.test(path)) return __ex(method, path, p, call);
  var f = p.fields || "";
  EX_ASKED.push(path);
  if (path === "998877") return /is_hidden/.test(f) ? unknownErr("is_hidden", "Canvas") : { body: { id: "998877", name: "Storefront", is_published: true, body_elements: [{ element_type: "PHOTO" }, { element_type: "PRODUCT_SET", product_set_id: "100000000000061" }] } };
  if (!own0(EX, path)) return { code: 400, body: { error: { message: "Unsupported get request. Object with ID '" + path + "' does not exist, cannot be loaded due to missing permissions, or does not support this operation.", code: 100, error_subcode: 33 } } };
  if (/media_sourcing_spec/.test(f)) return unknownErr("media_sourcing_spec", "AdCreative");
  if (/ad_schedule_start_time/.test(f)) return unknownErr("ad_schedule_start_time", "Adgroup");
  if (path === EX_PART && /branded_content_sponsor_page_id/.test(f)) return { code: 400, body: { error: { message: "(#10) Application does not have permission for this action", code: 10 } } };
  return { body: EX[path] };
};
function exCell(r, k) { return cell("Ad examples", EXAMPLE_COLS, r, k); }
var exBefore = META.calls.length, adsMade = Object.keys(STATE.ads).length;
UI.prompts = []; readExampleAds();
ok("Cancel: no tab, no call", [SS.getSheetByName("Ad examples"), META.calls.length - exBefore], [null, 0]);
UI.prompts = [""]; readExampleAds();
ok("nothing pasted and nothing listed yet: it says what to paste", [UI.alerts.pop(), META.calls.length - exBefore, tab("Ad examples").rows()[0]], ["No ad ID found. Paste an ad ID, or an Ads Manager link that has selected_ad_ids= in it.", 0, EXAMPLE_COLS.map(function (c) { return c[1]; })]);
UI.prompts = [EX_LINK + " " + EX_LINK.replace(EX_COLL, EX_PART) + " " + EX_GONE]; readExampleAds();
ok("two links and an ID: one row each, summary, and the tab is shown", [tab("Ad examples").getLastRow(), SS.toasts.pop(), SS.getActiveSheet().name, [2, 3, 4].map(function (r) { return String(exCell(r, "ad")); })], [4, "2 of 3 ads read into the \"Ad examples\" tab.", "Ad examples", [EX_COLL, EX_PART, EX_GONE]]);
ok("the collection ad: name, status, campaign, ad set and a first reading of its kind", [exCell(2, "name"), exCell(2, "status"), exCell(2, "campaign"), exCell(2, "adset"), exCell(2, "kind"), exCell(2, "note")], ["DE - Campaign - Collection - WK45", "ACTIVE", "DE - Prospecting - Sales", "DE - Sales - Broad - WK10", "Collection (Instant Experience)", ""]);
ok("its settings as Meta gave them, the big ones in their own columns", [J(exCell(2, "adJson")).conversion_domain, J(exCell(2, "adJson")).creative, J(exCell(2, "creative")), J(exCell(2, "story")).link_data.link, exCell(2, "feed"), J(exCell(2, "dof")).creative_features_spec.standard_enhancements.enroll_status],
  ["northwind.de", undefined, { id: "777", object_type: "SHARE", url_tags: "utm_source=fb" }, "https://fb.com/canvas_doc/998877", "", "OPT_OUT"]);
ok("the Instant Experience it opens is read too, without the field Meta doesn't know", [J(exCell(2, "canvas"))[0].name, J(exCell(2, "canvas"))[0].body_elements.length, EX_ASKED.filter(function (x) { return x === "998877"; }).length], ["Storefront", 2, 2]);
ok("fields Meta doesn't know are left out once and not asked again: 3 reads for the first ad", [EX_ASKED.filter(function (x) { return x === EX_COLL; }).length, callsTo(EX_PART)[0].params.fields.indexOf("media_sourcing_spec"), callsTo(EX_PART)[0].params.fields.indexOf("ad_schedule_start_time"), callsTo(EX_PART)[0].params.fields.indexOf("instagram_branded_content") > 0], [3, -1, -1, true]);
ok("a refusal for another reason: read with the short list, and the row says so; a name that looks like a formula stays text", [exCell(3, "name"), exCell(3, "status"), exCell(3, "kind"), /^Read with the short list of settings\. Meta refused the long one: \(#10\)/.test(exCell(3, "note")), callsTo(EX_PART).length, callsTo(EX_PART)[1].params.fields.indexOf("branded_content")],
  ["=DE - Partnership - WK45", "PAUSED", "Partnership ad", true, 2, -1]);
ok("an ad that can't be read says why; the others are still read", [exCell(4, "name"), /^Not read: Unsupported get request\. Object with ID '404404404' does not exist/.test(exCell(4, "note"))], ["", true]);
ok("the log", tab("Log").rows().slice(-1)[0].slice(3), ["Read example ads", "2 read, 1 not read: " + [EX_COLL, EX_PART, EX_GONE].join(", ")]);
tab("Ad examples").set(5, 1, EX_LINK.replace(EX_COLL, "300000000000009"));
EX["300000000000009"] = { id: "300000000000009", name: "NL - Carousel - WK47", effective_status: "ACTIVE", adset: { name: "NL - Reach - WK24" }, campaign: { name: "NL - Awareness" }, creative: { id: "779", object_story_spec: { link_data: { child_attachments: [{}, {}, {}] } } } };
UI.prompts = [""]; readExampleAds();
ok("nothing pasted: the ads in the tab are read again, each in its own row, and a link pasted in the tab stays a link", [tab("Ad examples").getLastRow(), SS.toasts.pop(), exCell(5, "name"), exCell(5, "kind"), /selected_ad_ids=300000000000009/.test(exCell(5, "ad")), exCell(2, "kind"), String(exCell(2, "ad"))],
  [5, "3 of 4 ads read into the \"Ad examples\" tab.", "NL - Carousel - WK47", "Carousel", true, "Collection (Instant Experience)", EX_COLL]);
ok("reading only reads: every call was a GET, and no ad was made", [META.calls.slice(exBefore).filter(function (c) { return c.method !== "GET"; }).length, Object.keys(STATE.ads).length - adsMade, META.calls.slice(exBefore).every(function (c) { return /^EAAB/.test(c.params.access_token); })], [0, 0, true]);
META.handle = __ex;

section("Settings: each market's Page and the switches");
var SET_ROWS = {}, SET_NAMES = tab("Settings").rows().map(function (r) { return r[0]; });
tab("Settings").rows().forEach(function (r) { SET_ROWS[r[0]] = r[1]; });
function settingRule(name) { return tab("Settings").rules["2:" + (SET_NAMES.indexOf(name) + 1)] || {}; }
ok("each market's Page as the team filled it in, and the four switches with their defaults", ["Facebook Page NL", "Facebook Page DE", "Facebook Page FR", "Facebook Page BE", "Facebook Page UK", "Multi-advertiser ads", "Enhance CTA", "Relevant comments", "Text improvements"].map(function (k) { return SET_ROWS[k]; }),
  ["100000000000021 - Northwind", "100000000000022 - Northwind", "100000000000023 - Northwind", "100000000000024 - Northwind", "100000000000021 - Northwind", "On", "On", "On", "Off"]);
ok("the switches are On/Off dropdowns; the Pages and the all-products sets are picked from the Lists tab; a website is typed", [settingRule("Enhance CTA").list, settingRule("Text improvements").list, !!settingRule("Facebook Page DE").range, !!settingRule("Default Facebook Page").range, !!settingRule("All products UK").range, settingRule("Website NL").list || settingRule("Website NL").range || null, settingRule("Creative enhancements").list],
  [["On", "Off"], ["On", "Off"], true, true, true, null, ["Off", "Meta default"]]);
var MC = made.filter(function (c) { return /adcreatives$/.test(c.path); });
ok("an ad without a Page of its own runs on its market's Page: NL, NL, DE, NL", MC.map(function (c) { return J(c.params.object_story_spec).page_id; }), ["100000000000021", "100000000000021", "100000000000022", "100000000000021"]);
ok("multi-advertiser ads, Enhance CTA and Relevant comments on; text improvements and the visual changes off", [J(MC[0].params.contextual_multi_ads).enroll_status].concat(["enhance_cta", "inline_comment", "text_optimizations", "image_templates", "image_touchups"].map(function (k) { return J(MC[0].params.degrees_of_freedom_spec).creative_features_spec[k].enroll_status; })),
  ["OPT_IN", "OPT_IN", "OPT_IN", "OPT_OUT", "OPT_OUT", "OPT_OUT"]);
tab("Settings").set(SET_NAMES.indexOf("Multi-advertiser ads") + 1, 2, "Off");
tab("Settings").set(SET_NAMES.indexOf("Text improvements") + 1, 2, "On");
var rOwn = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "own-page", market: "DE", group: "Awareness", name: "DE - own page", page: "100000000000025 - Northwind", story: "" }));
var rVidItems = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "vid-items", format: "Video", market: "NL", group: "Sales", name: "NL - video with catalog items", feed: "https://drive.google.com/file/d/1VideoNorthwindAAAAAAAAAAAA/view", story: "" }));
createTicked(); SS.toasts.pop();
var LAST2 = callsTo(/adcreatives$/).slice(-2);
ok("a row with its own Page keeps it; a switch changed in Settings counts for the next ad", [cell("Ads", ADS_COLS, rOwn, "status"), J(LAST2[0].params.object_story_spec).page_id, J(LAST2[0].params.contextual_multi_ads).enroll_status, J(LAST2[0].params.degrees_of_freedom_spec).creative_features_spec.text_optimizations.enroll_status, J(LAST2[0].params.degrees_of_freedom_spec).creative_features_spec.enhance_cta.enroll_status],
  ["Created (paused)", "100000000000025", "OPT_OUT", "OPT_IN", "OPT_IN"]);
ok("a video in a sales ad set takes the map's product set as catalog items", [cell("Ads", ADS_COLS, rVidItems, "status"), J(LAST2[1].params.creative_sourcing_spec), J(LAST2[1].params.degrees_of_freedom_spec).creative_features_spec.product_extensions.enroll_status, !!J(LAST2[1].params.object_story_spec).video_data],
  ["Created (paused)", { associated_product_set_id: "100000000000061" }, "OPT_IN", true]);

section("formats, app events, the ?");
var SET2 = {}, SET2_NAMES = tab("Settings").rows().map(function (r) { return r[0]; });
tab("Settings").rows().forEach(function (r) { SET2[r[0]] = String(r[1]); });
ok("the formats switch starts On; the tracking IDs are the ones the team filled in", [SET2["Carousel and Collection formats"], SET2["Website events pixel"], SET2["App events app"], (tab("Settings").rules["2:" + (SET2_NAMES.indexOf("Carousel and Collection formats") + 1)] || {}).list], ["On", PIXEL, APP, ["On", "Off"]]);
ok("the collection ad made earlier: its catalog items may show as a carousel or a collection", [J(ccr.params.format_transformation_spec), J(ccr.params.degrees_of_freedom_spec).creative_features_spec.product_extensions], [[{ data_source: ["catalog"], format: "carousel" }, { data_source: ["catalog"], format: "sa_collection" }], { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" }, customizations: { pe_carousel: { enroll_status: "OPT_IN" } } }]);
var ALL_ADS = Object.keys(STATE.ads).map(function (k) { return STATE.ads[k]; });
ok("every ad made so far ticks website events and app events, and is paused", [ALL_ADS.length > 5, ALL_ADS.every(function (a) { var t = J(a.tracking_specs); return t.length === 3 && t[0].fb_pixel[0] === PIXEL && t[1]["action.type"][0] === "app_custom_event" && t[2]["action.type"][0] === "mobile_app_install" && t[1].application[0] === APP; }), ALL_ADS.every(function (a) { return a.status === "PAUSED"; })], [true, true, true]);
ok("every creative's URL parameters start with one ?", callsTo(/adcreatives$/).filter(function (c) { return c.params.url_tags; }).every(function (c) { return /^\?[^?]/.test(c.params.url_tags); }), true);
tab("Settings").set(SET2_NAMES.indexOf("Carousel and Collection formats") + 1, 2, "Off");
tab("Settings").set(SET2_NAMES.indexOf("App events app") + 1, 2, "");
var rOff = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "formats-off", format: "Collection", market: "NL", group: "Sales", name: "NL - collection, formats off" }));
createTicked(); SS.toasts.pop();
var offCr = callsTo(/adcreatives$/).slice(-1)[0], offAd = sentByName("NL - collection, formats off");
function sentByName(n) { var hit = null; Object.keys(STATE.ads).forEach(function (k) { if (STATE.ads[k].name === n) hit = STATE.ads[k]; }); return hit; }
ok("both switched off in Settings: single image only, no app events, website events stay", [cell("Ads", ADS_COLS, rOff, "status"), offCr.params.format_transformation_spec, J(offCr.params.asset_feed_spec).ad_formats, J(offCr.params.degrees_of_freedom_spec).creative_features_spec.product_extensions, J(offAd.tracking_specs)],
  ["Created (paused)", undefined, ["SINGLE_IMAGE"], { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" } }, [{ "action.type": ["offsite_conversion"], fb_pixel: [PIXEL] }]]);

section("requests from other tools: Check and Create without the menu");
var RQ = tab("Requests"), RQ_HEAD = RQ.rows()[0];
function reqCell(r, k) { return cell("Requests", REQUEST_COLS, r, k); }
function ask(action, keys, minutesAgo, more) { return setRow("Requests", REQUEST_COLS, Object.assign({ id: "req-" + action + "-" + Math.random(), at: new Date(Date.now() - (minutesAgo || 0) * 60000).toISOString(), by: "Dashboard", action: action, rows: keys.join(", "), status: "Waiting" }, more || {})); }
ok("Set up made the Requests tab", RQ_HEAD, REQUEST_COLS.map(function (c) { return c[1]; }));
tab("Settings").set(SET2_NAMES.indexOf("Carousel and Collection formats") + 1, 2, "On");
tab("Settings").set(SET2_NAMES.indexOf("App events app") + 1, 2, APP);
var rqA = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-77-NL-Sales", market: "NL", group: "Sales", name: "NL - asked for" }));
var rqB = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-77-NL-Value", market: "NL", group: "Value", name: "NL - asked for, value" }));
var rqOther = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "auto-88-NL-Sales", market: "NL", group: "Sales", name: "NL - someone else's ticked row" }));
var rqCalls = META.calls.length, rqAds = Object.keys(STATE.ads).length;
runRequests();
ok("no request: the timer does nothing, takes no lock and talks to nobody", [META.calls.length - rqCalls, cell("Ads", ADS_COLS, rqA, "status")], [0, "Ready"]);
var q1 = ask("Check", ["auto-77-NL-Sales", "auto-77-NL-Value"]);
runRequests();
ok("Check for the two rows a tool sent: both checked, the request's line says so, nothing is sent to Meta", [reqCell(q1, "status"), reqCell(q1, "result"), cell("Ads", ADS_COLS, rqA, "status"), cell("Ads", ADS_COLS, rqB, "status"), META.calls.length - rqCalls, Object.prototype.toString.call(reqCell(q1, "done"))],
  ["Done", "2 of 2 rows are ready.", "Checked", "Checked", 0, "[object Date]"]);
ok("another ticked row in the sheet is left alone", [cell("Ads", ADS_COLS, rqOther, "status"), cell("Ads", ADS_COLS, rqOther, "result")], ["Ready", ""]);
ok("the log says who asked", tab("Log").rows().slice(-1)[0].slice(3), ["Request", "Check asked by Dashboard for auto-77-NL-Sales, auto-77-NL-Value: 2 of 2 rows are ready."]);
var q2 = ask("Create", ["auto-77-NL-Sales"]);
runRequests();
ok("Create for one row: that ad is made, paused; the request's line says so", [reqCell(q2, "status"), reqCell(q2, "result"), cell("Ads", ADS_COLS, rqA, "status"), /^=HYPERLINK/.test(cell("Ads", ADS_COLS, rqA, "adId")), Object.keys(STATE.ads).length - rqAds, sentByName("NL - asked for").status],
  ["Done", "1 created (paused).", "Created (paused)", true, 1, "PAUSED"]);
ok("the row it wasn't asked for and the stranger's row are not made", [cell("Ads", ADS_COLS, rqB, "status"), cell("Ads", ADS_COLS, rqB, "adId"), cell("Ads", ADS_COLS, rqOther, "status")], ["Checked", "", "Ready"]);
var adsNow = Object.keys(STATE.ads).length, callsNow = META.calls.length;
runRequests();
ok("a request that is done is never run twice", [Object.keys(STATE.ads).length - adsNow, META.calls.length - callsNow, reqCell(q2, "result")], [0, 0, "1 created (paused)."]);
var q3 = ask("Create", ["auto-77-NL-Sales"], 0, { by: "" });
runRequests();
ok("asking again for an ad that exists makes nothing; a request without a name is logged as another tool's", [reqCell(q3, "status"), reqCell(q3, "result"), Object.keys(STATE.ads).length - adsNow, tab("Log").rows().slice(-1)[0][4]],
  ["Done", "No ticked row without a Meta ad ID among the rows asked for.", 0, "Create asked by another tool for auto-77-NL-Sales: No ticked row without a Meta ad ID among the rows asked for."]);
var q4 = ask("Create", ["auto-77-NL-Value"], 31), q5 = ask("Publish", ["auto-77-NL-Value"]), q6 = ask("Create", [], 0), q7 = ask("Create", ["auto-77-NL-Value"], 0, { at: "" });
runRequests();
ok("older than half an hour, an unknown action, no rows, no time: each refused with its reason, and no ad is made", [[q4, q5, q6, q7].map(function (r) { return reqCell(r, "status"); }), reqCell(q4, "result"), reqCell(q5, "result"), cell("Ads", ADS_COLS, rqB, "adId"), Object.keys(STATE.ads).length - adsNow],
  [["Expired", "Error", "Error", "Error"], "Not picked up within 30 minutes: ask again.", "Unknown action: Check or Create.", "", 0]);
LOCK.busy = true;
var q8 = ask("Create", ["auto-77-NL-Value"]);
runRequests();
ok("while ads are being created from the menu, the request waits", [reqCell(q8, "status"), cell("Ads", ADS_COLS, rqB, "adId")], ["Waiting", ""]);
LOCK.busy = false;
STATE.failCreative = { message: "Invalid parameter", code: 100, error_data: "{\"blame_field_specs\":[[\"asset_feed_spec\",\"ad_formats\"]]}" };
runRequests();
ok("the next minute it runs; when Meta refuses, the row holds Meta's reason and the request counts the error", [reqCell(q8, "status"), reqCell(q8, "result"), cell("Ads", ADS_COLS, rqB, "status"), /\[asset_feed_spec › ad_formats\].*Carousel and Collection formats to Off/.test(cell("Ads", ADS_COLS, rqB, "result"))],
  ["Done", "0 created (paused), 1 with errors.", "Error", true]);
STATE.failCreative = null;
var q9 = ask("Check", ["auto-77-NL-Value"]), q10 = ask("Create", ["auto-77-NL-Value"]);
runRequests();
ok("two requests waiting are run in the order they were asked", [reqCell(q9, "result"), reqCell(q10, "result"), cell("Ads", ADS_COLS, rqB, "status")], ["1 of 1 rows are ready.", "1 created (paused).", "Created (paused)"]);
delete PROPS.META_TOKEN;
tab("Ads").set(rqOther, 2, true);
var q11 = ask("Create", ["auto-88-NL-Sales"]);
runRequests();
ok("no Meta access in the sheet: the request ends in an error that says what to do", [reqCell(q11, "status"), reqCell(q11, "result")], ["Error", "No Meta access yet: Ad launcher → Set Meta access."]);
PROPS.META_TOKEN = "EAAB" + "x".repeat(40) + "WXYZ";
var menuBefore = Object.keys(STATE.ads).length;
createTicked();
ok("the menu still works on every ticked row, as before", [/created \(paused\)/.test(SS.toasts.pop()), cell("Ads", ADS_COLS, rqOther, "status"), Object.keys(STATE.ads).length > menuBefore], [true, "Created (paused)", true]);

section("a batch from another tool that takes several runs");
/* each ad made pretends to take 6 minutes, so one run makes one ad: Google would stop a longer run */
var realCreateOne = createOne_, realNow = Date.now, skew = 0;
Date.now = function () { return realNow() + skew; };
createOne_ = function () { var r = realCreateOne.apply(this, arguments); skew += 6 * 60000; return r; };
function minute() { skew = 0; runRequests(); skew = 0; }
var bBad = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-bad", market: "NL", group: "Sales", name: "NL - batch broken", status: "Checked", feed: "" }));
var bA = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-A", market: "NL", group: "Sales", name: "NL - batch A", status: "Checked" }));
var bB = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-B", market: "NL", group: "Value", name: "NL - batch B", status: "Checked" }));
var bC = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-C", market: "NL", group: "Sales", name: "NL - batch C", status: "Checked" }));
var bAds = Object.keys(STATE.ads).length, qb = ask("Create", ["batch-row-bad", "batch-row-A", "batch-row-B", "batch-row-C"], 2);
var asked0 = reqCell(qb, "at");
minute();
ok("first run: one ad made and the broken row fails fast; the line goes back to Waiting with the rest in Rows left, and Asked moves", [reqCell(qb, "status"), reqCell(qb, "result"), reqCell(qb, "left"), Object.keys(STATE.ads).length - bAds, cell("Ads", ADS_COLS, bBad, "status"), reqCell(qb, "at") !== asked0, reqCell(qb, "done")],
  ["Waiting", "Still creating: 1 of 4 created (paused), 1 with errors so far. The rest follows in the next minutes.", "batch-row-B, batch-row-C", 1, "Error", true, ""]);
var qOne = ask("Create", ["batch-row-C"]);
minute();
ok("a new request is run before the batch carries on: its ad is made, the batch makes nothing this minute", [reqCell(qOne, "status"), reqCell(qOne, "result"), cell("Ads", ADS_COLS, bC, "status"), reqCell(qb, "status"), reqCell(qb, "left"), Object.keys(STATE.ads).length - bAds],
  ["Done", "1 created (paused).", "Created (paused)", "Waiting", "batch-row-B, batch-row-C", 2]);
minute();
ok("next minute the batch carries on; the broken row isn't tried again; the row made meanwhile isn't made twice", [reqCell(qb, "status"), reqCell(qb, "result"), reqCell(qb, "left"), cell("Ads", ADS_COLS, bB, "status"), Object.keys(STATE.ads).length - bAds],
  ["Done", "3 created (paused), 1 with errors.", "", "Created (paused)", 3]);
var LOGT = tab("Log").rows().map(function (r) { return String(r[4]); });
ok("the log has each step", [LOGT.some(function (t) { return /^Create asked by Dashboard: Still creating: 1 of 4/.test(t); }), LOGT.some(function (t) { return /for batch-row-bad, batch-row-A, batch-row-B, batch-row-C: 3 created \(paused\), 1 with errors\.$/.test(t); })], [true, true]);
var bD = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-D", market: "NL", group: "Sales", name: "NL - batch D", status: "Checked" }));
var qStuck = ask("Create", ["batch-row-D", "batch-row-E"], 31, { left: "batch-row-D", result: "Still creating: 1 of 2 created (paused) so far. The rest follows in the next minutes." });
minute();
ok("a batch that made no new ad for half an hour ends, saying so; its rows are left alone", [reqCell(qStuck, "status"), reqCell(qStuck, "result"), cell("Ads", ADS_COLS, bD, "status")],
  ["Expired", "Stopped: no new ad for 30 minutes (a video Meta is still processing, or Meta's limit). The rows say why: ask again.", "Checked"]);
var bE = setRow("Ads", ADS_COLS, Object.assign({}, common, { key: "batch-row-E", market: "NL", group: "Sales", name: "NL - stopped half-way", status: "Creating…" }));
var qChk = ask("Check", ["batch-row-D", "batch-row-E"]);
minute();
ok("Check leaves a row that is still Creating… as it is, so the next Create looks for the ad a stopped run may have made", [reqCell(qChk, "result"), cell("Ads", ADS_COLS, bE, "status"), cell("Ads", ADS_COLS, bD, "status")], ["1 of 1 rows are ready.", "Creating…", "Checked"]);
Date.now = realNow; createOne_ = realCreateOne;
var leftCol = REQUEST_COLS.length;
tab("Requests").set(1, leftCol, "");
var qOld = ask("Check", ["batch-row-D"]);
runRequests();
ok("a Requests tab from an older version gets its Rows left column on the next request, and the request runs", [tab("Requests").rows()[0][leftCol - 1], reqCell(qOld, "status")], ["Rows left", "Done"]);

section("the switch: Ad launcher → Requests from other tools");
ok("it starts off", [TRIGGERS.length, settingNow("Requests from other tools")], [0, "Off"]);
UI.answers = ["NO"]; requestsSwitch();
ok("No: nothing happens", [TRIGGERS.length, /It is off\.[\s\S]*other tools \(a dashboard, a script, an agent\)[\s\S]*Switch it on\?$/.test(UI.alerts.pop())], [0, true]);
UI.answers = ["YES"]; requestsSwitch();
ok("Yes: one timer, every minute, for runRequests; Settings and the Log say who switched it on", [TRIGGERS.length, TRIGGERS[0].fn, TRIGGERS[0].kind, TRIGGERS[0].every, settingNow("Requests from other tools"), UI.alerts.pop(), tab("Log").rows().slice(-1)[0].slice(1, 5)],
  [1, "runRequests", "time", 1, "On: alex@northwind.nl", "Switched on. A request from another tool is picked up within about a minute.", ["alex@northwind.nl", "", "Requests", "Switched on"]]);
UI.answers = []; requestsSwitch();
ok("opened again and closed without answering: still one timer", [TRIGGERS.length, /^Requests from other tools: ON \| Switched on under your name\./.test(UI.alerts.pop())], [1, true]);
UI.answers = ["YES"]; requestsSwitch();
ok("Yes to switching off: the timer is gone and Settings say Off", [TRIGGERS.length, settingNow("Requests from other tools"), UI.alerts.pop()], [0, "Off", "Switched off. Requests from other tools now wait until someone switches it on again."]);
PROPS.REQUESTS_BY = "sam@northwind.nl"; UI.answers = ["YES"]; requestsSwitch();
ok("switched on by someone else whose timer you can't see: you can add your own", [TRIGGERS.length, /Switched on by sam@northwind\.nl\./.test(UI.alerts.slice(-2)[0]), settingNow("Requests from other tools")], [1, true, "On: alex@northwind.nl"]);
