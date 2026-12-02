/* Meta ad launcher: linked dropdowns, filling empty cells, start/end dates and Awareness rules on fake Sheets/Drive/Meta, for a fictional
   company (Northwind Outlet, invented IDs). Run with gas_mock.js before this file.
   It starts from a sheet an older version of the launcher left: 25 columns, FALSE in every Launch cell, a row another tool appended on
   row 1001 and an older Lists tab. */
var NL = "100000000000011", TESTS = "100000000000012";
var NL_LABEL = NL + " - Northwind NL", TESTS_LABEL = TESTS + " - Northwind Tests";
var STATE = { ads: {}, nextId: 1000 };
function fakeSet(n, name, status, campaign, objective, promoted) {
  var o = { id: "2000000000000" + n, name: name, effective_status: status, campaign: { name: campaign } };
  if (objective) o.campaign.objective = objective;
  if (promoted) o.promoted_object = promoted;
  return o;
}
var FAKE_SETS = {};
FAKE_SETS[NL] = [
  fakeSet("01", "NL - Sales - WK40", "PAUSED", "NL - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("02", "NL - Sales - WK44", "ACTIVE", "NL - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("03", "NL - Value - WK40", "ACTIVE", "NL - Prospecting - Value", "OUTCOME_SALES"),
  fakeSet("04", "NL - Reach - Broad", "ACTIVE", "NL - Awareness", "OUTCOME_AWARENESS"),
  fakeSet("05", "NL - Customers - WK43", "ACTIVE", "NL - Retention", "OUTCOME_SALES"),
  fakeSet("06", "NL - Catalog - Broad", "ACTIVE", "NL - Prospecting - Catalog", "OUTCOME_SALES", { product_set_id: "100000000000072" }),
  fakeSet("07", "DE - Awareness - Broad", "ACTIVE", "DE - Awareness", "OUTCOME_AWARENESS"),
  fakeSet("08", "DE - Sales - WK44", "ACTIVE", "DE - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("09", "Broad - WK44", "ACTIVE", "BE/NL - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("10", "Retention lookalike - old", "PAUSED", "Old_ES_old", ""),
  fakeSet("11", "Prospecting - broad", "PAUSED", "Old_ES_Prospecting", "")
];
FAKE_SETS[TESTS] = [
  fakeSet("21", "Test - ad set", "PAUSED", "Launcher test", "OUTCOME_SALES"),
  fakeSet("22", "USA - old", "PAUSED", "Old_USA_Prospecting", "")
];
var FAKE_CATALOGS = [
  { id: "100000000000051", name: "NL catalog", sets: [["100000000000071", "NL - All products", 500], ["100000000000072", "NL - Clearance", 120]] },
  { id: "100000000000052", name: "DE catalog", sets: [["100000000000073", "DE - All products", 400]] },
  { id: "100000000000053", name: "Northwind | NL | Partner catalog", sets: [["100000000000074", "NL - Partner feed", 41000]] },
  { id: "100000000000054", name: "Global catalog", sets: [["100000000000075", "All products", 41000]] }
];
META.handle = function (method, path, p) {
  var m;
  if (method === "GET" && path === "me") return { body: { id: "100000000000091", name: "Northwind Ad Launcher" } };
  if (path === "me/adaccounts") return { body: { data: [
    { id: "act_" + NL, account_id: NL, name: "Northwind NL", account_status: 1, timezone_name: "Europe/Amsterdam" },
    { id: "act_" + TESTS, account_id: TESTS, name: "Northwind Tests", account_status: 1, timezone_name: "Europe/London" },
    { id: "act_100000000000013", account_id: "100000000000013", name: "Northwind PL", account_status: 1, timezone_name: "Europe/Warsaw" }] } };
  if ((m = /^act_(\d+)\/adsets$/.exec(path))) return { body: { data: FAKE_SETS[m[1]] || [] } };
  if (path === "me/accounts") return { body: { data: [{ id: "100000000000021", name: "Northwind", instagram_business_account: { id: "100000000000031", username: "northwind" } }] } };
  if (path === "100000000000001/owned_product_catalogs") return { body: { data: FAKE_CATALOGS.map(function (c) { return { id: c.id, name: c.name }; }) } };
  if ((m = /^(\d+)\/product_sets$/.exec(path))) return { body: { data: FAKE_CATALOGS.filter(function (c) { return c.id === m[1]; })[0].sets.map(function (s) { return { id: s[0], name: s[1], product_count: s[2] }; }) } };
  if (/\/adimages$/.test(path)) return { body: { images: { bytes: { hash: "hash" + (STATE.nextId++), url: "https://scontent/x.jpg" } } } };
  if (/\/adcreatives$/.test(path)) return { body: { id: "cr" + (STATE.nextId++) } };
  if (/\/ads$/.test(path) && method === "POST") { var id = "ad" + (STATE.nextId++); STATE.ads[id] = p; return { body: { id: id } }; }
  if (/^\d+\/ads$/.test(path) && method === "GET") return { body: { data: [] } };
  if (/\/adrules_library$/.test(path) && method === "POST") { var rid = String(880000000 + STATE.nextId++); STATE.rules = STATE.rules || {}; STATE.rules[rid] = p; return { body: { id: rid } }; }
  /* updating one of the sheet's rules (one rule per moment, ads join it); a rule Meta no longer has can't be updated */
  if (method === "POST" && /^88\d+$/.test(path)) {
    STATE.rules = STATE.rules || {};
    if (!STATE.rules[path] || (STATE.deleted || []).indexOf(path) >= 0) return { code: 400, body: { error: { message: "Unsupported post request. Object with ID '" + path + "' does not exist", code: 100, error_subcode: 33 } } };
    STATE.ruleUpdates = (STATE.ruleUpdates || 0) + 1; STATE.rules[path] = Object.assign({}, STATE.rules[path], p); return { body: { success: true } };
  }
  return null;
};

function headOf(c) { return c[1]; }
function colOf(sheetName, cols, k) { return colIndex(tab(sheetName).rows()[0], cols)[k] + 1; }
function putRow(sheetName, cols, r, values) { var sh = tab(sheetName), idx = colIndex(sh.rows()[0], cols); Object.keys(values).forEach(function (k) { sh.set(r, idx[k] + 1, values[k]); }); return r; }
function last3(list) { return list == null ? null : list.map(function (x) { return String(x).slice(12, 15); }); }
function adsetsAt(r) { return last3(optionsAt("Ads", ADS_COLS, r, "adset")); }
function setsAt(r) { return optionsAt("Ads", ADS_COLS, r, "productSet"); }
function groupsAt(r) { return optionsAt("Ads", ADS_COLS, r, "group"); }
function adCell(r, k) { return cell("Ads", ADS_COLS, r, k); }
function boxAt(r) { return !!(tab("Ads").rules["2:" + r] || {}).checkbox; }
function checkboxRule() { return SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build(); }
function typeIn(sheetName, cols, r, k, v) { var c = colOf(sheetName, cols, k); tab(sheetName).set(r, c, v); onEdit({ range: tab(sheetName).getRange(r, c) }); }
function clickOn(sheetName, cols, r, k) { onSelectionChange({ range: tab(sheetName).getRange(r, colOf(sheetName, cols, k)) }); }
function sentAd(name) { var hit = null; Object.keys(STATE.ads).forEach(function (id) { if (STATE.ads[id].name === name) hit = STATE.ads[id]; }); return hit; }
function datesOf(name) { var p = sentAd(name); return p ? [p.ad_schedule_start_time || "", p.ad_schedule_end_time || ""] : null; }
function setSetting(name, value) { var at = tab("Settings").rows().map(function (r) { return r[0]; }).indexOf(name) + 1; tab("Settings").set(at, 2, value); }

var VISUAL = "https://drive.google.com/file/d/1FeedNorthwindAAAAAAAAAAAAA/view";
var COPY = { body: "Fjord Wear is nieuw bij Northwind.", title: "Tot 60%", desc: "Jouw outlet", url: "https://www.northwind.nl/merken/fjord-wear", params: "?utm_source=facebook&utm_medium=paid", cta: "SHOP_NOW", feed: VISUAL };
var SET_002 = "200000000000002 - NL - Sales - WK44", SET_021 = "200000000000021 - Test - ad set";
var PS_NL = "100000000000071 - NL - All products", PS_NL_CLEAR = "100000000000072 - NL - Clearance", PS_DE = "100000000000073 - DE - All products";
var PS_PARTNER = "100000000000074 - NL - Partner feed", PS_MASTER = "100000000000075 - All products";
var DE_WARNING = "That product set is in the catalog \"DE catalog\", not a NL catalog.";
var PAUSED_NOTE = "Paused: check it in Ads Manager, then publish.";
var G_ALL = ["Sales", "Awareness", "Catalog", "Other", "Value"];

section("a sheet an older version left");
SS.sheets = []; SS.active = null;
function oldTab(name, head) { var sh = SS.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); return sh; }
oldTab("Ads", ADS_COLS.slice(0, 25).map(headOf)).getRange(2, 2, 999, 1).insertCheckboxes();
var LISTS_BEFORE = [
  ["Ad accounts", "", "Ad sets", "Account", "Campaign", "Status", "Catalog", "Product set", "Campaign type", "Dynamic creative", "", "Facebook Pages", "", "Instagram accounts", "", "Product sets", "Catalog", "Catalog name", "Products"],
  [TESTS_LABEL, "", SET_002, NL, "NL - Prospecting - Sales", "ACTIVE", "", "", "", "", "", "100000000000021 - Northwind", "", "100000000000031 - @northwind", "", PS_DE, "100000000000052", "DE catalog", "400"],
  [NL_LABEL, "", SET_021, TESTS, "Launcher test", "PAUSED", "", "", "", "", "", "", "", "", "", PS_NL, "100000000000051", "NL catalog", "500"],
  ["", "", "200000000000007 - DE - Awareness - Broad", NL, "DE - Awareness", "ACTIVE", "", "", "", "", "", "", "", "", "", "", "", "", ""]
];
SS.insertSheet("Lists").getRange(1, 1, 4, 19).setValues(LISTS_BEFORE);
oldTab("Cards", CARD_COLS.map(headOf));
oldTab("Ad set map", MAP_COLS.map(headOf));
SS.insertSheet("Settings").getRange(1, 1, 8, 2).setValues([["Setting", "Value"], ["API version", "v26.0"], ["Business ID", "100000000000001"], ["Ad accounts to list", TESTS + ", " + NL], ["Markets", "NL, DE, BE, UK, FR"],
  ["Default Facebook Page", "100000000000021 - Northwind"], ["Default Instagram account", "100000000000031 - @northwind"], ["Creative enhancements", "Off"]]);
oldTab("Log", ["Time", "Who", "Row ID", "What", "Result"]);
oldTab("Uploads", UPLOAD_COLS.map(headOf)).hideSheet();
/* the older script's dropdowns: every ad set and product set in the lists, on every row; a strict group list */
tab("Ads").getRange(2, 7, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(tab("Lists").getRange(2, 3, 3, 1), true).setAllowInvalid(true).build());
tab("Ads").getRange(2, 22, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(tab("Lists").getRange(2, 16, 3, 1), true).setAllowInvalid(true).build());
tab("Ads").getRange(2, 9, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(DEFAULT_GROUPS, true).setAllowInvalid(false).build());
putRow("Ads", ADS_COLS, 500, Object.assign({}, COPY, { key: "manual-1", launch: true, status: "Ready", account: NL_LABEL, adset: SET_002, market: "NL", group: "Value", name: "NL - typed by hand", format: "Single image", page: "100000000000021 - Northwind", ig: "100000000000031 - @northwind" }));
var rDash = setRow("Ads", ADS_COLS, Object.assign({}, COPY, { key: "auto-601-NL-Sales", launch: true, status: "Error", result: "That ad set belongs to another ad account. Pick the product set.", account: TESTS_LABEL, adset: "", market: "NL", group: "Sales",
  name: "NL - NewBrand - FjordWear - Static - WK47", format: "Collection", source: "Dashboard", sentBy: "Dashboard" }));
setRow("Ad set map", MAP_COLS, { account: TESTS_LABEL, market: "NL", group: "Sales", adset: SET_002, productSet: PS_DE });
setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "NL", group: "Value" });
ok("the appended row sits under 999 empty rows, on row 1001", [rDash, tab("Ads").getMaxRows(), tab("Ads").get(1000, 2), last3(optionsAt("Ads", ADS_COLS, 2, "adset")), optionsAt("Ads", ADS_COLS, 1001, "adset")], [1001, 1001, false, ["002", "021", "007"], null]);
onOpen();
ok("opening the sheet before Set up: no error, nothing built yet; the groups are the defaults and the Ad set map's own (Value)", [groupsAt(1001), optionsAt("Ads", ADS_COLS, 1001, "adset"), SS.getSheetByName("Choices")], [G_ALL, null, null]);

