/* Meta ad launcher: the sheet, Drive and Meta Marketing API side. The pure logic is in Builders.gs.
   Menu "Ad launcher": Check ticked rows, Create ticked ads (paused), Refresh lists from Meta, Read example ads from Meta,
   Requests from other tools, Set Meta access, Set up the sheet.
   Every ad is created PAUSED in an ad set that exists already; someone checks it in Ads Manager and publishes it there.
   What it writes to Meta: new ad images, videos, creatives and ads, and its own automated rules for an ad's dates in a campaign that
   takes no dates on its ads (on at the start, off at the end). It changes and deletes only rules listed in its own hidden Rules tab.
   It never edits, pauses, switches on or deletes an existing ad. The Meta access token lives in Script Properties, never in a cell. */

var TABS = { ads: "Ads", cards: "Cards", map: "Ad set map", lists: "Lists", choices: "Choices", settings: "Settings", uploads: "Uploads", log: "Log", examples: "Ad examples", requests: "Requests", rules: "Rules" };
var DEFAULT_SETTINGS = [
  ["API version", "v26.0"],
  ["Business ID", ""],
  ["Ad accounts to list", ""],
  /* the market codes the team writes in its campaign and ad set names ("NL, DE, UK"); Set up adds a Page, an all-products set and a
     website row for each */
  ["Markets", ""],
  ["Default Facebook Page", ""],
  ["Default Instagram account", ""],
  ["Creative enhancements", "Off"],
  /* the switches start as Meta accepted them on ads made through the API, the way many teams set them in Ads Manager: change them freely */
  ["Multi-advertiser ads", "On"],
  ["Enhance CTA", "On"],
  ["Relevant comments", "On"],
  ["Text improvements", "Off"],
  /* catalog items may show as a carousel or a collection, and a carousel as single media or a collection (Ads Manager: Format display options) */
  ["Carousel and Collection formats", "On"],
  /* "Tracking" in Ads Manager: the pixel and the app every new ad tracks; empty = that kind of tracking stays unticked */
  ["Website events pixel", ""],
  ["App events app", ""],
  /* campaigns that take no dates on their ads (Awareness, Traffic): "Rules" makes Meta rules that switch the ad on and off; "Off" leaves it to the team */
  ["Awareness dates", "Rules"],
  /* written by Ad launcher → Requests from other tools: whether this sheet's timer runs the Check and Create requests other tools add */
  ["Requests from other tools", "Off"]
];
/* Set up adds one of each for every market in Settings → Markets ("Facebook Page NL", "All products NL", "Website NL") */
var MARKET_SETTINGS = ["Facebook Page ", "All products ", "Website "];
var SWITCH_SETTINGS = ["Multi-advertiser ads", "Enhance CTA", "Relevant comments", "Text improvements", "Carousel and Collection formats"];
var LOG_COLS = [["at", "Time"], ["who", "Who"], ["row", "Row ID"], ["what", "What"], ["result", "Result"]];
var TIME_BUDGET_MS = 5 * 60 * 1000;   /* Google stops a run at 6 minutes */
var VIDEO_WAIT_MS = 90 * 1000;

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Ad launcher")
    .addItem("Check ticked rows", "checkTicked")
    .addItem("Create ticked ads (paused)", "createTicked")
    .addSeparator()
    .addItem("Refresh lists from Meta", "refreshLists")
    .addItem("Read example ads from Meta…", "readExampleAds")
    .addItem("Requests from other tools…", "requestsSwitch")
    .addItem("Set Meta access…", "setMetaAccess")
    .addItem("Set up the sheet", "setupSheet")
    .addToUi();
  /* rows other tools added since the last visit get their own dropdowns, and their empty cells are filled */
  try { syncAll_(SpreadsheetApp.getActive(), linkedTabs_(), true); } catch (e) {}
  try { fillRows_(SpreadsheetApp.getActive()); } catch (e) {}
}

/* ---------- setup ---------- */
function setupSheet() {
  var ss = SpreadsheetApp.getActive();
  ensureTab(ss, TABS.ads, ADS_COLS);
  ensureTab(ss, TABS.cards, CARD_COLS);
  ensureTab(ss, TABS.map, MAP_COLS);
  ensureTab(ss, TABS.uploads, UPLOAD_COLS).hideSheet();
  ensureTab(ss, TABS.log, LOG_COLS);
  ensureTab(ss, TABS.requests, REQUEST_COLS);
  rulesTab_(ss);
  var st = ss.getSheetByName(TABS.settings) || ss.insertSheet(TABS.settings);
  if (st.getLastRow() < 1) st.getRange(1, 1, 1, 2).setValues([["Setting", "Value"]]).setFontWeight("bold");
  var have = st.getLastRow() > 1 ? st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [];
  /* only missing rows are added: a value someone filled in stays */
  DEFAULT_SETTINGS.forEach(function (d) { if (have.indexOf(d[0]) < 0) { st.appendRow(d); have.push(d[0]); } });
  var markets = marketList(settings_());
  markets.forEach(function (m) { MARKET_SETTINGS.forEach(function (p) { if (have.indexOf(p + m) < 0) { st.appendRow([p + m, ""]); have.push(p + m); } }); });
  st.setColumnWidth(1, 220); st.setColumnWidth(2, 420);
  st.getRange(1, 1, st.getLastRow(), 1).getValues().forEach(function (r, i) {
    if (r[0] === "Creative enhancements") listRule(st.getRange(i + 1, 2), ["Off", "Meta default"]);
    if (SWITCH_SETTINGS.indexOf(r[0]) >= 0) listRule(st.getRange(i + 1, 2), ["On", "Off"]);
    if (r[0] === "Awareness dates") listRule(st.getRange(i + 1, 2), ["Rules", "Off"]);
  });
  var ads = ss.getSheetByName(TABS.ads), idx = colIndex(header(ads), ADS_COLS);
  tidyAds_(ads, idx);
  var n = Math.max(ads.getMaxRows() - 1, 1);
  /* no Launch checkbox on the empty rows: linkDropdowns_ below gives one to each filled row (see launchBoxes_) */
  listRule(ads.getRange(2, idx.format + 1, n, 1), FORMAT_NAMES);
  listRule(ads.getRange(2, idx.cta + 1, n, 1), CTA_TYPES);
  marketRule_(ads.getRange(2, idx.market + 1, n, 1), markets);
  var map = ss.getSheetByName(TABS.map), mi = colIndex(header(map), MAP_COLS);
  marketRule_(map.getRange(2, mi.market + 1, Math.max(map.getMaxRows() - 1, 1), 1), markets);
  linkDropdowns_(ss);
  ["result", "body"].forEach(function (k) { ads.setColumnWidth(idx[k] + 1, 320); });
  ["account", "adset", "name", "page", "ig", "productSet", "feed", "story", "url"].forEach(function (k) { ads.setColumnWidth(idx[k] + 1, 240); });
  if (ss.getSheetByName("Sheet1") && ss.getSheets().length > 1 && ss.getSheetByName("Sheet1").getLastRow() === 0) ss.deleteSheet(ss.getSheetByName("Sheet1"));
  toast(markets.length ? "Sheet ready. Next: Ad launcher → Set Meta access." : "Sheet ready. Next: fill Settings → Markets and run Set up the sheet again.");
}
/* the Market column offers the markets in Settings; with none there it has no dropdown */
function marketRule_(range, markets) { if (markets.length) listRule(range, markets); else range.clearDataValidations(); }
function ensureTab(ss, name, cols) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name), have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
  var idx = colIndex(have, cols), add = cols.filter(function (c) { return idx[c[0]] == null; }).map(function (c) { return c[1]; });
  if (add.length) { var at = Math.max(have.filter(String).length, 0) + 1; if (sh.getMaxColumns() < at + add.length - 1) sh.insertColumnsAfter(sh.getMaxColumns(), at + add.length - 1 - sh.getMaxColumns()); sh.getRange(1, at, 1, add.length).setValues([add]); }
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight("bold").setBackground("#f3f3f3");
  sh.setFrozenRows(1);
  return sh;
}
/* A checkbox on every row puts FALSE into every row, and a row another tool appends then lands under the last FALSE (row 1001).
   Rows that hold nothing but that FALSE are removed above the last filled row and emptied below it. */