section("Set up the sheet, on the existing sheet");
setupSheet();
ok("Start date and End date are added at the end", [tab("Ads").rows()[0].length, tab("Ads").rows()[0].slice(-3)], [27, ["Last update", "Start date", "End date"]]);
ok("the filled rows move up to rows 2 and 3, still ticked", [2, 3].map(function (r) { return [adCell(r, "key"), adCell(r, "launch"), adCell(r, "name"), adCell(r, "feed")]; }),
  [["manual-1", true, "NL - typed by hand", VISUAL], ["auto-601-NL-Sales", true, "NL - NewBrand - FjordWear - Static - WK47", VISUAL]]);
ok("1,000 rows again and no FALSE left under the data, so the next row lands on row 4", [tab("Ads").getMaxRows(), tab("Ads").getLastRow(), tab("Ads").get(4, 2), tab("Ads").get(1000, 2)], [1000, 3, "", ""]);
ok("Launch is a checkbox on the rows that hold an ad, and on no empty row: Sheets would put FALSE there", [2, 3, 4, 1000].map(boxAt), [true, true, false, false]);
ok("the tabs, with the hidden list of choices", SS.sheets.map(function (s) { return s.name + (s.hidden ? " (hidden)" : ""); }), ["Ads", "Lists", "Cards", "Ad set map", "Settings", "Log", "Uploads (hidden)", "Requests", "Rules (hidden)", "Choices (hidden)"]);
ok("already linked, from the lists the sheet has: Northwind Tests + NL + Sales", [adsetsAt(3), setsAt(3), groupsAt(3)], [["021"], [PS_NL], G_ALL]);
ok("Northwind NL + NL + Value: no Value ad set there, so that market's ad sets", adsetsAt(2), ["002"]);
ok("an empty row offers everything", [adsetsAt(4), setsAt(4)], [["002", "007", "021"], [PS_DE, PS_NL]]);
ok("the Ad set map too; its Group is a suggestion, so a new group can be typed", [last3(optionsAt("Ad set map", MAP_COLS, 2, "adset")), optionsAt("Ad set map", MAP_COLS, 2, "productSet"), ruleAt("Ad set map", MAP_COLS, 2, "group").allowInvalid, ruleAt("Ads", ADS_COLS, 2, "group").allowInvalid], [["021"], [PS_NL], true, true]);
putRow("Ads", ADS_COLS, 2, { start: "2031-11-20" });
checkTicked();
ok("a date before the lists have the account's time zone: the row says what to do (and that its ad set looks like another group's)", [adCell(2, "status"), adCell(2, "result")], ["Error", "Refresh the lists from Meta, so the dates use the ad account's time zone. That ad set seems to be for Sales, not Value."]);
ok("the appended row: the ad set and the product set from the map don't fit", [adCell(3, "status"), adCell(3, "result")], ["Error", "That ad set belongs to another ad account. " + DE_WARNING]);
ok("summary of the check", SS.toasts.pop(), "0 of 2 ticked rows are ready.");
ok("nothing so far talked to Meta", META.calls.length, 0);
tab("Ads").set(2, 2, false); tab("Ads").set(3, 2, false);

section("Refresh lists from Meta");
PROPS.META_TOKEN = "EAAB" + "x".repeat(40);
refreshLists();
var REFRESH_CALLS = META.calls.length;
ok("summary and log", [SS.toasts.pop(), tab("Log").rows().slice(-1)[0].slice(3)], ["13 ad sets, 1 Pages, 5 product sets.", ["Refresh lists", "2 ad accounts, 13 ad sets, 1 Pages, 1 Instagram, 5 product sets"]]);
ok("the Lists tab now has the time zone and the campaign objective", tab("Lists").rows()[0],
  ["Ad accounts", "Time zone", "", "Ad sets", "Account", "Campaign", "Status", "Catalog", "Product set", "Campaign type", "Dynamic creative", "Objective", "", "Facebook Pages", "", "Instagram accounts", "", "Product sets", "Catalog", "Catalog name", "Products"]);
ok("each ad account with its time zone", tab("Lists").rows().slice(1, 4).map(function (r) { return r.slice(0, 2); }), [[NL_LABEL, "Europe/Amsterdam"], [TESTS_LABEL, "Europe/London"], ["", ""]]);
var KEYS = tab("Choices").rows()[0];
ok("one list of choices per ad account, market (Settings → Markets) and group (defaults + the map's), and one per market's product sets", [KEYS.length, KEYS[0], KEYS.indexOf("Ad set|" + NL + "|NL|Sales") > 0, KEYS.indexOf("Ad set|" + TESTS + "|DE|Catalog") > 0, KEYS.indexOf("Ad set|" + NL + "|NL|Value") > 0, KEYS.indexOf("Ad set|" + NL + "|NL|Other"), KEYS.slice(-6), tab("Choices").hidden],
  [96, "Ad set|||", true, true, true, -1, ["Product set|", "Product set|NL", "Product set|DE", "Product set|BE", "Product set|UK", "Product set|FR"], true]);
ok("the rows that were there follow the new lists", [adsetsAt(2), adsetsAt(3), last3(optionsAt("Ad set map", MAP_COLS, 2, "adset"))], [["003"], ["021", "022"], ["021", "022"]]);
ok("the ad account, Page and Instagram dropdowns still come from the Lists tab", [optionsAt("Ads", ADS_COLS, 2, "account"), optionsAt("Ads", ADS_COLS, 2, "page"), optionsAt("Ads", ADS_COLS, 2, "ig"), optionsAt("Ad set map", MAP_COLS, 2, "account")],
  [[NL_LABEL, TESTS_LABEL], ["100000000000021 - Northwind"], ["100000000000031 - @northwind"], [NL_LABEL, TESTS_LABEL]]);