function tidyAds_(sh, idx) {
  var last = sh.getLastRow(), lc = idx.launch;
  if (last < 2 || lc == null) return;
  var v = sh.getRange(2, 1, last - 1, sh.getLastColumn()).getValues(), end = -1, gone = 0;
  var filled = v.map(function (r) { return rowFilled_(r, lc); });
  var ghost = v.map(function (r, i) { return r[lc] === false && !filled[i]; });
  if (ghost.indexOf(true) < 0) return;
  filled.forEach(function (f, i) { if (f) end = i; });
  sh.getRange(2, lc + 1, sh.getMaxRows() - 1, 1).clearDataValidations();
  for (var i = end - 1; i >= 0; i--) {
    if (!ghost[i]) continue;
    var j = i;
    while (j > 0 && ghost[j - 1]) j--;
    sh.deleteRows(j + 2, i - j + 1);
    gone += i - j + 1;
    i = j;
  }
  var lastRow = end + 2 - gone;   /* the last filled row now; row 1 when there is none */
  if (sh.getMaxRows() > lastRow) sh.getRange(lastRow + 1, lc + 1, sh.getMaxRows() - lastRow, 1).clearContent();
  if (sh.getMaxRows() < 1000) sh.insertRowsAfter(sh.getMaxRows(), 1000 - sh.getMaxRows());
}
/* a row holds something when any cell but Launch is filled, or Launch is ticked */
function rowFilled_(r, lc) { return r.some(function (x, j) { return j === lc ? x === true : x !== "" && x != null; }); }
/* Sheets gives a cell with a checkbox the value FALSE at once, also an empty one, and FALSE counts as data for a tool that appends rows.
   So only a row that holds something has a Launch checkbox; an empty row has neither the checkbox nor its FALSE.
   values = the rows from r0 down, whole rows. Rows that are right already are left alone.
   addOnly (opening the sheet, Check, Create, a click): filled rows get their checkbox and empty rows are not touched,
   so rows that hold only a FALSE are still there for tidyAds_ to remove at Set up or Refresh. */
function launchBoxes_(sh, lc, r0, values, addOnly) {
  if (lc == null || !values.length) return;
  var T = SpreadsheetApp.DataValidationCriteria, rules = sh.getRange(r0, lc + 1, values.length, 1).getDataValidations(), box = null, i = 0;
  var want = values.map(function (r) { return rowFilled_(r, lc); });
  var right = values.map(function (r, k) { var has = !!rules[k][0] && rules[k][0].getCriteriaType() === T.CHECKBOX; return want[k] ? has : !!addOnly || (!rules[k][0] && r[lc] !== false); });
  while (i < values.length) {
    var j = i, todo = false, stray = false;
    for (; j < values.length && want[j] === want[i]; j++) { if (!right[j]) todo = true; if (values[j][lc] === false) stray = true; }
    if (todo) {
      var rg = sh.getRange(r0 + i, lc + 1, j - i, 1);
      if (want[i]) rg.setDataValidation(box || (box = SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build()));
      else { rg.clearDataValidations(); if (stray) rg.clearContent(); }   /* the rule goes first: a cell that still has its checkbox would stay FALSE */
    }
    i = j;
  }
}
function listRule(range, values) { range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build()); }
function rangeRule(range, src) { range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(src, true).setAllowInvalid(true).build()); }
function header(sh) { return sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : []; }

/* ---------- Meta access (kept in the script's hidden settings, never in a cell) ---------- */
function setMetaAccess() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt("Meta access", "Paste the system user's access token (Business Settings → System users → Generate token).", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var token = r.getResponseText().trim();
  if (!/^EAA[A-Za-z0-9]{20,}$/.test(token)) { ui.alert("That doesn't look like a Meta access token (it starts with EAA)."); return; }
  var s = ui.prompt("App secret (optional)", "If the Meta app requires an app secret proof, paste the app secret. Otherwise leave it empty.", ui.ButtonSet.OK_CANCEL);
  var secret = s.getSelectedButton() === ui.Button.OK ? s.getResponseText().trim() : "";
  var props = PropertiesService.getScriptProperties();
  props.setProperty("META_TOKEN", token);
  if (secret) props.setProperty("META_APP_SECRET", secret); else props.deleteProperty("META_APP_SECRET");
  try {
    var me = graph("GET", "me", { fields: "id,name" });
    log("", "Set Meta access", "Connected as " + me.name);
    ui.alert("Connected as " + me.name + " (token ending …" + token.slice(-4) + "). Next: Ad launcher → Refresh lists from Meta.");
  } catch (e) { props.deleteProperty("META_TOKEN"); ui.alert("Meta refused this access: " + e.message); }
}
function token_() {
  var t = PropertiesService.getScriptProperties().getProperty("META_TOKEN");
  if (!t) throw new Error("No Meta access yet: Ad launcher → Set Meta access.");
  return t;
}
function settings_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.settings), out = {};
  DEFAULT_SETTINGS.forEach(function (d) { out[d[0]] = d[1]; });
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0]) out[String(r[0]).trim()] = String(r[1] == null ? "" : r[1]).trim(); });
  return out;
}

/* ---------- Graph API ---------- */
function graph(method, path, params, opt) {
  opt = opt || {};
  var st = settings_(), ver = st["API version"] || "v26.0", host = opt.video ? "https://graph-video.facebook.com/" : "https://graph.facebook.com/";
  var tok = token_(), body = {}, secret = PropertiesService.getScriptProperties().getProperty("META_APP_SECRET");
  Object.keys(params || {}).forEach(function (k) { body[k] = params[k]; });
  body.access_token = tok;
  if (secret) body.appsecret_proof = hex(Utilities.computeHmacSha256Signature(tok, secret));
  var url = /^https:/.test(path) ? path : host + ver + "/" + path, o = { method: method.toLowerCase(), muteHttpExceptions: true };
  /* one key for the call and its retry, so a retry after a dropped answer can't make the same creative or ad twice */
  if (opt.idem) o.headers = { "X-Client-Idempotent-Key": Utilities.getUuid() };
  if (method === "GET" || method === "DELETE") url += (url.indexOf("?") >= 0 ? "&" : "?") + query(body);
  else o.payload = opt.multipart ? body : formBody(body);
  for (var attempt = 0; attempt < 2; attempt++) {
    var res = UrlFetchApp.fetch(url, o), code = res.getResponseCode(), j;
    try { j = JSON.parse(res.getContentText()); } catch (e) { j = null; }
    if (code < 300 && j && !j.error) return j;
    if (attempt === 0 && retryable(j)) { Utilities.sleep(4000); continue; }
    var err = new Error(graphErrorText(j, code)); err.meta = j && j.error; err.rateLimited = rateLimited(j); throw err;
  }
}
function graphAll(path, params, max) {
  var out = [], j = graph("GET", path, params), guard = 0;
  while (j) { out = out.concat(j.data || []); if (!j.paging || !j.paging.next || out.length >= (max || 2000) || ++guard > 40) break; j = graph("GET", j.paging.next.replace(/access_token=[^&]*&?/, ""), {}); }
  return out;
}
function tryAll_(path, params) { try { return graphAll(path, params); } catch (e) { return null; } }
function query(o) { return Object.keys(o).map(function (k) { var v = o[k]; return encodeURIComponent(k) + "=" + encodeURIComponent(typeof v === "string" ? v : JSON.stringify(v)); }).join("&"); }
function hex(bytes) { return bytes.map(function (b) { var v = (b < 0 ? b + 256 : b).toString(16); return v.length === 1 ? "0" + v : v; }).join(""); }