section("each row's dropdowns follow its ad account, market and group");
var ALL13 = ["002", "003", "004", "005", "006", "007", "008", "009", "001", "010", "011", "021", "022"];
var NL_CHOICE = [PS_NL, PS_NL_CLEAR, PS_PARTNER], DE_CHOICE = [PS_DE], ANY_CHOICE = [PS_MASTER, PS_DE, PS_NL, PS_NL_CLEAR, PS_PARTNER];
var NL_ALL = ["002", "003", "004", "005", "006", "001"];
var CASES = [
  ["Northwind NL, NL, Sales: active first", NL_LABEL, "NL", "Sales", ["002", "001"], NL_CHOICE, G_ALL],
  ["the bare account id another tool sends, NL, Value", NL, "NL", "Value", ["003"], NL_CHOICE, G_ALL],
  ["NL, Awareness", NL_LABEL, "NL", "Awareness", ["004"], NL_CHOICE, G_ALL],
  ["NL, Catalog", NL_LABEL, "NL", "Catalog", ["006"], NL_CHOICE, G_ALL],
  ["NL, Other: every NL ad set, the Retention one too", NL_LABEL, "NL", "Other", NL_ALL, NL_CHOICE, G_ALL],
  ["NL, no group yet", NL_LABEL, "NL", "", NL_ALL, NL_CHOICE, G_ALL],
  ["NL, a group the team typed that neither the defaults nor the map have: any NL ad set", NL_LABEL, "NL", "Brand", NL_ALL, NL_CHOICE, G_ALL],
  ["DE, Sales", NL_LABEL, "DE", "Sales", ["008"], DE_CHOICE, G_ALL],
  ["DE, Awareness", NL_LABEL, "DE", "Awareness", ["007"], DE_CHOICE, G_ALL],
  ["BE, Sales: the market is read from the campaign name", NL_LABEL, "BE", "Sales", ["009"], ANY_CHOICE, G_ALL],
  ["UK, Sales: no UK ad set and no UK catalog, so the account's Sales ad sets and every product set", NL_LABEL, "UK", "Sales", ["002", "008", "009", "001"], ANY_CHOICE, G_ALL],
  ["Northwind Tests, NL, Sales: only that account's ad sets", TESTS_LABEL, "NL", "Sales", ["021", "022"], NL_CHOICE, G_ALL],
  ["only the ad account picked", TESTS_LABEL, "", "", ["021", "022"], ANY_CHOICE, G_ALL],
  ["nothing picked yet", "", "", "", ALL13, ANY_CHOICE, G_ALL],
  ["an ad account that isn't in the lists, a market that isn't in Settings", "100000000000013 - Northwind PL", "PL", "", ALL13, ANY_CHOICE, G_ALL]
];
var CASE_ROWS = CASES.map(function (c, i) { return setRow("Ads", ADS_COLS, { key: "case-" + (i + 1), launch: false, account: c[1], market: c[2], group: c[3], name: c[0] }); });
ok("the next appended row lands right under the two rows that were there", CASE_ROWS[0], 4);
ok("a row another tool just added still offers everything, and its Launch is a plain FALSE", [adsetsAt(CASE_ROWS[0]), boxAt(CASE_ROWS[0]), adCell(CASE_ROWS[0], "launch")], [ALL13, false, false]);
onOpen();
ok("opening the sheet turns the bare account number into the dropdown's wording; an account the lists don't have stays as it was", [adCell(CASE_ROWS[1], "account"), adCell(CASE_ROWS[CASES.length - 1], "account")], [NL_LABEL, "100000000000013 - Northwind PL"]);
ok("opening the sheet gives those rows their Launch checkbox, and no row under them", [boxAt(CASE_ROWS[0]), boxAt(CASE_ROWS[CASES.length - 1]), boxAt(CASE_ROWS[CASES.length - 1] + 1), tab("Ads").getLastRow() - CASE_ROWS[CASES.length - 1]], [true, true, false, 0]);
CASES.forEach(function (c, i) { ok(c[0], [adsetsAt(CASE_ROWS[i]), setsAt(CASE_ROWS[i]), groupsAt(CASE_ROWS[i])], [c[4], c[5], c[6]]); });
ok("opening the sheet also filled their empty Ad set cells: the live ad set whose names have the market and the group word, in one campaign", [adCell(CASE_ROWS[0], "adset"), adCell(CASE_ROWS[1], "adset"), adCell(CASE_ROWS[9], "adset"), adCell(CASE_ROWS[4], "adset"), adCell(CASE_ROWS[6], "adset"), adCell(CASE_ROWS[10], "adset")],
  [SET_002, "200000000000003 - NL - Value - WK40", "200000000000009 - Broad - WK44", "", "", ""]);
var mapDE = setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "DE", group: "Awareness" });
onOpen();
ok("the Ad set map narrows the same way", [last3(optionsAt("Ad set map", MAP_COLS, mapDE, "adset")), optionsAt("Ad set map", MAP_COLS, mapDE, "productSet"), optionsAt("Ad set map", MAP_COLS, mapDE, "group"), optionsAt("Ad set map", MAP_COLS, 2, "productSet")],
  [["007"], DE_CHOICE, G_ALL, NL_CHOICE]);

section("changing a row's ad account, market or group");
var FIT = { launch: false, account: NL_LABEL, market: "NL", group: "Sales", adset: SET_002, productSet: PS_NL };
function fitRow(key, more) { return setRow("Ads", ADS_COLS, Object.assign({ key: key, name: key }, FIT, more || {})); }
var e1 = fitRow("edit-1");
ok("before: what the row holds is in its lists", [adsetsAt(e1), setsAt(e1)], [ALL13, ANY_CHOICE]);
typeIn("Ads", ADS_COLS, e1, "account", TESTS_LABEL);
ok("another ad account: the ad set that isn't in it is emptied (none of that account's has NL and Sales to pick), the product set stays", [adCell(e1, "adset"), adCell(e1, "productSet"), adCell(e1, "group"), adsetsAt(e1)], ["", PS_NL, "Sales", ["021", "022"]]);
var e2 = fitRow("edit-2");
typeIn("Ads", ADS_COLS, e2, "market", "DE");
ok("another market: the ad set and the product set of the old market are emptied, and the new market's live Sales ad set comes in", [adCell(e2, "adset"), adCell(e2, "productSet"), adCell(e2, "group"), adsetsAt(e2), setsAt(e2)], ["200000000000008 - DE - Sales - WK44", "", "Sales", ["008"], DE_CHOICE]);
var e3 = fitRow("edit-3", { productSet: PS_DE });
typeIn("Ads", ADS_COLS, e3, "market", "BE");
ok("groups don't depend on the market: the group stays; a product set that fits the new market stays", [adCell(e3, "group"), adCell(e3, "adset"), adCell(e3, "productSet"), groupsAt(e3), adsetsAt(e3)], ["Sales", "200000000000009 - Broad - WK44", PS_DE, G_ALL, ["009"]]);
var e4 = fitRow("edit-4");
typeIn("Ads", ADS_COLS, e4, "group", "Other");
ok("Other takes any ad set of the market, so the ad set stays", [adCell(e4, "adset"), adsetsAt(e4)], [SET_002, NL_ALL]);
typeIn("Ads", ADS_COLS, e4, "group", "Value");
ok("a group whose list hasn't the ad set empties it and picks the live Value one; the product set stays", [adCell(e4, "adset"), adCell(e4, "productSet"), adsetsAt(e4)], ["200000000000003 - NL - Value - WK40", PS_NL, ["003"]]);
var e5 = fitRow("edit-5", { market: "DE" });
onEdit({ range: tab("Ads").getRange(e5, colOf("Ads", ADS_COLS, "account"), 1, 17) });
ok("a whole pasted row keeps what was pasted; only its lists are narrowed", [adCell(e5, "adset"), adCell(e5, "productSet"), adCell(e5, "group"), adsetsAt(e5), setsAt(e5)], [SET_002, PS_NL, "Sales", ["008"], DE_CHOICE]);
var e6 = fitRow("edit-6"), e7 = fitRow("edit-7");
tab("Ads").set(e6, colOf("Ads", ADS_COLS, "market"), "DE");
onEdit({ range: tab("Ads").getRange(e6, colOf("Ads", ADS_COLS, "market"), 2, 1) });
ok("several rows at once: each row on its own", [e7 - e6, adCell(e6, "adset"), adCell(e7, "adset"), adsetsAt(e6), adsetsAt(e7)], [1, "200000000000008 - DE - Sales - WK44", SET_002, ["008"], ["002", "001"]]);
var w0 = tab("Ads").ruleWrites;
tab("Ads").set(e7, colOf("Ads", ADS_COLS, "name"), "renamed");
onEdit({ range: tab("Ads").getRange(e7, colOf("Ads", ADS_COLS, "name")) });
onEdit({ range: tab("Ads").getRange(1, colOf("Ads", ADS_COLS, "market")) });
onEdit({ range: tab("Cards").getRange(2, 1) });
onEdit({}); onEdit();
ok("an edit elsewhere (the ad name, the header row, the Cards tab) touches no dropdown", [tab("Ads").ruleWrites - w0, tab("Cards").ruleWrites, adCell(e7, "adset")], [0, 0, SET_002]);
var m2 = setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "NL", group: "Sales", adset: SET_002, productSet: PS_NL });
typeIn("Ad set map", MAP_COLS, m2, "account", TESTS_LABEL);
ok("the Ad set map does the same", [cell("Ad set map", MAP_COLS, m2, "adset"), cell("Ad set map", MAP_COLS, m2, "productSet"), last3(optionsAt("Ad set map", MAP_COLS, m2, "adset"))], ["", PS_NL, ["021", "022"]]);