/* ---------- lists from Meta ---------- */
function refreshLists() {
  var st = settings_(), ss = SpreadsheetApp.getActive();
  var accIds = String(st["Ad accounts to list"] || "").split(/[,\s]+/).map(idOf).filter(Boolean);
  var accounts = graphAll("me/adaccounts", { fields: "id,account_id,name,account_status,timezone_name", limit: 200 }).filter(function (a) { return !accIds.length || accIds.indexOf(String(a.account_id)) >= 0; });
  var adsets = [], pages = [], igs = [], sets = [];
  accounts.forEach(function (a) {
    graphAll("act_" + a.account_id + "/adsets", { fields: "id,name,effective_status,is_dynamic_creative,campaign{name,smart_promotion_type,objective},promoted_object", limit: 200,
      filtering: [{ field: "effective_status", operator: "IN", value: ["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED", "IN_PROCESS", "WITH_ISSUES"] }] })
      .forEach(function (x) { adsets.push(adsetInfo(x, a.account_id)); });
  });
  /* a Marketing API app has no instagram_basic: Meta may refuse the username, or the Instagram field altogether, so step down instead of failing the refresh */
  var pageRows = tryAll_("me/accounts", { fields: "id,name,instagram_business_account{id,username}", limit: 100 })
    || tryAll_("me/accounts", { fields: "id,name,instagram_business_account", limit: 100 })
    || graphAll("me/accounts", { fields: "id,name", limit: 100 });
  pageRows.forEach(function (p) {
    var ig = p.instagram_business_account;
    pages.push([labelOf(p.id, p.name)]);
    if (ig && ig.id) igs.push([labelOf(ig.id, ig.username ? "@" + ig.username : "Instagram of " + p.name)]);
  });
  if (st["Business ID"]) {
    graphAll(idOf(st["Business ID"]) + "/owned_product_catalogs", { fields: "id,name", limit: 100 }).forEach(function (c) {
      graphAll(c.id + "/product_sets", { fields: "id,name,product_count", limit: 200 }).forEach(function (s) { sets.push([labelOf(s.id, s.name), c.id, c.name, s.product_count || ""]); });
    });
  }
  var sh = ss.getSheetByName(TABS.lists) || ss.insertSheet(TABS.lists);
  sh.clear();
  var blocks = [
    ["Ad accounts", accounts.map(function (a) { return [labelOf(a.account_id, a.name), a.timezone_name || ""]; }), ["Time zone"]],
    ["Ad sets", adsets.map(function (x) { return [labelOf(x.id, x.name), x.account, x.campaign, x.status, x.catalog, x.productSet, x.smartPromo, x.dynamic ? "yes" : "", x.objective]; }), ["Account", "Campaign", "Status", "Catalog", "Product set", "Campaign type", "Dynamic creative", "Objective"]],
    ["Facebook Pages", pages, []],
    ["Instagram accounts", igs, []],
    ["Product sets", sets, ["Catalog", "Catalog name", "Products"]]
  ];
  var col = 1;
  blocks.forEach(function (b) {
    var w = 1 + b[2].length;
    sh.getRange(1, col, 1, w).setValues([[b[0]].concat(b[2])]).setFontWeight("bold").setBackground("#f3f3f3");
    if (b[1].length) sh.getRange(2, col, b[1].length, w).setValues(b[1]);
    col += w + 1;
  });
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, 1).setNote("Refreshed " + new Date().toISOString() + " by Ad launcher → Refresh lists from Meta");
  linkDropdowns_(ss);
  fillRows_(ss);
  log("", "Refresh lists", accounts.length + " ad accounts, " + adsets.length + " ad sets, " + pages.length + " Pages, " + igs.length + " Instagram, " + sets.length + " product sets");
  toast(adsets.length + " ad sets, " + pages.length + " Pages, " + sets.length + " product sets.");
}
function lookups_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.lists), st = settings_();
  var lk = { adsets: {}, productSets: {}, zones: {}, markets: marketList(st), loaded: false, now: Date.now(), offsetAt: offsetAt_ };
  if (!sh || sh.getLastRow() < 2) return lk;
  var lists = listsFromValues(sh.getDataRange().getValues());
  lists.adsets.forEach(function (a) { lk.adsets[a.id] = a; });
  lists.sets.forEach(function (x) { lk.productSets[x.id] = { catalog: x.catalog, catalogName: x.catalogName }; });
  lists.accounts.forEach(function (a) { if (a.zone) lk.zones[a.id] = a.zone; });
  lk.ruleDates = !/^off$/i.test(st["Awareness dates"] || "");
  lk.loaded = true;
  return lk;
}
/* a time zone's minutes ahead of UTC at a moment */
function offsetAt_(ms, zone) {
  var m = /^([+-])(\d{2}):?(\d{2})$/.exec(Utilities.formatDate(new Date(ms), zone, "Z"));
  return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
}

/* ---------- example ads: how the team's existing ads are set up (read only) ---------- */
/* Reads the ads someone names (IDs or Ads Manager links) with their creative settings into the "Ad examples" tab.
   Only GET calls: nothing is made, changed or deleted in Meta. */
function readExampleAds() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive();
  var r = ui.prompt("Read example ads", "Paste the ad IDs or Ads Manager links of the ads to read, with a space between them. This only reads: nothing changes in Meta.\n\nLeave it empty to read the ads in the \"" + TABS.examples + "\" tab again.", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  token_();
  var sh = ensureTab(ss, TABS.examples, EXAMPLE_COLS), idx = colIndex(header(sh), EXAMPLE_COLS), w = sh.getLastColumn(), rowOf = {}, listed = [];
  var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, w).getValues() : [];
  rows.forEach(function (v, i) { adIdsFrom(v[idx.ad]).forEach(function (id) { if (!own(rowOf, id)) { rowOf[id] = i + 2; listed.push(id); } }); });
  var ids = adIdsFrom(r.getResponseText());
  if (!ids.length) ids = listed;
  if (!ids.length) { ui.alert("No ad ID found. Paste an ad ID, or an Ads Manager link that has selected_ad_ids= in it."); return; }
  var full = adFieldLists(true), next = sh.getLastRow() + 1, read = 0, failed = 0;
  ids.forEach(function (id) {
    var row = own(rowOf, id) ? rowOf[id] : next++, cells = { at: new Date(), name: "", status: "", campaign: "", adset: "", kind: "", adJson: "", creative: "", story: "", feed: "", dof: "", canvas: "", note: "", rules: "" };
    if (!own(rowOf, id)) cells.ad = plainText(id);
    try {
      var got = readAd_(id, full), ex = exampleCells(got.node), canvases = canvasIdsIn(got.node.creative).map(readCanvas_);
      Object.keys(ex).forEach(function (k) { cells[k] = ex[k]; });
      cells.canvas = canvases.length ? cellJson(hideSecrets(canvases)) : "";
      cells.note = got.note || "";
      cells.rules = readRules_(id);
      read++;
    } catch (e) { cells.note = "Not read: " + (e.message || e); failed++; }
    Object.keys(cells).forEach(function (k) { if (idx[k] != null) sh.getRange(row, idx[k] + 1).setValue(cells[k]); });
  });
  ss.setActiveSheet(sh);
  log("", "Read example ads", read + " read" + (failed ? ", " + failed + " not read" : "") + ": " + ids.join(", "));
  toast(read + " of " + ids.length + " ads read into the \"" + TABS.examples + "\" tab.");
}
/* Meta refuses a whole read for one field it doesn't know: that field is left out and the read is tried again. */
function readFields_(id, lists, text) {
  for (var i = 0; i < 40; i++) {
    try { return graph("GET", id, { fields: text(lists) }); }
    catch (e) { if (!dropField(lists, unknownField((e.meta && e.meta.message) || e.message))) throw e; }
  }
  throw new Error("Meta refused too many fields of " + id + ".");
}
/* the long list of settings first; when Meta refuses that for another reason (a permission), the short list */
function readAd_(id, full) {
  try { return { node: readFields_(id, full, adFieldsText) }; }
  catch (e) { return { node: readFields_(id, adFieldLists(false), adFieldsText), note: "Read with the short list of settings. Meta refused the long one: " + (e.message || e) }; }
}
/* the rules that switch this ad on or off; a refusal leaves a note instead of stopping the read */
function readRules_(id) {
  try { var r = graphAll(id + "/adrules_governed", { fields: RULE_READ_FIELDS, limit: 50 }); return r.length ? cellJson(hideSecrets(r)) : "(no rules)"; }
  catch (e) { return "Not read: " + (e.message || e); }
}
function readCanvas_(id) {
  try { return readFields_(id, canvasFieldLists(), canvasFieldsText); }
  catch (e) { return { id: id, not_read: String(e.message || e) }; }
}

/* ---------- linked dropdowns ---------- */
/* Sheets has no dropdown that depends on another cell, so every row gets its own rules.
   The hidden Choices tab holds one list per combination of ad account, market and group (built from the Lists tab, Settings → Markets
   and the Ad set map's groups); a row's Ad set and Product set dropdowns point at the list that fits its account, market and group. */
function linkedTabs_() { return [[TABS.ads, ADS_COLS], [TABS.map, MAP_COLS]]; }
function linkedCols_(name) { return name === TABS.ads ? ADS_COLS : name === TABS.map ? MAP_COLS : null; }
function listRange_(sh, title) {
  var at = header(sh).indexOf(title);
  return at < 0 ? null : sh.getRange(2, at + 1, Math.max(sh.getLastRow() - 1, 1), 1);
}
/* the Ad set map's rows as objects */
function mapRows_(ss) {
  var ms = ss.getSheetByName(TABS.map);
  if (!ms || ms.getLastRow() < 2) return [];
  var mv = ms.getDataRange().getValues(), mi = colIndex(mv[0], MAP_COLS);
  return mv.slice(1).map(function (r) { return rowObj(r, mi); });
}
/* the dropdowns that read the Lists tab, then each row's own ones */
function linkDropdowns_(ss) {
  var lists = ss.getSheetByName(TABS.lists), tidy = ss.getSheetByName(TABS.ads);
  if (tidy) tidyAds_(tidy, colIndex(header(tidy), ADS_COLS));   /* before the rows get their rules: Refresh may run before Set up */
  if (lists && lists.getLastRow() > 1) {
    var acc = listRange_(lists, "Ad accounts"), pg = listRange_(lists, "Facebook Pages"), ig = listRange_(lists, "Instagram accounts"), ps = listRange_(lists, "Product sets");
    var ads = ss.getSheetByName(TABS.ads), map = ss.getSheetByName(TABS.map), st = ss.getSheetByName(TABS.settings);
    if (ads) {
      var idx = colIndex(header(ads), ADS_COLS), n = Math.max(ads.getMaxRows() - 1, 1);
      if (acc && idx.account != null) rangeRule(ads.getRange(2, idx.account + 1, n, 1), acc);
      if (pg && idx.page != null) rangeRule(ads.getRange(2, idx.page + 1, n, 1), pg);
      if (ig && idx.ig != null) rangeRule(ads.getRange(2, idx.ig + 1, n, 1), ig);
    }
    if (map) {
      var mi = colIndex(header(map), MAP_COLS);
      if (acc && mi.account != null) rangeRule(map.getRange(2, mi.account + 1, Math.max(map.getMaxRows() - 1, 1), 1), acc);
    }
    if (st) st.getRange(1, 1, st.getLastRow(), 1).getValues().forEach(function (r, i) {
      if ((r[0] === "Default Facebook Page" || /^Facebook Page [A-Z]{2,4}$/.test(r[0])) && pg) rangeRule(st.getRange(i + 1, 2), pg);
      if (r[0] === "Default Instagram account" && ig) rangeRule(st.getRange(i + 1, 2), ig);
      if (/^All products [A-Z]{2,4}$/.test(r[0]) && ps) rangeRule(st.getRange(i + 1, 2), ps);
    });
    buildChoices_(ss);
  }
  syncAll_(ss, linkedTabs_());
}
function buildChoices_(ss) {
  var lists = ss.getSheetByName(TABS.lists);
  if (!lists || lists.getLastRow() < 2) return;
  var cols = choiceColumns(listsFromValues(lists.getDataRange().getValues()), marketList(settings_()), groupList(mapRows_(ss))), n = 1, grid = [];
  cols.forEach(function (c) { n = Math.max(n, c.options.length + 1); });
  var sh = ss.getSheetByName(TABS.choices);
  if (!sh) { var was = ss.getActiveSheet(); sh = ss.insertSheet(TABS.choices); sh.hideSheet(); ss.setActiveSheet(was); }
  if (sh.getMaxRows() < n) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows());
  if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());
  sh.clear();
  for (var r = 0; r < n; r++) grid.push(cols.map(function (c) { return r ? c.options[r - 1] || "" : c.key; }));
  sh.getRange(1, 1, n, cols.length).setValues(grid);
}
/* the Choices tab: which accounts, markets and groups it knows, the dropdown rule for a list, and whether a list has an id */
function choices_(ss) {
  var sh = ss.getSheetByName(TABS.choices);
  if (!sh || sh.getLastColumn() < 1) return null;
  var col = {}, accounts = {}, markets = [], groups = [], rules = {}, ids = {}, n = Math.max(sh.getMaxRows() - 1, 1);
  sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].forEach(function (k, i) {
    var p = String(k).split("|");
    if (k) col[k] = i + 1;
    if (p[0] === "Ad set" && /^\d+$/.test(p[1] || "")) accounts[p[1]] = true;
    if (p[0] === "Ad set" && p[3] && groups.indexOf(p[3]) < 0) groups.push(p[3]);
    if (p[0] === "Product set" && p[1] && markets.indexOf(p[1]) < 0) markets.push(p[1]);
  });
  if (!own(col, "Ad set|||") || !own(col, "Product set|")) return null;
  /* a list the tab doesn't have (a market or group added since the last Refresh): the nearest wider one */
  function at(key) {
    if (own(col, key)) return key;
    var p = key.split("|");
    if (p[0] === "Product set") return "Product set|";
    var wider = [[p[0], p[1], p[2], ""].join("|"), [p[0], p[1], "", ""].join("|")].filter(function (k) { return own(col, k); });
    return wider.length ? wider[0] : "Ad set|||";
  }
  return {
    accounts: accounts, markets: markets, groups: groups,
    rule: function (key) {
      key = at(key);
      if (!own(rules, key)) rules[key] = SpreadsheetApp.newDataValidation().requireValueInRange(sh.getRange(2, col[key], n, 1), true).setAllowInvalid(true).build();
      return rules[key];
    },
    has: function (key, id) {
      key = at(key);
      if (!own(ids, key)) { ids[key] = {}; sh.getRange(2, col[key], n, 1).getValues().forEach(function (r) { if (idOf(r[0])) ids[key][idOf(r[0])] = true; }); }
      return own(ids[key], id);
    }
  };
}
/* the Group dropdown: the default groups and the Ad set map's, as a suggestion (a new group can be typed, in the map first) */
var GROUP_RULES = {};
function groupRule_(groups) {
  var k = groups.join("|");
  if (!own(GROUP_RULES, k)) GROUP_RULES[k] = SpreadsheetApp.newDataValidation().requireValueInList(groups, true).setAllowInvalid(true).build();
  return GROUP_RULES[k];
}
/* rows r0..r1 of the Ads tab or the Ad set map: the groups, ad sets of the row's account, market and group, product sets of its market */
function syncRows_(sh, cols, r0, r1, ch, addOnly, groups) {
  var idx = colIndex(header(sh), cols), n = r1 - r0 + 1, w = sh.getLastColumn(), g = [], a = [], p = [], gr = groupRule_(groups || groupList([]));
  if (n < 1 || !w) return;
  var v = sh.getRange(r0, 1, n, w).getValues();
  v.forEach(function (r) {
    g.push([gr]);
    if (ch) { var k = choiceKeys(rowObj(r, idx), ch.accounts, ch.markets, ch.groups); a.push([ch.rule(k.adset)]); p.push([ch.rule(k.productSet)]); }
  });
  if (idx.group != null) sh.getRange(r0, idx.group + 1, n, 1).setDataValidations(g);
  if (ch && idx.adset != null) sh.getRange(r0, idx.adset + 1, n, 1).setDataValidations(a);
  if (ch && idx.productSet != null) sh.getRange(r0, idx.productSet + 1, n, 1).setDataValidations(p);
  launchBoxes_(sh, idx.launch, r0, v, addOnly);   /* the Ads tab only: the Ad set map has no Launch column */
}
/* filledOnly: just the rows with something in them (rows other tools added); otherwise every row, so empty rows start with the full lists */
function syncAll_(ss, tabs, filledOnly) {
  var ch = choices_(ss), groups = groupList(mapRows_(ss));
  tabs.forEach(function (t) {
    var sh = ss.getSheetByName(t[0]), r1 = sh ? (filledOnly ? sh.getLastRow() : sh.getMaxRows()) : 0;
    if (r1 >= 2) syncRows_(sh, t[1], 2, r1, ch, filledOnly, groups);
  });
}
/* Someone changes the ad account, market or group: what no longer fits is emptied and the row's dropdowns follow.
   A cell changed in the same edit (a pasted row) is left alone. */
function onEdit(e) {
  try {
    var rg = e && e.range, sh = rg ? rg.getSheet() : null, cols = sh ? linkedCols_(sh.getName()) : null;
    if (!cols) return;
    var r0 = Math.max(rg.getRow(), 2), r1 = Math.min(rg.getLastRow(), r0 + 199), c0 = rg.getColumn() - 1, c1 = rg.getLastColumn() - 1;
    if (r1 < r0) return;
    var idx = colIndex(header(sh), cols), hit = function (k) { return idx[k] != null && idx[k] >= c0 && idx[k] <= c1; };
    if (!hit("account") && !hit("market") && !hit("group")) {
      /* any other edit: a row someone starts typing in gets its Launch checkbox, a row they empty loses it */
      if (sh.getName() === TABS.ads) { unfillEmptied_(sh, idx, r0, r1, c0, c1); fillRows_(sh.getParent(), r0, r1, editedFill_(hit)); }
      if (idx.launch != null) launchBoxes_(sh, idx.launch, r0, sh.getRange(r0, 1, r1 - r0 + 1, sh.getLastColumn()).getValues());
      return;
    }
    var ss = sh.getParent(), ch = choices_(ss), st = hit("market") && idx.page != null ? settings_() : null, markets = st ? marketList(st) : [];
    var empty = function (row, k) { sh.getRange(row, idx[k] + 1).clearContent(); };
    sh.getRange(r0, 1, r1 - r0 + 1, sh.getLastColumn()).getValues().forEach(function (r, i) {
      var o = rowObj(r, idx), k = ch ? choiceKeys(o, ch.accounts, ch.markets, ch.groups) : null;
      if (ch && !hit("adset") && idx.adset != null && idOf(o.adset) && !ch.has(k.adset, idOf(o.adset))) empty(r0 + i, "adset");
      if (ch && hit("market") && !hit("productSet") && idx.productSet != null && idOf(o.productSet) && !ch.has(k.productSet, idOf(o.productSet))) empty(r0 + i, "productSet");
      /* the Page of another market goes, so the new market's Page comes in */
      if (st && !hit("page") && idOf(o.page) && idOf(o.page) !== idOf(marketPage(o.market, st)) && markets.some(function (m) { return idOf(st["Facebook Page " + m]) === idOf(o.page); })) empty(r0 + i, "page");
    });
    if (sh.getName() === TABS.ads) { unfillEmptied_(sh, idx, r0, r1, c0, c1); fillRows_(ss, r0, r1, editedFill_(hit)); }
    syncRows_(sh, cols, r0, r1, ch, false, groupList(mapRows_(ss)));
  } catch (err) {}
}
/* A row another tool just appended has the full lists, TRUE instead of a Launch checkbox and maybe a bare account number, until the sheet is
   opened again: a click anywhere in the row fills it, names its account and gives it its checkbox; a click on a dropdown cell narrows that list. */