section("a row another tool adds while the sheet is open");
var o1 = setRow("Ads", ADS_COLS, { key: "auto-1-NL-Sales", launch: false, account: NL, market: "NL", group: "Sales", name: "sent while open" });
var w1 = tab("Ads").ruleWrites;
ok("until someone clicks in it: the full lists", [adsetsAt(o1), setsAt(o1)], [ALL13, ANY_CHOICE]);
ok("the tool wrote the ad account as a bare number, and Launch as a plain FALSE", [adCell(o1, "account"), boxAt(o1)], [NL, false]);
clickOn("Ads", ADS_COLS, o1, "adset");
ok("a click on its ad set cell narrows that list (and the row gets its Launch checkbox: two rules written) and fills its empty cells", [adsetsAt(o1), tab("Ads").ruleWrites - w1, boxAt(o1), adCell(o1, "adset"), adCell(o1, "page")], [["002", "001"], 2, true, SET_002, "100000000000021 - Northwind"]);
ok("the click also gives the ad account the dropdown's own wording, so Sheets no longer marks the cell as invalid", [adCell(o1, "account"), optionsAt("Ads", ADS_COLS, o1, "account").indexOf(adCell(o1, "account")) >= 0], [NL_LABEL, true]);
clickOn("Ads", ADS_COLS, o1, "adset");
ok("a second click writes nothing", tab("Ads").ruleWrites - w1, 2);
clickOn("Ads", ADS_COLS, o1, "productSet");
ok("the product set cell the same way", [setsAt(o1), tab("Ads").ruleWrites - w1], [NL_CHOICE, 3]);
var o2 = setRow("Ads", ADS_COLS, { key: "auto-1-BE-Sales", launch: false, account: NL, market: "BE", group: "Sales", name: "sent while open, BE" });
var BOX_BEFORE = boxAt(o2);
clickOn("Ads", ADS_COLS, o2, "name");
ok("a click anywhere in the row, here on its ad name, turns the plain FALSE into a checkbox and names the account", [BOX_BEFORE, boxAt(o2), adCell(o2, "launch"), adCell(o2, "account")], [false, true, false, NL_LABEL]);
clickOn("Ads", ADS_COLS, o2, "group");
ok("and the group cell offers the same groups for every market", groupsAt(o2), G_ALL);
var w2 = tab("Ads").ruleWrites;
clickOn("Ads", ADS_COLS, o2, "launch");
clickOn("Ads", ADS_COLS, o2 + 5, "launch");
clickOn("Ads", ADS_COLS, o2, "name");
onSelectionChange({ range: tab("Ads").getRange(o1, colOf("Ads", ADS_COLS, "adset"), 2, 1) });
onSelectionChange({ range: tab("Ads").getRange(1, colOf("Ads", ADS_COLS, "adset")) });
onSelectionChange({ range: tab("Cards").getRange(2, 1) });
onSelectionChange({}); onSelectionChange();
ok("a second click, the Launch cell of an empty row, other cells, a block of cells, the header row, another tab: nothing", [tab("Ads").ruleWrites - w2, last3(optionsAt("Ads", ADS_COLS, o2, "adset")), boxAt(o2 + 5), adCell(o2 + 5, "launch"), tab("Ads").getLastRow()], [0, ALL13, false, "", o2]);

section("a row typed by hand");
var h1 = o2 + 2;
typeIn("Ads", ADS_COLS, h1, "name", "typed by hand");
ok("the row someone starts typing in gets its Launch checkbox, unticked; the empty row above it gets none", [boxAt(h1), adCell(h1, "launch"), boxAt(h1 - 1), adCell(h1 - 1, "launch")], [true, false, false, ""]);
tab("Ads").set(h1, 2, true);
typeIn("Ads", ADS_COLS, h1, "name", "");
ok("a row with only its Launch ticked still counts as a row", [boxAt(h1), adCell(h1, "launch")], [true, true]);
tab("Ads").set(h1, 2, false);
onEdit({ range: tab("Ads").getRange(h1, 2) });
ok("emptied: the checkbox and its FALSE go, so the next appended row lands right under the last ad", [boxAt(h1), adCell(h1, "launch"), tab("Ads").getLastRow()], [false, "", o2]);
ok("none of this talked to Meta", META.calls.length, REFRESH_CALLS);

section("the appended row, once the map fits");
var MAP_ROW_OPTIONS = [optionsAt("Ad set map", MAP_COLS, 2, "adset"), optionsAt("Ad set map", MAP_COLS, 2, "productSet")];
ok("the map row's dropdowns hold a Northwind Tests ad set and an NL product set", [MAP_ROW_OPTIONS[0].indexOf(SET_021) >= 0, MAP_ROW_OPTIONS[1].indexOf(PS_NL) >= 0, MAP_ROW_OPTIONS[0].indexOf(SET_002), MAP_ROW_OPTIONS[1].indexOf(PS_DE)], [true, true, -1, -1]);
tab("Ad set map").set(2, colOf("Ad set map", MAP_COLS, "adset"), SET_021);
tab("Ad set map").set(2, colOf("Ad set map", MAP_COLS, "productSet"), PS_NL);
setRow("Ad set map", MAP_COLS, { account: NL_LABEL, market: "NL", group: "Sales", adset: SET_002, productSet: PS_NL });
DRIVE["1FeedNorthwindAAAAAAAAAAAAA"] = { mime: "image/png", name: "1x1 NL.png" };
tab("Ads").set(3, 2, true);
checkTicked();
ok("Check: ready", [adCell(3, "status"), adCell(3, "result"), SS.toasts.pop(), META.calls.length, adCell(3, "adset"), adCell(3, "productSet")], ["Checked", "OK", "1 of 1 ticked rows are ready.", REFRESH_CALLS, SET_021, PS_NL]);

section("start and end dates");
var COMMON = Object.assign({}, COPY, { launch: true, status: "Ready", account: NL_LABEL, market: "NL", group: "Sales", format: "Single image" });
var DATED = [
  { key: "s1", name: "S1 both dates", start: "2031-11-20", end: "2031-11-22" },
  { key: "s2", name: "S2 start only, typed with a T", start: "2031-07-03T01:00" },
  { key: "s3", name: "S3 end only, a date cell", end: new Date("2031-11-22T00:00:00+01:00") },
  { key: "s4", name: "S4 start with a time, a date cell", start: new Date("2031-11-20T09:30:00+01:00") },
  { key: "s5", name: "S5 end before start", start: "2031-11-22", end: "2031-11-20" },
  { key: "s6", name: "S6 end in the past", end: "2020-01-01" },
  { key: "s7", name: "S7 start in the past", start: "2020-01-01", end: "2031-11-22" },
  { key: "s8", name: "S8 not a date", start: "20/11/2031" },
  { key: "s9", name: "S9 awareness", group: "Awareness", adset: "200000000000004 - NL - Reach - Broad", start: "2031-11-20" },
  { key: "s10", name: "S10 no dates" },
  { key: "s11", name: "S11 Northwind Tests", account: TESTS_LABEL, start: new Date("2031-11-20T09:30:00+01:00") },
  /* as another tool may send it: the start day as text, End date written empty when there is no end */
  { key: "s12", name: "S12 from another tool, no end", start: "2031-11-25", end: "" }
];
var DATED_ROWS = {};
DATED.forEach(function (d) { DATED_ROWS[d.key] = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, d)); });
createTicked();
ok("summary", SS.toasts.pop(), "10 created (paused), 3 with errors.");
ok("both dates, in the ad account's time: the end day runs until 23:59", [datesOf("S1 both dates"), adCell(DATED_ROWS.s1, "status"), adCell(DATED_ROWS.s1, "result")],
  [["2031-11-20T00:00:00+0100", "2031-11-22T23:59:00+0100"], "Created (paused)", "Runs 20 Nov 2031 00:00 to 22 Nov 2031 23:59, Amsterdam time. " + PAUSED_NOTE]);
ok("start only, as text with a time (summer time)", [datesOf("S2 start only, typed with a T"), adCell(DATED_ROWS.s2, "result")], [["2031-07-03T01:00:00+0200", ""], "Starts 3 Jul 2031 01:00, Amsterdam time. " + PAUSED_NOTE]);
ok("end only, as a date cell", [datesOf("S3 end only, a date cell"), adCell(DATED_ROWS.s3, "result")], [["", "2031-11-22T23:59:00+0100"], "Ends 22 Nov 2031 23:59, Amsterdam time. " + PAUSED_NOTE]);
ok("a date cell with a time", [datesOf("S4 start with a time, a date cell"), adCell(DATED_ROWS.s4, "result")], [["2031-11-20T09:30:00+0100", ""], "Starts 20 Nov 2031 09:30, Amsterdam time. " + PAUSED_NOTE]);
ok("end before start: no ad", [datesOf("S5 end before start"), adCell(DATED_ROWS.s5, "status"), adCell(DATED_ROWS.s5, "result")], [null, "Error", "End date must be after the start date."]);
ok("end in the past: no ad", [datesOf("S6 end in the past"), adCell(DATED_ROWS.s6, "status"), adCell(DATED_ROWS.s6, "result")], [null, "Error", "End date is in the past."]);
ok("start in the past: made without a start, the row says so", [datesOf("S7 start in the past"), adCell(DATED_ROWS.s7, "result")],
  [["", "2031-11-22T23:59:00+0100"], "Start date is in the past: the ad starts when you publish it. Ends 22 Nov 2031 23:59, Amsterdam time. " + PAUSED_NOTE]);
ok("not a date: no ad", [datesOf("S8 not a date"), adCell(DATED_ROWS.s8, "status"), adCell(DATED_ROWS.s8, "result")], [null, "Error", "Start date isn't a date: use 2026-11-20 or 2026-11-20 09:00."]);
var S9_RULE = (function () { var k = Object.keys(STATE.rules || {}); return k.length === 1 ? STATE.rules[k[0]] : null; })(), S9_AD = Object.keys(STATE.ads).filter(function (k) { return STATE.ads[k].name === "S9 awareness"; })[0];
ok("a campaign whose objective is Awareness: no dates on the ad, a Meta rule switches it on at the start", [datesOf("S9 awareness"), sentAd("S9 awareness").adset_id, adCell(DATED_ROWS.s9, "status"), adCell(DATED_ROWS.s9, "result")],
  [["", ""], "200000000000004", "Created (paused)", "A Meta rule switches it on 20 Nov 2031 00:00, Amsterdam time (within about half an hour). Paused until its rule switches it on: check it in Ads Manager before then."]);
ok("the rule: only that ad, switched on in its window, made in the ad's own account; the Rules tab keeps it", [J(S9_RULE.evaluation_spec).filters[0].value, J(S9_RULE.evaluation_spec).filters[2].value, J(S9_RULE.execution_spec).execution_type, callsTo(/adrules_library$/)[0].path, S9_RULE.name,
  tab("Rules").isSheetHidden(), cell("Rules", RULE_COLS, 2, "adId"), cell("Rules", RULE_COLS, 2, "kind"), cell("Rules", RULE_COLS, 2, "from")],
  [[S9_AD], [Date.UTC(2031, 10, 19, 23) / 1000, Date.UTC(2031, 10, 20, 2) / 1000], "UNPAUSE", "act_" + NL + "/adrules_library", "Ad launcher · on 20 Nov 2031 00:00 · S9 awareness", true, S9_AD, "on", Date.UTC(2031, 10, 19, 23) / 1000]);
ok("no dates: neither field is sent", [Object.keys(sentAd("S10 no dates")).filter(function (k) { return /schedule/.test(k); }), adCell(DATED_ROWS.s10, "result")], [[], PAUSED_NOTE]);
ok("Northwind Tests: the same clock time, in that account's time zone", [datesOf("S11 Northwind Tests"), sentAd("S11 Northwind Tests").adset_id, adCell(DATED_ROWS.s11, "result")],
  [["2031-11-20T09:30:00+0000", ""], "200000000000021", "Starts 20 Nov 2031 09:30, London time. " + PAUSED_NOTE]);
ok("a row without an end: only the start goes to Meta, the ad runs on after it", [datesOf("S12 from another tool, no end"), Object.keys(sentAd("S12 from another tool, no end")).filter(function (k) { return /schedule/.test(k); }), adCell(DATED_ROWS.s12, "status"), adCell(DATED_ROWS.s12, "result")],
  [["2031-11-25T00:00:00+0100", ""], ["ad_schedule_start_time"], "Created (paused)", "Starts 25 Nov 2031 00:00, Amsterdam time. " + PAUSED_NOTE]);
var DASH_AD = sentAd("NL - NewBrand - FjordWear - Static - WK47"), DASH_CREATIVE = callsTo(/adcreatives$/)[0];
ok("the appended row became a paused Collection ad in the Northwind Tests ad set, with the map's product set", [DASH_AD.adset_id, DASH_AD.status, DASH_CREATIVE.path, J(DASH_CREATIVE.params.creative_sourcing_spec), adCell(3, "status"), adCell(3, "result"), adCell(3, "launch")],
  ["200000000000021", "PAUSED", "act_" + TESTS + "/adcreatives", { associated_product_set_id: "100000000000071" }, "Created (paused)", PAUSED_NOTE, false]);
ok("every ad is paused; the visual is uploaded once per ad account", [Object.keys(STATE.ads).length, Object.keys(STATE.ads).filter(function (k) { return STATE.ads[k].status !== "PAUSED"; }).length, callsTo(/adimages$/).length], [10, 0, 2]);
var WRITES = {};
META.calls.forEach(function (c) { if (c.method !== "GET") WRITES[c.path.replace(/^act_\d+\//, "")] = true; });
ok("the only things written to Meta: images, creatives, ads and the Awareness ad's rule", Object.keys(WRITES).sort(), ["adcreatives", "adimages", "adrules_library", "ads"]);
ok("a row keeps its dates after the ad is made", [adCell(DATED_ROWS.s1, "start"), adCell(DATED_ROWS.s1, "end")], ["2031-11-20", "2031-11-22"]);

section("Check ticked rows");
["s5", "s6", "s8"].forEach(function (k) { tab("Ads").set(DATED_ROWS[k], 2, false); });
var g1 = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "g1", name: "G1 a DE ad set on an NL row", adset: "200000000000008 - DE - Sales - WK44" }));
var g2 = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "g2", name: "G2 a DE product set on an NL row", format: "Collection", productSet: PS_DE }));
var g3 = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "g3", name: "G3 dated", start: "2031-11-20", end: "2031-11-22" }));
var g4 = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "g4", name: "G4 plain" }));
var g5 = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "g5", name: "G5 an Awareness ad set on a Sales row", adset: "200000000000004 - NL - Reach - Broad" }));
var c0 = META.calls.length;
checkTicked();
ok("an ad set of another market: a warning, not an error", [adCell(g1, "status"), adCell(g1, "result")], ["Checked", "That ad set seems to be for DE, not NL."]);
ok("a product set in another market's catalog: a warning", [adCell(g2, "status"), adCell(g2, "result")], ["Checked", DE_WARNING]);
ok("a dated row says when it will run", [adCell(g3, "status"), adCell(g3, "result")], ["Checked", "Runs 20 Nov 2031 00:00 to 22 Nov 2031 23:59, Amsterdam time."]);
ok("a plain row", [adCell(g4, "status"), adCell(g4, "result")], ["Checked", "OK"]);
ok("an ad set whose names name another group: a warning", [adCell(g5, "status"), adCell(g5, "result")], ["Checked", "That ad set seems to be for Awareness, not Sales."]);
ok("the check narrows the rows it reads and never talks to Meta", [SS.toasts.pop(), META.calls.length - c0, adsetsAt(g4), setsAt(g4)], ["5 of 5 ticked rows are ready.", 0, ["002", "001"], NL_CHOICE]);

section("Set up the sheet again");
var BEFORE = [tab("Ads").getLastRow(), tab("Ads").getMaxRows(), adCell(2, "key"), adCell(3, "key"), adCell(g4, "key"), adsetsAt(CASE_ROWS[1]), adsetsAt(e2), setsAt(e2), groupsAt(e3), tab("Ads").rows()[0].length, SS.sheets.length];
setupSheet();
ok("nothing moves and the dropdowns stay narrowed", [tab("Ads").getLastRow(), tab("Ads").getMaxRows(), adCell(2, "key"), adCell(3, "key"), adCell(g4, "key"), adsetsAt(CASE_ROWS[1]), adsetsAt(e2), setsAt(e2), groupsAt(e3), tab("Ads").rows()[0].length, SS.sheets.length], BEFORE);
ok("and they are what they should be", [BEFORE[1], BEFORE[2], BEFORE[5], BEFORE[6], BEFORE[8], BEFORE[9], BEFORE[10]], [1000, "manual-1", ["003"], ["008"], G_ALL, 27, 10]);

section("the sheet as a Launch checkbox on every row left it: a FALSE on every row");
/* a checkbox rule on all 999 rows: on a real sheet every empty one then holds FALSE again */
var LAST_AD = tab("Ads").getLastRow();
tab("Ads").getRange(2, 2, tab("Ads").getMaxRows() - 1, 1).setDataValidation(checkboxRule());
ok("every empty row holds FALSE again, so the next appended row would land on row 1001", [tab("Ads").get(LAST_AD + 1, 2), tab("Ads").get(1000, 2), tab("Ads").getLastRow()], [false, false, 1000]);
onOpen();
ok("opening the sheet leaves those rows for Set up or Refresh", [tab("Ads").getLastRow(), boxAt(1000)], [1000, true]);
setupSheet();
ok("Set up: the FALSE and the checkbox are gone from the empty rows, the ads keep theirs", [tab("Ads").getLastRow(), tab("Ads").getMaxRows(), tab("Ads").get(LAST_AD + 1, 2), boxAt(LAST_AD + 1), boxAt(1000), boxAt(2), boxAt(LAST_AD), adCell(2, "key"), adCell(LAST_AD, "key")],
  [LAST_AD, 1000, "", false, false, true, true, "manual-1", "g5"]);
tab("Ads").getRange(2, 2, tab("Ads").getMaxRows() - 1, 1).setDataValidation(checkboxRule());
var rFar = setRow("Ads", ADS_COLS, { key: "auto-9-NL-Sales", launch: true, account: NL, market: "NL", group: "Sales", name: "sent to the broken sheet" });
refreshLists();
SS.toasts.pop();
ok("Refresh does the same, also before Set up: the row that landed on row 1001 moves up under the last ad", [rFar, adCell(LAST_AD + 1, "key"), boxAt(LAST_AD + 1), tab("Ads").getLastRow(), tab("Ads").getMaxRows(), tab("Ads").get(LAST_AD + 2, 2), boxAt(LAST_AD + 2), adsetsAt(LAST_AD + 1)],
  [1001, "auto-9-NL-Sales", true, LAST_AD + 1, 1000, "", false, ["002", "001"]]);
ok("and the next appended row lands right under it", setRow("Ads", ADS_COLS, { key: "auto-10-NL-Sales", launch: true, account: NL, market: "NL", group: "Sales", name: "the next one" }), LAST_AD + 2);

section("the settings on a sheet that had only some of them");
var SETTING_NAMES = tab("Settings").rows().map(function (r) { return r[0]; });
ok("Set up added every missing setting and each market's Page, all-products and website row once, under the settings that were there; what was filled in stays", [SETTING_NAMES.length, SETTING_NAMES.slice(0, 8), SETTING_NAMES.filter(function (n) { return n === "Facebook Page NL"; }).length, SETTING_NAMES.filter(function (n) { return n === "All products UK"; }).length, SETTING_NAMES.filter(function (n) { return n === "Website FR"; }).length, SETTING_NAMES.filter(function (n) { return n === "Enhance CTA"; }).length, tab("Settings").rows()[5]],
  [32, ["Setting", "API version", "Business ID", "Ad accounts to list", "Markets", "Default Facebook Page", "Default Instagram account", "Creative enhancements"], 1, 1, 1, 1, ["Default Facebook Page", "100000000000021 - Northwind"]]);