function onSelectionChange(e) {
  try {
    var rg = e && e.range, sh = rg ? rg.getSheet() : null, cols = sh ? linkedCols_(sh.getName()) : null;
    if (!cols || rg.getNumRows() !== 1 || rg.getNumColumns() !== 1 || rg.getRow() < 2) return;
    var ads = sh.getName() === TABS.ads;
    if (ads) fillRows_(sh.getParent(), rg.getRow(), rg.getRow());
    var idx = colIndex(header(sh), cols), c = rg.getColumn() - 1, v = sh.getRange(rg.getRow(), 1, 1, sh.getLastColumn()).getValues();
    if (ads) launchBoxes_(sh, idx.launch, rg.getRow(), v, true);
    var what = c === idx.group ? "group" : c === idx.adset ? "adset" : c === idx.productSet ? "productSet" : "";
    if (!what) return;
    var ss = sh.getParent(), ch = choices_(ss);
    if (!ch && what !== "group") return;
    var want = what === "group" ? groupRule_(groupList(mapRows_(ss))) : ch.rule(choiceKeys(rowObj(v[0], idx), ch.accounts, ch.markets, ch.groups)[what]);
    if (ruleSig_(rg.getDataValidation()) !== ruleSig_(want)) rg.setDataValidation(want);
  } catch (err) {}
}
/* enough of a rule to tell whether a cell has it already */
function ruleSig_(rule) {
  if (!rule) return "";
  var t = rule.getCriteriaType(), v = rule.getCriteriaValues(), T = SpreadsheetApp.DataValidationCriteria;
  if (t === T.VALUE_IN_RANGE) return "range " + v[0].getSheet().getName() + " " + v[0].getColumn() + " " + v[0].getNumRows();
  if (t === T.VALUE_IN_LIST) return "list " + v[0].join("|") + " " + rule.getAllowInvalid();
  return String(t);
}

/* ---------- filling empty cells: ad set, Facebook Page, Instagram account, product set (rules in Builders.gs, autoFill) ---------- */
/* rows r0..r1 of the Ads tab (default: all of them); skip: {key: true} for cells someone has just edited. Returns how many rows it filled. */
function fillRows_(ss, r0, r1, skip) {
  var sh = ss.getSheetByName(TABS.ads);
  if (!sh) return 0;
  r0 = r0 || 2; r1 = r1 || sh.getLastRow();
  var w = sh.getLastColumn();
  if (r1 < r0 || r0 < 2 || !w) return 0;
  var idx = colIndex(header(sh), ADS_COLS), v = sh.getRange(r0, 1, r1 - r0 + 1, w).getValues(), ctx = null, n = 0, accounts = null;
  v.forEach(function (r, i) {
    var o = rowObj(r, idx);
    /* a bare account number (as another tool may write it) becomes the dropdown's own "number - name", so the cell isn't marked invalid */
    if (idx.account != null && /^(?:act_)?\d{5,}$/.test(String(o.account == null ? "" : o.account).trim())) {
      if (!accounts) accounts = accountList_(ss);
      var label = accountLabel(o.account, accounts);
      if (label) sh.getRange(r0 + i, idx.account + 1).setValue(label);
    }
    if (!needsFill(o)) return;
    if (!ctx) ctx = fillContext_(ss);
    var f = autoFill(o, ctx);
    FILL_KEYS.forEach(function (k) { if (f[k] && (idx[k] == null || (skip && skip[k]))) delete f[k]; });
    if (!FILL_KEYS.some(function (k) { return f[k]; })) return;
    FILL_KEYS.forEach(function (k) { if (f[k]) sh.getRange(r0 + i, idx[k] + 1).setValue(f[k].value); });
    n++;
    try { log(o.key, "Filled", fillText(f)); } catch (e) {}
  });
  return n;
}
/* the ad accounts in the Lists tab: one column, so it is cheap to read on a click */
function accountList_(ss) {
  var lists = ss.getSheetByName(TABS.lists), rg = lists && lists.getLastRow() > 1 ? listRange_(lists, "Ad accounts") : null;
  return rg ? rg.getValues().map(function (r) { return { id: idOf(r[0]), label: String(r[0]).trim() }; }).filter(function (a) { return a.id; }) : [];
}
/* what the rules read: the Lists tab, Settings and the Ad set map */
function fillContext_(ss) {
  var lists = ss.getSheetByName(TABS.lists);
  var l = lists && lists.getLastRow() > 1 ? listsFromValues(lists.getDataRange().getValues()) : { adsets: [], sets: [] };
  return { adsets: l.adsets, sets: l.sets, settings: settings_(), map: mapRows_(ss) };
}
/* Someone empties a row again (its Row ID, ad name, ad account and market are gone, and the edit left blanks): what was filled in goes too,
   or the row would still count as filled and the next appended row would land under it */
function unfillEmptied_(sh, idx, r0, r1, c0, c1) {
  var w = sh.getLastColumn();
  if (!w) return;
  sh.getRange(r0, 1, r1 - r0 + 1, w).getValues().forEach(function (r, i) {
    var o = rowObj(r, idx), edited = r.slice(c0, c1 + 1);
    if (!["key", "name", "account", "market"].every(function (k) { return blankCell(o[k]); }) || !edited.every(function (x) { return x === "" || x === false || x == null; })) return;
    FILL_KEYS.forEach(function (k) { if (idx[k] != null && !blankCell(o[k])) sh.getRange(r0 + i, idx[k] + 1).clearContent(); });
  });
}
function editedFill_(hit) { var o = {}; FILL_KEYS.forEach(function (k) { if (hit(k)) o[k] = true; }); return o; }

/* ---------- reading the rows ---------- */
function readAll_() {
  var ss = SpreadsheetApp.getActive(), ads = ss.getSheetByName(TABS.ads);
  if (!ads) throw new Error("No Ads tab: Ad launcher → Set up the sheet.");
  var v = ads.getDataRange().getValues(), idx = colIndex(v[0], ADS_COLS), miss = missingCols(idx, ADS_COLS, ["key", "launch", "status", "result", "adId", "name", "format"]);
  if (miss.length) throw new Error("The Ads tab is missing columns: " + miss.join(", ") + ". Run Ad launcher → Set up the sheet.");
  var tz = ss.getSpreadsheetTimeZone();
  var rows = v.slice(1).map(function (r, i) { var o = rowObj(r, idx); o._row = i + 2; o.start = whenCell_(o.start, tz); o.end = whenCell_(o.end, tz); return o; });
  /* the ad set map's defaults (product set) and the Settings defaults (Page, Instagram) fill empty cells */
  var cs = ss.getSheetByName(TABS.cards), cards = {};
  if (cs && cs.getLastRow() > 1) { var cv = cs.getDataRange().getValues(), ci = colIndex(cv[0], CARD_COLS); cv.slice(1).forEach(function (r) { var o = rowObj(r, ci); if (o.key) (cards[o.key] = cards[o.key] || []).push(o); }); }
  var map = mapRows_(ss), st = settings_();
  rows = rows.map(function (o) { var x = withMapDefaults(o, map); if (!x.page) x.page = marketPage(x.market, st); if (!x.ig) x.ig = st["Default Instagram account"]; return x; });
  return { sheet: ads, idx: idx, rows: rows, cards: cards, map: map };
}
/* a date cell -> what someone would type: "2026-11-20", or "2026-11-20T09:00" when it has a time (a date cell at 00:00 counts as the date alone) */
function whenCell_(v, tz) {
  if (Object.prototype.toString.call(v) !== "[object Date]") return v == null ? "" : v;
  return Utilities.formatDate(v, tz, "yyyy-MM-dd'T'HH:mm").replace(/T00:00$/, "");
}
function ticked_(all) { return all.rows.filter(function (o) { return boolCell(o.launch) && !adIdCell(o.adId); }); }
function sortedCards(list) { return (list || []).slice().sort(function (a, b) { return (+a.n || 0) - (+b.n || 0); }); }
function writeRow_(all, o, vals) {
  Object.keys(vals).forEach(function (k) { if (all.idx[k] != null) all.sheet.getRange(o._row, all.idx[k] + 1).setValue(vals[k]); });
  if (all.idx.updated != null) all.sheet.getRange(o._row, all.idx.updated + 1).setValue(new Date());
  SpreadsheetApp.flush();
}

/* ---------- check ---------- */
/* keys: only the rows with these Row IDs (a request from another tool); null = every ticked row (the menu). -> {n, bad} */
function checkRows_(keys) {
  try { syncAll_(SpreadsheetApp.getActive(), [[TABS.ads, ADS_COLS]], true); } catch (e) {}
  try { fillRows_(SpreadsheetApp.getActive()); } catch (e) { log("", "Fill empty cells", "Error: " + (e.message || e)); }
  /* a row still "Creating…" is left as it is: the next Create looks for the ad a stopped run may have made, instead of making a second one */
  var all = readAll_(), lk = lookups_(), rows = rowsAsked(ticked_(all), keys).filter(function (o) { return o.status !== STATUS.creating; }), bad = 0;
  rows.forEach(function (o) {
    var c = checkAd(o, sortedCards(all.cards[o.key]), lk, all.map);
    if (c.errors.length) bad++;
    writeRow_(all, o, { status: c.errors.length ? STATUS.error : STATUS.checked, result: checkText(c) });
  });
  return { n: rows.length, bad: bad };
}
function checkTicked() { toast(checkSummary(checkRows_(null), false)); }

/* ---------- create ---------- */
/* keys as in checkRows_; t0: when this run started (Google stops a run at 6 minutes). The caller holds the document lock.
   -> {n, made, failed, left, leftKeys}: leftKeys are the rows not done yet (no time left, a video Meta is still processing, Meta's limit) */
function createRows_(keys, t0) {
  var made = 0, failed = 0, leftKeys = [];
  token_();
  try { syncAll_(SpreadsheetApp.getActive(), [[TABS.ads, ADS_COLS]], true); } catch (e) {}
  try { fillRows_(SpreadsheetApp.getActive()); } catch (e) { log("", "Fill empty cells", "Error: " + (e.message || e)); }
  try { tidyRules_(); } catch (e) { log("", "Tidy rules", "Error: " + (e.message || e)); }
  try { mergeRules_(); } catch (e) { log("", "Merge rules", "Error: " + (e.message || e)); }
  /* a ticked row that has its ad already but misses one of its rules (a rule Meta refused) gets only that rule */
  var all = readAll_(), lk = lookups_(), rows = rowsAsked(ticked_(all), keys).concat(rulesDue_(all, lk, keys)), uploads = uploads_();
  var rest = function (i) { rows.slice(i).forEach(function (x) { leftKeys.push(String(x.key == null ? "" : x.key).trim()); }); };
  for (var i = 0; i < rows.length; i++) {
    if (Date.now() - t0 > TIME_BUDGET_MS) { rest(i); break; }
    var o = rows[i];
    try {
      var r = adIdCell(o.adId) ? rulesOnly_(all, o, lk) : createOne_(all, o, lk, uploads);
      if (r === "waiting") leftKeys.push(String(o.key == null ? "" : o.key).trim()); else if (r === "rulefail") failed++; else made++;
    } catch (e) {
      if (e.rateLimited) {
        writeRow_(all, o, { status: STATUS.limit, result: "Meta's limit for new apps was reached: run it again in 5 minutes." });
        log(o.key, "Create", "Rate limit: " + (e.message || e));
        rest(i); break;
      }
      failed++;
      writeRow_(all, o, { status: STATUS.error, result: String(e.message || e) });
      log(o.key, "Create", "Error: " + (e.message || e));
    }
  }
  return { n: rows.length, made: made, failed: failed, left: leftKeys.length, leftKeys: leftKeys.filter(function (k) { return k; }) };
}
function createTicked() {
  var lock = LockService.getDocumentLock(), r;
  if (!lock.tryLock(5000)) { toast("Someone else is creating ads right now: try again in a minute."); return; }
  try { r = createRows_(null, Date.now()); } finally { lock.releaseLock(); }
  toast(createSummary(r, false));
}

/* ---------- requests from other tools: Check and Create without the menu ---------- */
/* Run by a timer once a minute (switched on with Ad launcher → Requests from other tools…), under the name of whoever switched it on.
   It does what the menu does, for the Row IDs a request names, and writes the outcome back into the request's line. */