section("filling empty cells: ad set, Page, Instagram account, product set");
var NL_PAGE = "100000000000021 - Northwind", DE_PAGE = "100000000000022 - Northwind", BE_PAGE = "100000000000024 - Northwind", IG = "100000000000031 - @northwind";
setSetting("Facebook Page NL", NL_PAGE); setSetting("Facebook Page DE", DE_PAGE); setSetting("Facebook Page BE", BE_PAGE); setSetting("Facebook Page UK", NL_PAGE);
setSetting("All products NL", PS_NL); setSetting("Website NL", "https://northwind.nl");
FAKE_SETS[NL].push(
  fakeSet("31", "NL - Broad - WK32", "ACTIVE", "NL - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("32", "NL - Value - WK24", "ACTIVE", "NL - Prospecting - Value", "OUTCOME_SALES"),
  fakeSet("33", "UK - Broad - WK39", "ACTIVE", "GB - Prospecting - Sales", "OUTCOME_SALES"),
  fakeSet("34", "NL - Broad - WK20", "PAUSED", "NL - Prospecting - Sales", "OUTCOME_SALES"));
FAKE_CATALOGS[0].sets.push(["100000000000076", "Dresses", 152]);
FAKE_CATALOGS.push({ id: "100000000000055", name: "UK catalog", sets: [["100000000000077", "UK - Festive Outfits", 711], ["100000000000078", "UK - All products", 1698]] });
var LIVE_SALES = "200000000000031 - NL - Broad - WK32", LIVE_VALUE = "200000000000032 - NL - Value - WK24", LIVE_UK = "200000000000033 - UK - Broad - WK39";
var PS_DRESS = "100000000000076 - Dresses", PS_FESTIVE_UK = "100000000000077 - UK - Festive Outfits";
refreshLists();
SS.toasts.pop();
var cFill = META.calls.length;
var FEST = { launch: true, status: "Ready", account: NL, format: "Collection", body: "December has a dress code.", title: "Festive Edit: tot 85% korting", url: "https://www.northwind.nl/women/collections/festive",
  source: "WEEK 48 - Festive edit", sentBy: "Dashboard", feed: VISUAL, start: "2031-11-23" };
function sent(key, more) { return setRow("Ads", ADS_COLS, Object.assign({}, FEST, { key: key }, more)); }
var f1 = sent("auto-77-NL-Sales", { market: "NL", group: "Sales", name: "NL - Campaign - FestiveEdit - Collection - WK48" });
var f2 = sent("auto-78-NL-Value", { market: "NL", group: "Value", name: "NL - Category - Dresses - Collection - WK48", title: "Jurken tot 70% korting", url: "https://www.northwind.nl/women/dresses", source: "WEEK 48 - Category - Dresses" });
var f3 = sent("auto-77-UK-Sales", { market: "UK", group: "Sales", name: "UK - Campaign - FestiveOutfits - Collection - WK48", title: "Festive Edit: up to 85% off", url: "https://www.northwind.co.uk/women/collections/festive" });
var f4 = sent("auto-77-BE-Sales", { market: "BE", group: "Sales", name: "BE - Campaign - FestiveEdit - Collection - WK48" });
var f5 = sent("auto-79-NL-Catalog", { market: "NL", group: "Catalog", format: "Catalog", name: "NL - Retargeting - Catalog - Catalog - WK48", title: "", url: "", source: "" });
var f6 = sent("auto-80-NL-Sales", { market: "NL", group: "Sales", format: "Single image", name: "NL - Campaign - Gift - Image - WK48" });
ok("rows sent while the sheet is closed: nothing filled yet", [adCell(f1, "adset"), adCell(f1, "page"), adCell(f1, "productSet")], ["", "", ""]);
var logBefore = tab("Log").getLastRow();
onOpen();
ok("opening the sheet fills them; NL Sales follows the Ad set map's row (the team's own pick) and that row's product set", [adCell(f1, "adset"), adCell(f1, "page"), adCell(f1, "ig"), adCell(f1, "productSet")], [SET_002, NL_PAGE, IG, PS_NL]);
ok("NL Value: the newest live ad set of the one campaign whose names have NL and Value, and the set named in the ad (Dresses)", [adCell(f2, "adset"), adCell(f2, "page"), adCell(f2, "productSet")], [LIVE_VALUE, NL_PAGE, PS_DRESS]);
ok("UK: its live ad set (GB in the campaign name counts as UK), the UK Page (here the NL one) and the set named in the ad", [adCell(f3, "adset"), adCell(f3, "page"), adCell(f3, "productSet")], [LIVE_UK, NL_PAGE, PS_FESTIVE_UK]);
ok("BE: its live Sales ad set, its Page; no catalog of its own, no set named in the ad and no all-products setting: no product set", [adCell(f4, "adset"), adCell(f4, "page"), adCell(f4, "ig"), adCell(f4, "productSet")], ["200000000000009 - Broad - WK44", BE_PAGE, IG, ""]);
ok("a Catalog row: the live ad set whose names have Catalog, and Settings → All products NL", [adCell(f5, "adset"), adCell(f5, "productSet")], ["200000000000006 - NL - Catalog - Broad", PS_NL]);
ok("a single image gets no product set", [adCell(f6, "adset"), adCell(f6, "productSet")], [SET_002, ""]);
var LOG_FILL = tab("Log").rows().slice(logBefore).filter(function (r) { return r[3] === "Filled"; });
ok("the Log says what was filled and why, one line per row", [LOG_FILL.length >= 6, LOG_FILL.filter(function (r) { return r[2] === "auto-78-NL-Value"; })[0][4]],
  [true, "Ad set: " + LIVE_VALUE + " (auto-picked: the live ad set in NL - Prospecting - Value); Facebook Page: " + NL_PAGE + " (Settings); Instagram account: " + IG + " (Settings); Product set: " + PS_DRESS + " (its name is in the ad name)"]);
tab("Ad set map").rows().forEach(function (r, i) { var o = rowObj(r, colIndex(tab("Ad set map").rows()[0], MAP_COLS)); if (i && idOf(o.account) === NL && o.market === "NL" && o.group === "Sales") tab("Ad set map").set(i + 1, colOf("Ad set map", MAP_COLS, "adset"), ""); });
var f7 = sent("auto-81-NL-Sales", { market: "NL", group: "Sales", name: "NL - Campaign - FestiveEdit - Collection - WK48" });
clickOn("Ads", ADS_COLS, f7, "name");
ok("without that map row, a row sent while the sheet is open fills at the first click: the newest live ad set of the campaign, not the switched-off one", [adCell(f7, "adset"), adCell(f7, "page"), adCell(f7, "productSet")], [LIVE_SALES, NL_PAGE, PS_NL]);
tab("Ads").set(f6, colOf("Ads", ADS_COLS, "adset"), "200000000000003 - NL - Value - WK40");
clickOn("Ads", ADS_COLS, f6, "name");
ok("what someone picks stays", adCell(f6, "adset"), "200000000000003 - NL - Value - WK40");
typeIn("Ads", ADS_COLS, f2, "market", "DE");
ok("another market: the NL ad set, product set and Page go; the DE Page comes in", [adCell(f2, "adset"), adCell(f2, "page"), adCell(f2, "productSet"), adCell(f2, "ig")], ["", DE_PAGE, "", IG]);
typeIn("Ads", ADS_COLS, f2, "market", "UK");
ok("and to the UK, whose Page is the NL one: that Page comes in", [adCell(f2, "page"), adCell(f2, "adset")], [NL_PAGE, ""]);
var h2 = tab("Ads").getLastRow() + 2;
typeIn("Ads", ADS_COLS, h2, "market", "NL");
ok("a row typed by hand: nothing is filled while it has only a market", [adCell(h2, "page"), adCell(h2, "ig")], ["", ""]);
typeIn("Ads", ADS_COLS, h2, "name", "typed by hand, NL");
ok("with a name too: its Page and Instagram", [adCell(h2, "page"), adCell(h2, "ig"), boxAt(h2)], [NL_PAGE, IG, true]);
typeIn("Ads", ADS_COLS, h2, "name", "");
typeIn("Ads", ADS_COLS, h2, "market", "");
ok("emptied again: what was filled in goes too, so the next appended row still lands right under the last ad", [adCell(h2, "page"), adCell(h2, "ig"), boxAt(h2), adCell(h2, "launch"), tab("Ads").getLastRow()], ["", "", false, "", f7]);
checkTicked();
ok("Check: the filled NL Sales row is ready", [adCell(f1, "status"), adCell(f1, "result")], ["Checked", "Starts 23 Nov 2031 00:00, Amsterdam time."]);
ok("filling never talks to Meta", META.calls.length - cFill, 0);

section("the ad account's wording (Sheets marks a bare number as invalid)");
var aBare = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "acc-1", name: "A1 bare number", account: NL, adset: SET_002 }));
var aAct = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "acc-2", name: "A2 act_ number", account: "act_" + TESTS, adset: SET_021 }));
var aUnknown = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "acc-3", name: "A3 an account the lists don't have", account: "100000000000013", adset: SET_002 }));
var aMade = setRow("Ads", ADS_COLS, Object.assign({}, COMMON, { key: "acc-4", name: "A4 already made", account: NL, adset: SET_002, adId: "30000099", launch: false }));
var accCalls = META.calls.length;
checkTicked(); SS.toasts.pop();
ok("Check names the account first: every row whose number is in the lists, also one that is made already; an unknown number stays", [aBare, aAct, aUnknown, aMade].map(function (r) { return adCell(r, "account"); }), [NL_LABEL, TESTS_LABEL, "100000000000013", NL_LABEL]);
ok("the rows are checked as before, and naming the account never talks to Meta", [adCell(aBare, "status"), adCell(aAct, "status"), META.calls.length - accCalls], ["Checked", "Checked", 0]);
tab("Ads").set(aBare, colOf("Ads", ADS_COLS, "account"), NL);
onEdit({ range: tab("Ads").getRange(aBare, colOf("Ads", ADS_COLS, "name")) });
ok("a tool that writes the bare number again: the next edit or click in the row names it again", adCell(aBare, "account"), NL_LABEL);
[aBare, aAct, aUnknown].forEach(function (r) { tab("Ads").set(r, 2, false); });