var REQUEST_START_MS = 3.5 * 60 * 1000;   /* no new request is started after this much of a run */
function runRequests() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(TABS.requests), t0 = Date.now();
  try { tidyDaily_(); } catch (e) { log("", "Tidy rules", "Error: " + (e.message || e)); }
  if (!sh || sh.getLastRow() < 2) return;
  var idx = colIndex(header(sh), REQUEST_COLS), todo = [];
  if (idx.status == null || idx.action == null || idx.rows == null || idx.at == null) return;
  sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().forEach(function (r, i) {
    var o = rowObj(r, idx), p = requestPlan(o, t0);
    if (p.todo !== "skip") todo.push({ row: i + 2, o: o, p: p });
  });
  if (!todo.length) return;
  /* a Requests tab from an older version has no "Rows left" column yet */
  if (idx.left == null) { ensureTab(ss, TABS.requests, REQUEST_COLS); idx = colIndex(header(sh), REQUEST_COLS); }
  /* new requests first, then the ones carrying on, so one ad isn't stuck behind a big batch */
  todo.sort(function (a, b) { return (a.p.more ? 1 : 0) - (b.p.more ? 1 : 0) || a.row - b.row; });
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000)) return;   /* ads are being created from the menu or by another timer: the request waits for the next minute */
  try {
    todo.forEach(function (w) {
      var put = function (vals) { Object.keys(vals).forEach(function (k) { if (idx[k] != null) sh.getRange(w.row, idx[k] + 1).setValue(vals[k]); }); SpreadsheetApp.flush(); };
      if (norm(sh.getRange(w.row, idx.status + 1).getValue()) !== "waiting") return;   /* another timer took it meanwhile */
      if (w.p.todo !== "run") { put({ status: w.p.todo === "expired" ? REQUEST_STATUS.expired : REQUEST_STATUS.error, result: w.p.why, done: new Date() }); return; }
      if (Date.now() - t0 > REQUEST_START_MS) return;
      var what = w.p.action === "check" ? "Check" : "Create", who = String(w.o.by || "").trim() || "another tool";
      put({ status: REQUEST_STATUS.running });
      try {
        var text, r = null;
        if (w.p.action === "check") text = checkSummary(checkRows_(w.p.keys), true);
        else {
          r = createRows_(w.p.keys, t0);
          var tally = w.p.more || r.leftKeys.length ? requestTally(readAll_().rows, w.p.all) : null;
          if (r.leftKeys.length) {
            /* carry on next minute with the rest; "Asked" moves only when this run made progress */
            var vals = { status: REQUEST_STATUS.waiting, result: progressText(tally), left: r.leftKeys.join(", ") };
            if (r.made || r.failed) vals.at = new Date().toISOString();
            put(vals);
            log("", "Request", what + " asked by " + who + ": " + progressText(tally));
            return;
          }
          text = w.p.more ? createSummary({ n: tally.n, made: tally.made, failed: tally.failed, left: 0 }, true) : createSummary(r, true);
        }
        put({ status: REQUEST_STATUS.done, result: text, done: new Date(), left: "" });
        log("", "Request", what + " asked by " + who + " for " + w.p.all.join(", ") + ": " + text);
      } catch (e) {
        put({ status: REQUEST_STATUS.error, result: String(e.message || e), done: new Date() });
        log("", "Request", what + " asked by " + who + ": Error: " + (e.message || e));
      }
    });
    trimRequests_(sh, idx);
  } finally { lock.releaseLock(); }
}
/* the tab keeps its last 200 lines; older ones go once none of them is still waiting or running */
function trimRequests_(sh, idx) {
  var extra = sh.getLastRow() - 1 - 200;
  if (extra < 50) return;
  var open = sh.getRange(2, idx.status + 1, extra, 1).getValues().some(function (r) { var s = norm(r[0]); return s === "waiting" || s === "running"; });
  if (!open) sh.deleteRows(2, extra);
}
/* The switch: Google lets a timer run only for a person who turned it on, so this asks and then makes or removes that person's timer. */
function requestsSwitch() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive(), props = PropertiesService.getScriptProperties();
  var mine = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === "runRequests"; });
  var me = Session.getActiveUser().getEmail() || "someone", by = props.getProperty("REQUESTS_BY") || "";
  var what = "Once a minute this sheet looks for Check and Create requests that other tools (a dashboard, a script, an agent) add to the Requests tab, and runs them, as the menu does. Ads are still created paused.";
  if (mine.length) {
    if (ui.alert("Requests from other tools: ON", "Switched on under your name. " + what + "\n\nSwitch it off?", ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
    mine.forEach(function (t) { ScriptApp.deleteTrigger(t); });
    props.deleteProperty("REQUESTS_BY");
    setSetting_(ss, "Requests from other tools", "Off");
    log("", "Requests", "Switched off");
    ui.alert("Switched off. Requests from other tools now wait until someone switches it on again.");
    return;
  }
  var ask = by && by !== me ? "Switched on by " + by + ". If requests no longer get an answer, their access may have ended.\n\nSwitch it on under your name too?" : "It is off. " + what + "\n\nIt runs under your name, with your access to the visuals in Drive. Switch it on?";
  if (ui.alert("Requests from other tools" + (by && by !== me ? ": ON" : ": OFF"), ask, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  ensureTab(ss, TABS.requests, REQUEST_COLS);
  ScriptApp.newTrigger("runRequests").timeBased().everyMinutes(1).create();
  props.setProperty("REQUESTS_BY", me);
  setSetting_(ss, "Requests from other tools", "On: " + me);
  log("", "Requests", "Switched on");
  ui.alert("Switched on. A request from another tool is picked up within about a minute.");
}
/* one Settings value, in its own row (added when the row isn't there yet) */
function setSetting_(ss, name, value) {
  var st = ss.getSheetByName(TABS.settings);
  if (!st) return;
  var names = st.getLastRow() ? st.getRange(1, 1, st.getLastRow(), 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [], at = names.indexOf(name);
  if (at < 0) st.appendRow([name, value]); else st.getRange(at + 1, 2).setValue(value);
}
function createOne_(all, o, lk, uploads) {
  var cards = sortedCards(all.cards[o.key]), c = checkAd(o, cards, lk, all.map);
  if (c.errors.length) { writeRow_(all, o, { status: STATUS.error, result: c.errors.join(" ") }); throw new Error(c.errors.join(" ")); }
  var acc = idOf(o.account), adsetId = c.adset.id;
  /* a run that stopped half-way: the ad may exist already */
  if (o.status === STATUS.creating) {
    var found = graphAll(adsetId + "/ads", { fields: "id,name", limit: 200 }).filter(function (x) { return x.name === o.name; })[0];
    if (found) return afterAd_(all, o, acc, found.id, c, "Found it in the ad set (created by the last run).");
  }
  writeRow_(all, o, { status: STATUS.creating, result: "" });
  var media = { cardRows: cards };
  var f = c.format;
  if (f === "image") { media.feed = imageFor_(acc, driveId(o.feed), uploads); if (o.story) media.story = imageFor_(acc, driveId(o.story), uploads); }
  if (f === "collection") {
    media.feed = mediaAny_(acc, driveId(o.feed), uploads); if (o.story) media.story = mediaAny_(acc, driveId(o.story), uploads);
    if ((media.feed.video && !media.feed.ready) || (media.story && media.story.video && !media.story.ready)) { writeRow_(all, o, { status: STATUS.waiting, result: "Meta is still processing the video: run it again in a few minutes." }); return "waiting"; }
  }
  if (f === "video") {
    media.feed = videoFor_(acc, driveId(o.feed), uploads); if (o.story) media.story = videoFor_(acc, driveId(o.story), uploads);
    if (!media.feed.ready || (media.story && !media.story.ready)) { writeRow_(all, o, { status: STATUS.waiting, result: "Meta is still processing the video: run it again in a few minutes." }); return "waiting"; }
  }
  if (f === "carousel") {
    media.cards = cards.map(function (cd) { return mediaAny_(acc, driveId(cd.visual), uploads); });
    if (media.cards.some(function (m) { return m.video && !m.ready; })) { writeRow_(all, o, { status: STATUS.waiting, result: "Meta is still processing a card's video: run it again in a few minutes." }); return "waiting"; }
  }
  var st = settings_(), opt = creativeOptions(st);
  opt.awareness = c.awareness;
  opt.site = marketSite(o.market, st);
  var creative = graph("POST", "act_" + acc + "/adcreatives", buildCreative(o, media, opt), { idem: true });
  var ad = graph("POST", "act_" + acc + "/ads", buildAd(o, adsetId, creative.id, c.schedule, opt), { idem: true });
  return afterAd_(all, o, acc, ad.id, c, "");
}
/* The ad exists: make the rules it doesn't have yet (the dates of an ad whose campaign takes none), then mark the row.
   A rule Meta refuses leaves the ad as it is (paused) and says so in the row; ticking the row and creating again makes only that rule. */
function afterAd_(all, o, acc, adId, c, first, logText) {
  var todo = missingRules(c.schedule.rules, recordedRules_(), adId);
  try { makeRules_(o, acc, adId, todo); }
  catch (e) {
    writeRow_(all, o, { adId: adLink_(acc, adId), status: STATUS.error, result: ruleFailText(adId, e.ruleKind, String(e.message || e)), launch: false });
    log(o.key, "Rule", "Error for ad " + adId + ": " + (e.message || e));
    return "rulefail";
  }
  done_(all, o, acc, adId, [first].concat(c.warnings, c.schedule.note ? [c.schedule.note] : [], [pausedText(c.schedule)]).filter(Boolean).join(" "), logText);
  return "done";
}
function done_(all, o, acc, adId, note, logText) {
  writeRow_(all, o, { adId: adLink_(acc, adId), status: STATUS.done, result: note, launch: false });
  log(o.key, "Create", logText || "Ad " + adId + " (paused)");
}
function adLink_(acc, adId) {
  var link = "https://adsmanager.facebook.com/adsmanager/manage/ads?act=" + acc + "&selected_ad_ids=" + adId;
  return '=HYPERLINK("' + link + '","' + adId + '")';
}

/* ---------- Meta rules for an ad's dates ---------- */
/* The sheet's rules switch only ads it made itself (filter = their ad IDs), one rule per moment shared by every such ad;
   it changes and deletes only the rules in its own Rules tab. */
function rulesTab_(ss) {
  var had = !!ss.getSheetByName(TABS.rules), sh = ensureTab(ss, TABS.rules, RULE_COLS);
  if (!had) sh.hideSheet();
  return sh;
}
function recordedRules_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.rules);
  if (!sh || sh.getLastRow() < 2) return [];
  var idx = colIndex(header(sh), RULE_COLS);
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().map(function (r, i) { var o = rowObj(r, idx); o._row = i + 2; return o; });
}
function makeRules_(o, acc, adId, todo) {
  if (!todo.length) return;
  var sh = rulesTab_(SpreadsheetApp.getActive()), idx = colIndex(header(sh), RULE_COLS), w = sh.getLastColumn();
  todo.forEach(function (r) {
    /* the ad joins the sheet's rule for the same moment, if there is one; else it gets a new rule */
    var shared = sharedRule(recordedRules_(), acc, r), ruleId = "", ids = [adId], how = "";
    try {
      if (shared) {
        ids = shared.adIds.indexOf(adId) < 0 ? shared.adIds.concat([adId]) : shared.adIds;
        try { graph("POST", shared.rule, buildRule(o, ids, r)); ruleId = shared.rule; how = "joined"; }
        catch (e) {
          if (ruleGone(e.meta)) markRuleDeleted_(shared.rule);
          else log(o.key, "Rule", "Couldn't add ad " + adId + " to rule " + shared.rule + " (" + (e.message || e) + "): it gets a rule of its own.");
          ids = [adId];
        }
      }
      if (!ruleId) {
        var j = graph("POST", "act_" + acc + "/adrules_library", buildRule(o, ids, r), { idem: true });
        if (!j || !j.id) throw new Error("Meta didn't return a rule ID.");
        ruleId = String(j.id);
      }
    } catch (e) { e.ruleKind = r.kind; throw e; }
    var vals = { rule: plainText(ruleId), account: plainText(acc), adId: plainText(adId), key: plainText(o.key), name: plainText(o.name), kind: r.kind, when: r.when || "",
      from: Math.floor(r.from / 1000), to: Math.floor(r.to / 1000), made: new Date(), deleted: "" }, row = [];
    for (var k = 0; k < w; k++) row.push("");
    Object.keys(vals).forEach(function (k) { if (idx[k] != null) row[idx[k]] = vals[k]; });
    sh.appendRow(row);
    log(o.key, "Rule", how === "joined" ? "Rule " + ruleId + " now switches " + ids.length + " ads " + r.kind + " " + (r.when || "") + " (ad " + adId + " added)" : "Rule " + ruleId + " switches ad " + adId + " " + r.kind + " " + (r.when || ""));
  });
}
/* the row's dates as the ad's ad set takes them */
function rowSchedule_(o, lk, map) {
  var as = resolveAdset(o, map);
  return scheduleOf(o, as.id && lk.adsets ? lk.adsets[as.id] || null : null, lk);
}
/* ticked rows that have their ad already and miss a planned rule */
function rulesDue_(all, lk, keys) {
  var rec = null;
  return rowsAsked(all.rows.filter(function (o) { return boolCell(o.launch) && adIdCell(o.adId); }), keys).filter(function (o) {
    var sch = rowSchedule_(o, lk, all.map);
    if (!sch.rules.length) return false;
    rec = rec || recordedRules_();
    return missingRules(sch.rules, rec, o.adId).length > 0;
  });
}
function rulesOnly_(all, o, lk) {
  var sch = rowSchedule_(o, lk, all.map), adId = adIdCell(o.adId);
  return afterAd_(all, o, idOf(o.account), adId, { warnings: sch.warnings, schedule: sch }, "", "Rules made for ad " + adId);
}
/* a rule Meta no longer has: its lines in the Rules tab are marked deleted, so no new ad joins it */
function markRuleDeleted_(ruleId) {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.rules);
  if (!sh) return;
  var idx = colIndex(header(sh), RULE_COLS);
  recordedRules_().forEach(function (x) { if (idText(x.rule) === String(ruleId) && blankCell(x.deleted)) sh.getRange(x._row, idx.deleted + 1).setValue(new Date()); });
}
/* Rules the sheet made separately for the same moment become one: the first gets every ad, the others are deleted.
   Only rules whose moment is still to come; at every Create and once a day. */
function mergeRules_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.rules), n = 0;
  if (!sh) return 0;
  var idx = colIndex(header(sh), RULE_COLS);
  ruleMerges(recordedRules_(), Date.now()).forEach(function (g) {
    try { graph("POST", g.keep, buildRule(null, g.adIds, g.rule)); }
    catch (e) { log("", "Merge rules", "Rule " + g.keep + " not updated: " + (e.message || e)); return; }
    g.drop.forEach(function (id) {
      try { graph("DELETE", id, {}); }
      catch (e) { if (!ruleGone(e.meta)) { log("", "Merge rules", "Rule " + id + " not deleted: " + (e.message || e)); return; } }
      g.rows.forEach(function (x) { if (idText(x.rule) === id) sh.getRange(x._row, idx.rule + 1).setValue(plainText(g.keep)); });
    });
    n++;
    log("", "Merge rules", "Rule " + g.keep + " now switches " + g.adIds.length + " ads " + g.rule.kind + " " + g.rule.when + "; " + g.drop.length + " rule" + (g.drop.length === 1 ? "" : "s") + " for the same moment deleted");
  });
  return n;
}
/* A day after its window a rule has done its work: the sheet deletes it, so the ad account stays under Meta's 250 rules.
   A rule several ads share is deleted once, and all its lines are marked. */