section("Awareness ads with Meta rules");
tab("Ads").rows().forEach(function (r, i) { if (i && r[1] === true) tab("Ads").set(i + 1, 2, false); });
var __lh = META.handle;
META.handle = function (method, path, p, call) {
  if (/\/advideos$/.test(path)) return { body: { id: "vid" + (STATE.nextId++) } };
  if (/^vid\d+$/.test(path)) return { body: { status: { video_status: "ready" } } };
  if (/^vid\d+\/thumbnails$/.test(path)) return { body: { data: [{ uri: "https://scontent/thumb.jpg", is_preferred: true }] } };
  if ((/\/adrules_library$/.test(path) || (method === "POST" && /^88\d+$/.test(path))) && STATE.refuseRule) { STATE.refuseRule--; return { code: 400, body: { error: { message: "Invalid parameter", code: 100, error_user_msg: "The rule's filter isn't valid." } } }; }
  if (method === "DELETE" && /^88\d+$/.test(path)) {
    STATE.deleted = (STATE.deleted || []).concat([path]);
    return STATE.goneRule === path ? { code: 400, body: { error: { message: "Unsupported delete request. Object with ID '" + path + "' does not exist", code: 100, error_subcode: 33 } } } : { body: { success: true } };
  }
  if (/^300000000000301\/adrules_governed$/.test(path)) return { body: { data: [{ id: "100000000000081", name: "Turn on the banner", status: "ENABLED", evaluation_spec: { evaluation_type: "SCHEDULE", filters: [{ field: "current_time", value: [1795388400, 1795996800], operator: "IN_RANGE" }] }, execution_spec: { execution_type: "UNPAUSE" }, schedule_spec: { schedule_type: "SEMI_HOURLY" } }] } };
  if (/adrules_governed$/.test(path)) return { code: 400, body: { error: { message: "(#100) Missing permission", code: 100 } } };
  return __lh(method, path, p, call);
};
DRIVE["1AWvideoNorthwindAAAAAAAAAA"] = { mime: "video/mp4", name: "NL awareness 1x1.mp4" };
["1AWcard1NorthwindAAAAAAAAAA", "1AWcard2NorthwindAAAAAAAAAA", "1AWcard3NorthwindAAAAAAAAAA"].forEach(function (id, i) { DRIVE[id] = { mime: "image/png", name: "card " + (i + 1) + ".png" }; });
var AWSET = "200000000000004 - NL - Reach - Broad", AWB = Object.assign({}, COMMON, { group: "Awareness", adset: AWSET, start: "2031-11-23", end: "2031-11-30" });
var aw1 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw1", name: "NL - Campaign - Winter - Static - WK48" }));
var aw2 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw2", name: "NL - Campaign - Winter - Carousel - WK48", format: "Carousel", feed: "", title: "" }));
var aw3 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw3", name: "NL - Campaign - Winter - Video - WK48", format: "Video", feed: "https://drive.google.com/file/d/1AWvideoNorthwindAAAAAAAAAA/view", productSet: PS_NL, end: "" }));
[["1AWcard1NorthwindAAAAAAAAAA", "Tot 60%", "https://www.northwind.nl/merken/fjord-wear"], ["1AWcard2NorthwindAAAAAAAAAA", "Tot 70%", "https://www.northwind.nl/merken/mira-co"], ["1AWcard3NorthwindAAAAAAAAAA", "Tot 50%", ""]].forEach(function (c, i) {
  setRow("Cards", CARD_COLS, { key: "aw2", n: i + 1, visual: "https://drive.google.com/file/d/" + c[0] + "/view", title: c[1], desc: "Jouw outlet", url: c[2] });
});
var adsBefore = Object.keys(STATE.ads).length, rulesBefore = Object.keys(STATE.rules || {}).length, rulesTabBefore = tab("Rules").getLastRow();
checkTicked();
ok("Check: the three Awareness rows are ready and say how they start and stop; the video's product set is left out", [SS.toasts.pop(), adCell(aw1, "result"), adCell(aw3, "result")],
  ["3 of 3 ticked rows are ready.", "Meta rules switch it on 23 Nov 2031 00:00 and off 30 Nov 2031 23:59, Amsterdam time (each within about half an hour).",
   "Awareness ads show no catalog items: the product set is left out. A Meta rule switches it on 23 Nov 2031 00:00, Amsterdam time (within about half an hour)."]);
createTicked();
function idOfAd(name) { return Object.keys(STATE.ads).filter(function (k) { return STATE.ads[k].name === name; })[0]; }
function rulesFor(adId) { return Object.keys(STATE.rules).filter(function (k) { return (STATE.deleted || []).indexOf(k) < 0 && J(STATE.rules[k].evaluation_spec).filters[0].value.indexOf(adId) >= 0; }).map(function (k) { return J(STATE.rules[k].execution_spec).execution_type; }); }
var A1 = idOfAd("NL - Campaign - Winter - Static - WK48"), A2 = idOfAd("NL - Campaign - Winter - Carousel - WK48"), A3 = idOfAd("NL - Campaign - Winter - Video - WK48");
ok("three paused ads, none with ad dates; a static and a carousel get an on and an off rule, the video (no end) an on rule", [SS.toasts.pop(), Object.keys(STATE.ads).length - adsBefore,
  [A1, A2, A3].map(function (id) { return Object.keys(STATE.ads[id]).filter(function (k) { return /schedule/.test(k); }).length + STATE.ads[id].status; }), rulesFor(A1), rulesFor(A2), rulesFor(A3)],
  ["3 created (paused).", 3, ["0PAUSED", "0PAUSED", "0PAUSED"], ["UNPAUSE", "PAUSE"], ["UNPAUSE", "PAUSE"], ["UNPAUSE"]]);
var AWRULES = Object.keys(STATE.rules).slice(rulesBefore);
ok("one rule per moment: the three ads share one on rule, the static and the carousel one off rule; two rules, not five", [AWRULES.length,
  AWRULES.map(function (k) { return J(STATE.rules[k].execution_spec).execution_type + " " + J(STATE.rules[k].evaluation_spec).filters[0].value.join(",") + " " + STATE.rules[k].name; })],
  [2, ["UNPAUSE " + [A1, A2, A3].join(",") + " Ad launcher · on 23 Nov 2031 00:00 · 3 ads", "PAUSE " + [A1, A2].join(",") + " Ad launcher · off 30 Nov 2031 23:59 · 2 ads"]]);
ok("the Rules tab: a line per ad and rule, the shared rules' IDs on each", recordedRules_().slice(rulesTabBefore - 1).map(function (x) { return adIdCell(x.adId) + " " + x.kind + " " + (x.rule === AWRULES[0] ? "R1" : x.rule === AWRULES[1] ? "R2" : x.rule); }),
  [A1 + " on R1", A1 + " off R2", A2 + " on R1", A2 + " off R2", A3 + " on R1"]);
ok("the row says who switches it on", [adCell(aw1, "status"), adCell(aw1, "result"), adCell(aw1, "launch")],
  ["Created (paused)", "Meta rules switch it on 23 Nov 2031 00:00 and off 30 Nov 2031 23:59, Amsterdam time (each within about half an hour). Paused until its rule switches it on: check it in Ads Manager before then.", false]);
var CR = callsTo(/adcreatives$/).slice(-3).map(function (c) { return c.params; });
var crVideo = CR.filter(function (c) { return /Video/.test(c.name); })[0], crCar = CR.filter(function (c) { return /Carousel/.test(c.name); })[0];
ok("the Awareness carousel keeps its cards in order without a Meta end card, and sends no forced card count (Meta's error 2238100)", [crCar.portrait_customizations, J(crCar.object_story_spec).link_data.multi_share_optimized, J(crCar.object_story_spec).link_data.multi_share_end_card, J(crCar.degrees_of_freedom_spec).creative_features_spec.profile_card],
  [undefined, false, false, { enroll_status: "OPT_OUT" }]);
ok("…and its Format display options are a carousel's own", J(crCar.format_transformation_spec).map(function (x) { return x.format; }), ["single_media", "sa_collection", "photo_collage", "video_slideshow"]);
ok("the rule is worded like Ads Manager's", J(S9_RULE.evaluation_spec).filters.map(function (f) { return f.field; }), ["ad.id", "entity_type", "current_time", "time_preset"]);
ok("the video has no catalog items although its row names a product set; the carousel has its three cards with their own copy and links", [crVideo.creative_sourcing_spec, crVideo.format_transformation_spec, J(crVideo.degrees_of_freedom_spec).creative_features_spec.product_extensions, !!J(crVideo.object_story_spec).video_data,
  J(crCar.object_story_spec).link_data.child_attachments.map(function (c) { return c.name + " " + c.link; })],
  [undefined, undefined, { enroll_status: "OPT_OUT" }, true, ["Tot 60% https://www.northwind.nl/merken/fjord-wear", "Tot 70% https://www.northwind.nl/merken/mira-co", "Tot 50% https://northwind.nl/"]]);
ok("the Awareness carousel's See more URL is the NL home page from Settings → Website NL, not the row's brand page", [J(crCar.object_story_spec).link_data.link, J(crCar.object_story_spec).link_data.call_to_action.value.link, crCar.url_tags],
  ["https://northwind.nl/", "https://northwind.nl/", "?utm_source=facebook&utm_medium=paid"]);