function tidyRules_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.rules), n = 0, done = {};
  if (!sh) return 0;
  var idx = colIndex(header(sh), RULE_COLS);
  rulesToTidy(recordedRules_(), Date.now()).forEach(function (x) {
    var id = idText(x.rule);
    if (!own(done, id)) {
      done[id] = true;
      try { graph("DELETE", id, {}); n++; }
      catch (e) { if (!ruleGone(e.meta)) { log(x.key, "Tidy rules", "Rule " + id + " not deleted: " + (e.message || e)); done[id] = false; return; } n++; }
    }
    if (!done[id]) return;
    sh.getRange(x._row, idx.deleted + 1).setValue(new Date());
  });
  if (n) log("", "Tidy rules", n + " finished rule" + (n === 1 ? "" : "s") + " deleted");
  return n;
}
/* once a day, from the requests timer */
function tidyDaily_() {
  var props = PropertiesService.getScriptProperties(), today = new Date().toISOString().slice(0, 10);
  if (!props.getProperty("META_TOKEN") || props.getProperty("RULES_TIDIED") === today) return;
  props.setProperty("RULES_TIDIED", today);
  tidyRules_();
  mergeRules_();
}

/* ---------- media: Drive → Meta, uploaded once per ad account ---------- */
function uploads_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.uploads), out = { sheet: sh, map: {} };
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(function (r) { if (r[0] && r[3]) out.map[r[0] + "|" + r[1]] = { kind: r[2], ref: String(r[3]) }; });
  return out;
}
function remember_(uploads, file, acc, kind, ref) {
  uploads.map[file + "|" + acc] = { kind: kind, ref: ref };
  if (uploads.sheet) uploads.sheet.appendRow([file, acc, kind, ref, new Date()]);
}
function driveFile_(id) {
  if (!id) throw new Error("Missing Drive link.");
  try { return DriveApp.getFileById(id); } catch (e) { throw new Error("Can't open Drive file " + id + ": check that you have access to it."); }
}
function mediaAny_(acc, id, uploads) { var f = driveFile_(id); return videoMime(f.getMimeType()) ? videoFor_(acc, id, uploads) : imageFor_(acc, id, uploads); }
function imageFor_(acc, id, uploads) {
  var hit = uploads.map[id + "|" + acc];
  if (hit && hit.kind === "image") return { hash: hit.ref };
  var f = driveFile_(id), mt = f.getMimeType();
  if (!/^image\/(png|jpe?g|gif|webp)$/.test(mt)) throw new Error(f.getName() + " is not a png/jpg image (" + mt + ").");
  if (f.getSize() > 30 * 1024 * 1024) throw new Error(f.getName() + " is over 30 MB, Meta's image limit.");
  var j = graph("POST", "act_" + acc + "/adimages", { bytes: Utilities.base64Encode(f.getBlob().getBytes()), name: f.getName() });
  var img = j.images && j.images[Object.keys(j.images)[0]];
  if (!img || !img.hash) throw new Error("Meta didn't return an image hash for " + f.getName() + ".");
  remember_(uploads, id, acc, "image", img.hash);
  return { hash: img.hash };
}
function videoFor_(acc, id, uploads) {
  var hit = uploads.map[id + "|" + acc], vid;
  if (hit && hit.kind === "video") vid = hit.ref;
  else {
    var f = driveFile_(id), mt = f.getMimeType();
    if (!videoMime(mt)) throw new Error(f.getName() + " is not a video or a GIF (" + mt + ").");
    if (f.getSize() > 45 * 1024 * 1024) throw new Error(f.getName() + " is over 45 MB: export a smaller file, or upload this one in Ads Manager.");
    var j = graph("POST", "act_" + acc + "/advideos", { source: f.getBlob(), name: f.getName() }, { video: true, multipart: true });
    if (!j.id) throw new Error("Meta didn't return a video ID for " + f.getName() + ".");
    vid = String(j.id);
    remember_(uploads, id, acc, "video", vid);
  }
  var t0 = Date.now(), status = "";
  while (Date.now() - t0 < VIDEO_WAIT_MS) {
    var s = graph("GET", vid, { fields: "status" });
    status = s.status && s.status.video_status;
    if (status === "ready") break;
    if (status === "error") throw new Error("Meta couldn't process the video " + vid + ".");
    Utilities.sleep(5000);
  }
  if (status !== "ready") return { video: vid, ready: false };
  return { video: vid, thumbHash: thumbFor_(acc, vid, uploads), ready: true };
}
/* The video's own preferred frame, saved as an ad image: Meta asks for a thumbnail and advises against its CDN links */
function thumbFor_(acc, vid, uploads) {
  var hit = uploads.map["thumb:" + vid + "|" + acc];
  if (hit) return hit.ref;
  var uri = "";
  try { var th = graph("GET", vid + "/thumbnails", { fields: "uri,is_preferred" }).data || []; var pick = th.filter(function (x) { return x.is_preferred; })[0] || th[0]; uri = pick ? pick.uri : ""; } catch (e) { uri = ""; }
  if (!uri) { var pc = graph("GET", vid, { fields: "picture" }); uri = pc.picture || ""; }
  if (!uri) throw new Error("Meta has no thumbnail for video " + vid + " yet: run it again in a minute.");
  var res = UrlFetchApp.fetch(uri, { muteHttpExceptions: true });
  if (res.getResponseCode() >= 300) throw new Error("Couldn't download the thumbnail of video " + vid + ".");
  var j = graph("POST", "act_" + acc + "/adimages", { bytes: Utilities.base64Encode(res.getBlob().getBytes()), name: "thumb-" + vid + ".jpg" });
  var img = j.images && j.images[Object.keys(j.images)[0]];
  if (!img || !img.hash) throw new Error("Meta didn't return an image hash for the thumbnail of video " + vid + ".");
  remember_(uploads, "thumb:" + vid, acc, "image", img.hash);
  return img.hash;
}

/* ---------- small helpers ---------- */
function toast(msg) { SpreadsheetApp.getActive().toast(msg, "Ad launcher", 8); }
function log(rowKey, what, result) {
  var sh = SpreadsheetApp.getActive().getSheetByName(TABS.log);
  if (sh) sh.appendRow([new Date(), Session.getActiveUser().getEmail() || "", rowKey || "", what, result]);
}