ok("the Rules tab has a line per rule, with the ad, the kind and the window", [tab("Rules").getLastRow() - rulesTabBefore, cell("Rules", RULE_COLS, rulesTabBefore + 1, "adId"), cell("Rules", RULE_COLS, rulesTabBefore + 1, "kind"), cell("Rules", RULE_COLS, rulesTabBefore + 1, "when"),
  cell("Rules", RULE_COLS, rulesTabBefore + 2, "kind"), cell("Rules", RULE_COLS, rulesTabBefore + 2, "to")],
  [5, A1, "on", "23 Nov 2031 00:00", "off", Date.UTC(2031, 10, 30, 22, 59) / 1000 + 3 * 3600]);

var aw4 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw4", name: "NL - Campaign - Winter - Static - WK49" }));
STATE.refuseRule = 2;   /* Meta refuses both: adding the ad to the shared on rule, and the rule of its own the sheet then tries */
createTicked();
var A4 = idOfAd("NL - Campaign - Winter - Static - WK49");
ok("Meta refuses the on rule: the ad stays made and paused, the row says so and how to get the rule", [SS.toasts.pop(), adCell(aw4, "status"), adIdCell(adCell(aw4, "adId")), adCell(aw4, "launch"), adCell(aw4, "result"), rulesFor(A4)],
  ["0 created (paused), 1 with errors.", "Error", A4, false, "Ad " + A4 + " made (paused), but the on rule failed: The rule's filter isn't valid. (code 100) Tick the row and Create again to make only the missing rule.", []]);
tab("Ads").set(aw4, 2, true);
var adsNow = Object.keys(STATE.ads).length;
checkTicked();
ok("Check leaves a made ad alone", [SS.toasts.pop(), adCell(aw4, "status")], ["No ticked rows without a Meta ad ID.", "Error"]);
createTicked();
ok("ticked again and Create: only its two rules, no second ad", [SS.toasts.pop(), Object.keys(STATE.ads).length - adsNow, rulesFor(A4), adCell(aw4, "status"), adCell(aw4, "launch"), adCell(aw4, "result")],
  ["1 created (paused).", 0, ["UNPAUSE", "PAUSE"], "Created (paused)", false, "Meta rules switch it on 23 Nov 2031 00:00 and off 30 Nov 2031 23:59, Amsterdam time (each within about half an hour). Paused until its rule switches it on: check it in Ads Manager before then."]);
tab("Ads").set(aw4, 2, true);
var rulesNow = Object.keys(STATE.rules).length;
createTicked();
ok("ticked once more: nothing is missing, so nothing is made", [SS.toasts.pop(), Object.keys(STATE.rules).length - rulesNow], ["No ticked rows without a Meta ad ID.", 0]);
tab("Ads").set(aw4, 2, false);

var stRow = tab("Settings").rows().map(function (r) { return r[0]; }).indexOf("Awareness dates") + 1;
ok("Set up added the Awareness dates setting with its dropdown", [tab("Settings").get(stRow, 2), (tab("Settings").rules["2:" + stRow] || {}).list], ["Rules", ["Rules", "Off"]]);
tab("Settings").set(stRow, 2, "Off");
var aw5 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw5", name: "NL - Campaign - Winter - Static - WK50", end: "" }));
rulesNow = Object.keys(STATE.rules).length;
createTicked(); SS.toasts.pop();
ok("Settings → Awareness dates: Off: the ad, no rule, and what to do by hand", [Object.keys(STATE.rules).length - rulesNow, adCell(aw5, "status"), adCell(aw5, "result")],
  [0, "Created (paused)", "This campaign takes no dates on its ads and Settings → Awareness dates is Off: switch it on 23 Nov 2031 00:00 (Amsterdam time) in Ads Manager. Paused: check it in Ads Manager, then publish."]);
tab("Settings").set(stRow, 2, "Rules");

/* rules made one per ad (e.g. by an older version) for the same moment become one at the next Create */
var M1 = String(880000000 + STATE.nextId++), M2 = String(880000000 + STATE.nextId++), MFROM = Date.UTC(2031, 11, 6, 23) / 1000, MTO = MFROM + 3 * 3600;
STATE.rules[M1] = { name: "Ad launcher · on 7 Dec 2031 00:00 · NL", evaluation_spec: JSON.stringify({ filters: [{ field: "ad.id", value: ["ad9001"], operator: "IN" }] }), execution_spec: JSON.stringify({ execution_type: "UNPAUSE" }) };
STATE.rules[M2] = { name: "Ad launcher · on 7 Dec 2031 00:00 · DE", evaluation_spec: JSON.stringify({ filters: [{ field: "ad.id", value: ["ad9002"], operator: "IN" }] }), execution_spec: JSON.stringify({ execution_type: "UNPAUSE" }) };
[[M1, "ad9001", "fs-NL"], [M2, "ad9002", "fs-DE"]].forEach(function (x) { tab("Rules").appendRow([x[0], NL, x[1], x[2], "Winter " + x[2], "on", "7 Dec 2031 00:00", MFROM, MTO, new Date(), ""]); });
var delM = (STATE.deleted || []).length;
createTicked(); SS.toasts.pop();
var mRows = recordedRules_().filter(function (x) { return /^fs-/.test(x.key); });
ok("two rules for the same moment: the first now switches both ads, the second is deleted, both lines point at the first", [J(STATE.rules[M1].evaluation_spec).filters[0].value, STATE.rules[M1].name, STATE.deleted.slice(delM),
  mRows.map(function (x) { return idText(x.rule) === M1; })], [["ad9001", "ad9002"], "Ad launcher · on 7 Dec 2031 00:00 · 2 ads", [M2], [true, true]]);
var aw6 = setRow("Ads", ADS_COLS, Object.assign({}, AWB, { key: "aw6", name: "NL - Campaign - Gifting - Static - WK50", start: "2031-12-07", end: "" }));
createTicked(); SS.toasts.pop();
var A6 = idOfAd("NL - Campaign - Gifting - Static - WK50");
ok("a new ad for that moment joins the kept rule; no new rule", [J(STATE.rules[M1].evaluation_spec).filters[0].value, adCell(aw6, "status")], [["ad9001", "ad9002", A6], "Created (paused)"]);
var recorded = recordedRules_().filter(function (x) { return !blankCell(x.rule); }).map(function (x) { return x.rule; });
var recordedIds = recorded.filter(function (x, i) { return recorded.indexOf(x) === i; });
STATE.goneRule = recordedIds[1];
var nowBefore = __off, delBefore = (STATE.deleted || []).length;
runRequests();
ok("before the windows are over, the daily tidy deletes nothing", [(STATE.deleted || []).length - delBefore, PROPS.RULES_TIDIED === new Date().toISOString().slice(0, 10)], [0, true]);
delete PROPS.RULES_TIDIED;
__off += Date.UTC(2031, 11, 2, 12) - Date.now();
runRequests();
var cleared = recordedRules_().filter(function (x) { return !blankCell(x.rule); }).map(function (x) { return blankCell(x.deleted) ? "kept" : "deleted"; });
ok("a day after their windows: each finished rule is deleted once, a shared one too, and all its lines are marked (the 7 Dec rule waits); one Meta had lost already counts as gone; never an ad",
  [STATE.deleted.length - delBefore, cleared.filter(function (x) { return x === "deleted"; }).length, recorded.length, recordedIds.length,
  STATE.deleted.slice(delBefore).every(function (p) { return recorded.indexOf(p) >= 0; }), META.calls.filter(function (c) { return c.method === "DELETE" && !/^88\d+$/.test(c.path); }).length, META.calls.filter(function (c) { return c.method === "POST" && /^ad\d+$/.test(c.path); }).length],
  [3, 8, 11, 4, true, 0, 0]);
var delNow = STATE.deleted.length;
runRequests();
delete PROPS.RULES_TIDIED;
runRequests();
ok("once a day, and a deleted rule is never deleted twice", STATE.deleted.length - delNow, 0);
__off = nowBefore;

ok("the reader: the rules that switch an example ad, or why they couldn't be read", [J(readRules_("300000000000301"))[0].execution_spec, readRules_("300000000000302").slice(0, 10)], [{ execution_type: "UNPAUSE" }, "Not read: "]);

section("what the launcher ever wrote to Meta");
var WRITES2 = {};
META.calls.forEach(function (c) { if (c.method !== "GET") WRITES2[c.method + " " + c.path.replace(/^act_\d+\//, "").replace(/^88\d+$/, "{rule}")] = true; });
ok("all Meta writes so far: images, videos, creatives, paused ads, rules, adding ads to the sheet's own rules, and deleting them", Object.keys(WRITES2).sort(),
  ["DELETE {rule}", "POST adcreatives", "POST adimages", "POST adrules_library", "POST ads", "POST advideos", "POST {rule}"]);
var ALL_ADS_MADE = Object.keys(STATE.ads), RULE_IDS = Object.keys(STATE.rules);
ok("never a write to an existing ad; every new ad PAUSED; no status other than PAUSED (ads) or ENABLED (the sheet's rules); writes to a rule only to one the sheet made or recorded", [
  META.calls.filter(function (c) { return c.method !== "GET" && (ALL_ADS_MADE.indexOf(c.path) >= 0 || /^3\d{14}$/.test(c.path) || /^ad\d+$/.test(c.path)); }).length,
  META.calls.filter(function (c) { return c.method === "POST" && /\/ads$/.test(c.path); }).every(function (c) { return c.params.status === "PAUSED"; }),
  META.calls.filter(function (c) { return c.method !== "GET" && c.params && c.params.status != null; }).every(function (c) { return /\/ads$/.test(c.path) ? c.params.status === "PAUSED" : /adrules_library$|^88\d+$/.test(c.path) && c.params.status === "ENABLED"; }),
  META.calls.filter(function (c) { return c.method !== "GET" && /^88\d+$/.test(c.path); }).every(function (c) { return RULE_IDS.indexOf(c.path) >= 0; })],
  [0, true, true, true]);
