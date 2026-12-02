/* Meta ad launcher: the pure part (no SpreadsheetApp, DriveApp or UrlFetchApp in this file).
   Reads the sheet's rows, checks them and builds the Marketing API request bodies.
   Apps Script loads a project's files in any order, so nothing here reads another file's globals at load time: the team's markets
   (Settings → Markets) and groups (the Ad set map) come in as parameters or through the Settings object.
   Tested offline with scripts/tests/pure_builders_test.js. */

/* ---------- the sheet ---------- */
var ADS_COLS = [
  ["key", "Row ID"], ["launch", "Launch"], ["status", "Status"], ["result", "Result"], ["adId", "Meta ad ID"],
  ["account", "Ad account"], ["adset", "Ad set"], ["market", "Market"], ["group", "Group"],
  ["name", "Ad name"], ["format", "Format"], ["page", "Facebook Page"], ["ig", "Instagram account"],
  ["body", "Primary text"], ["title", "Headline"], ["desc", "Description"], ["url", "Website URL"], ["params", "URL parameters"],
  ["cta", "Call to action"], ["feed", "Feed visual (1:1 or 4:5)"], ["story", "Story visual (9:16)"], ["productSet", "Product set"],
  ["source", "Source"], ["sentBy", "Sent by"], ["updated", "Last update"], ["start", "Start date"], ["end", "End date"]
];
var CARD_COLS = [["key", "Row ID"], ["n", "Card"], ["visual", "Visual"], ["title", "Headline"], ["desc", "Description"], ["url", "Website URL"]];
var MAP_COLS = [["account", "Ad account"], ["market", "Market"], ["group", "Group"], ["adset", "Ad set"], ["productSet", "Product set"]];
var UPLOAD_COLS = [["file", "Drive file"], ["account", "Ad account"], ["kind", "Kind"], ["ref", "Image hash / video ID"], ["at", "Uploaded"]];
var FORMAT_NAMES = ["Single image", "Carousel", "Video", "Catalog", "Collection"];
var CTA_TYPES = ["SHOP_NOW", "LEARN_MORE", "GET_OFFER", "ORDER_NOW", "BUY_NOW", "SIGN_UP", "NO_BUTTON"];
/* the groups every sheet offers; the Ad set map adds the team's own (free text, e.g. "Value" or "Retargeting") */
var DEFAULT_GROUPS = ["Sales", "Awareness", "Catalog", "Other"];
var STATUS = { ready: "Ready", creating: "Creating…", waiting: "Waiting for video", limit: "Waiting (Meta limit)", done: "Created (paused)", error: "Error", checked: "Checked" };

/* header row -> {key: column index}; unknown headers are ignored, so the team can add their own columns */
function colIndex(headers, cols) {
  var out = {}, want = {};
  cols.forEach(function (c) { want[norm(c[1])] = c[0]; });
  (headers || []).forEach(function (h, i) { var k = want[norm(h)]; if (k && out[k] == null) out[k] = i; });
  return out;
}
function norm(s) { return String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim(); }
function rowObj(values, idx) {
  var o = {};
  Object.keys(idx).forEach(function (k) { var v = values[idx[k]]; o[k] = typeof v === "string" ? v.trim() : v; });
  return o;
}
function missingCols(idx, cols, required) { return required.filter(function (k) { return idx[k] == null; }).map(function (k) { return colLabel(cols, k); }); }
function colLabel(cols, k) { for (var i = 0; i < cols.length; i++) if (cols[i][0] === k) return cols[i][1]; return k; }
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function valuesOf(o) { return Object.keys(o || {}).map(function (k) { return o[k]; }); }

/* "200000000000001 - NL - Sales - Broad" -> "200000000000001"; "act_123" -> "123" */
function idOf(cell) {
  var s = String(cell == null ? "" : cell).trim(), m = /^(?:act_)?(\d{5,})\b/.exec(s);
  return m ? m[1] : "";
}
/* Drive link or id -> file id */
function driveId(cell) {
  var s = String(cell == null ? "" : cell).trim(), m;
  if (!s) return "";
  if ((m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(s))) return m[1];
  if ((m = /[?&]id=([A-Za-z0-9_-]{20,})/.exec(s))) return m[1];
  if (/^[A-Za-z0-9_-]{20,}$/.test(s)) return s;
  return "";
}
function formatOf(cell) {
  var s = norm(cell);
  if (!s || /single|image|static|banner/.test(s)) return s ? "image" : "";
  if (/carousel/.test(s)) return "carousel";
  if (/video/.test(s)) return "video";
  if (/catalog|dpa|dynamic/.test(s)) return "catalog";
  if (/collection/.test(s)) return "collection";
  return "";
}
/* Meta takes an animated GIF as a video (Help Center "Use a GIF in your video ad"); designers' "video banner" files are often GIFs */
function videoMime(mt) { var m = String(mt || "").toLowerCase(); return /^video\//.test(m) || m === "image/gif"; }
function ctaOf(cell) { var s = String(cell || "").toUpperCase().trim().replace(/[\s-]+/g, "_"); return CTA_TYPES.indexOf(s) >= 0 ? s : (s ? "" : "SHOP_NOW"); }
/* "?utm_source=facebook&utm_medium=paid" -> "utm_source=facebook&utm_medium=paid" */
function urlTags(cell) { return String(cell || "").trim().replace(/^[?&]+/, ""); }
/* A Website URL that already carries the UTMs: keep the page clean and move the query into url_tags (Meta adds them back) */
function splitLink(url, params) {
  var u = String(url || "").trim(), q = urlTags(params), i = u.indexOf("?");
  if (i >= 0 && !q) { q = u.slice(i + 1); u = u.slice(0, i); }
  return { link: u, tags: q };
}
function isHttpUrl(s) { return /^https:\/\/[^\s/]+\.[^\s]+$/i.test(String(s || "").trim()); }
function boolCell(v) { return v === true || /^(true|yes|ja|x|1|✓)$/i.test(String(v == null ? "" : v).trim()); }

/* ---------- markets and groups ---------- */
/* Settings → Markets ("NL, DE, UK") -> ["NL", "DE", "UK"]: the market codes the team writes, in capitals, in its campaign and ad set names */
function marketList(st) {
  var out = [];
  String(st && st["Markets"] != null ? st["Markets"] : "").split(/[\s,;]+/).forEach(function (m) {
    m = m.toUpperCase();
    if (/^[A-Z]{2,4}$/.test(m) && out.indexOf(m) < 0) out.push(m);
  });
  return out;
}
/* a cell's market when it is one of the team's markets, else "" */
function marketCode(v, markets) { var mk = String(v == null ? "" : v).toUpperCase().trim(); return (markets || []).indexOf(mk) >= 0 ? mk : ""; }
/* the groups a row can pick: the defaults, then every group the Ad set map uses, each once */
function groupList(mapRows) {
  var out = [], seen = {};
  DEFAULT_GROUPS.concat((mapRows || []).map(function (m) { return String(m && m.group != null ? m.group : "").replace(/\|/g, " ").replace(/\s+/g, " ").trim(); }))
    .forEach(function (g) { var k = norm(g); if (k && !own(seen, k)) { seen[k] = true; out.push(g); } });
  return out;
}
/* the row's group as the list writes it; "Other", empty, or a group the list doesn't have mean "any ad set" */
function groupOf(g, groups) {
  var k = norm(g);
  if (!k || k === "other") return "";
  for (var i = 0; i < (groups || []).length; i++) if (norm(groups[i]) === k) return groups[i];
  return "";
}
/* "BF-FestiveEdit" -> "bf festive edit"; "Fête" -> "fete" */
function plainWords(s) {
  return String(s == null ? "" : s).replace(/([a-z])([A-Z])/g, "$1 $2").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
/* whole words, any case: "Sales" is in "NL - Prospecting - Sales" and in "NL-Sales-Broad", not in "Wholesales" */
function hasWords(text, words) { var w = plainWords(words); return !!w && (" " + plainWords(text) + " ").indexOf(" " + w + " ") >= 0; }
/* Meta keeps no market or group on an ad set, so both are read from the campaign and ad set names */
function fitsGroup(a, group) { return !!a && (hasWords(a.campaign, group) || hasWords(a.name, group)); }
/* Market: the first of the team's market codes written in capitals as a word of its own; GB counts as UK when the team uses UK.
   The campaign name goes first. */
function marketOf(text, markets) {
  var t = String(text == null ? "" : text).split(/[^A-Za-z]+/), m = markets || [];
  for (var i = 0; i < t.length; i++) {
    if (m.indexOf(t[i]) >= 0) return t[i];
    if (t[i] === "GB" && m.indexOf("UK") >= 0) return "UK";
  }
  return "";
}
function adsetMarket(a, markets) { return marketOf(a.campaign, markets) || marketOf(a.name, markets); }
/* the first group of the list whose word the ad set's names have ("Other" never) */
function adsetGroup(a, groups) { return (groups || []).filter(function (g) { return norm(g) !== "other" && fitsGroup(a, g); })[0] || ""; }

/* ---------- which ad set ---------- */
/* the Ad set map's rows for the ad's account, market and group that name an ad set */
function mapRowsFor(ad, mapRows) {
  var acc = idOf(ad.account), mk = String(ad.market || "").toUpperCase().trim(), g = norm(ad.group);
  return (mapRows || []).filter(function (m) { return idOf(m.account) === acc && String(m.market || "").toUpperCase().trim() === mk && norm(m.group) === g && idOf(m.adset); });
}
/* -> {row: the first of them, n: how many different ad sets they name}; the map decides only when n is 1 */
function mapPick(ad, mapRows) {
  var hits = mapRowsFor(ad, mapRows), ids = [];
  hits.forEach(function (m) { if (ids.indexOf(idOf(m.adset)) < 0) ids.push(idOf(m.adset)); });
  return { row: hits[0] || null, n: ids.length };
}
/* row first, else exactly one Ad set map row for the account + market + group */
function resolveAdset(ad, mapRows) {
  if (idOf(ad.adset)) return { id: idOf(ad.adset), from: "row" };
  var mp = mapPick(ad, mapRows);
  if (mp.n === 1) return { id: idOf(mp.row.adset), from: "map", productSet: idOf(mp.row.productSet) };
  return mp.n ? { id: "", from: "", dup: mp.n } : { id: "", from: "" };
}
/* The ad set map's product set fills a Collection or Catalog row that has none.
   A row that names its own ad set takes the product set of a map row with that same ad set. */
function mapProductSet(ad, adsetId, mapRows) {
  var acc = idOf(ad.account), mk = String(ad.market || "").toUpperCase(), g = norm(ad.group);
  var same = (mapRows || []).filter(function (m) { return idOf(m.adset) === adsetId && idOf(m.productSet); });
  var best = same.filter(function (m) { return idOf(m.account) === acc && String(m.market || "").toUpperCase() === mk && norm(m.group) === g; })[0] || same[0];
  return best ? idOf(best.productSet) : "";
}
function withMapDefaults(ad, mapRows) {
  var as = resolveAdset(ad, mapRows), o = {};
  Object.keys(ad).forEach(function (k) { o[k] = ad[k]; });
  var ps = as.from === "map" ? as.productSet : as.id ? mapProductSet(ad, as.id, mapRows) : "";
  if (!idOf(o.productSet) && ps) o.productSet = ps;
  return o;
}
/* Meta's ids grow over time: the longer, then the larger one is the newer */
function newerFirst(a, b) { a = String(a); b = String(b); return a.length !== b.length ? b.length - a.length : a < b ? 1 : a > b ? -1 : 0; }
/* An empty Ad set cell with no Ad set map row: the live ad set whose campaign or ad set name has the row's market code and group word.
   Only when those ad sets are all in one campaign (the newest of them is picked); live ad sets in several campaigns are left to the team.
   adsets = listsFromValues(…).adsets -> {adset: the ad set or null, why} */
function pickAdset(ad, adsets, markets) {
  var acc = idOf(ad.account), mk = String(ad.market == null ? "" : ad.market).toUpperCase().trim(), g = String(ad.group == null ? "" : ad.group).replace(/\s+/g, " ").trim();
  if (!acc || !mk || !g || norm(g) === "other") return { adset: null, why: "" };
  if ((markets || []).indexOf(mk) < 0) return { adset: null, why: mk + " isn't in Settings → Markets, so no ad set is picked for it." };
  var live = (adsets || []).filter(function (a) { return a.status === "ACTIVE" && idText(a.account) === acc && adsetMarket(a, markets) === mk && fitsGroup(a, g); }), camps = [];
  live.forEach(function (a) { if (camps.indexOf(a.campaign) < 0) camps.push(a.campaign); });
  if (!live.length) return { adset: null, why: "No live ad set in that ad account has " + mk + " and " + g + " in its campaign or ad set name." };
  if (camps.length > 1) return { adset: null, why: "Live ad sets in " + camps.length + " campaigns have " + mk + " and " + g + " in their names (" + camps.join("; ") + "): pick one." };
  var a = live.slice().sort(function (x, y) { return newerFirst(x.id, y.id); })[0];
  return { adset: a, why: "auto-picked: the live ad set in " + a.campaign };
}

/* ---------- checks (no Meta calls) ---------- */
/* lk = lookups: {adsets: {id: {account, name, campaign, catalog, productSet, status, objective}}, productSets: {id: {catalog, catalogName}},
   markets: Settings → Markets, zones: {account: time zone}, loaded, now, offsetAt(ms, zone)} */
function checkAd(ad, cards, lk, mapRows) {
  var errs = [], warns = [], f = formatOf(ad.format), acc = idOf(ad.account), as = resolveAdset(ad, mapRows), markets = (lk && lk.markets) || [];
  if (!acc) errs.push("Pick the ad account.");
  if (!as.id) errs.push(as.dup ? as.dup + " Ad set map rows for " + ad.market + " " + ad.group + " name different ad sets: keep one, or pick the ad set in this row."
    : ad.market && ad.group ? "No ad set for " + ad.market + " " + ad.group + ": pick one in this row or in the Ad set map." + pickWhy(ad, lk) : "Pick the ad set.");
  var asInfo = as.id && lk && lk.adsets ? lk.adsets[as.id] : null;
  if (as.id && lk && lk.adsets && !asInfo) warns.push("Ad set " + as.id + " isn't in the lists: refresh the lists from Meta.");
  if (asInfo && acc && asInfo.account && asInfo.account !== acc) errs.push("That ad set belongs to another ad account.");
  var mk = String(ad.market || "").toUpperCase().trim(), want = String(ad.group || "").replace(/\s+/g, " ").trim();
  if (asInfo && (asInfo.name || asInfo.campaign)) {
    var am = adsetMarket(asInfo, markets), ag = want && norm(want) !== "other" && !fitsGroup(asInfo, want) ? adsetGroup(asInfo, groupList(mapRows)) : "";
    if (am && markets.indexOf(mk) >= 0 && am !== mk) warns.push("That ad set seems to be for " + am + ", not " + mk + ".");
    if (ag && norm(ag) !== norm(want)) warns.push("That ad set seems to be for " + ag + ", not " + want + ".");
  }
  if (!String(ad.name || "").trim()) errs.push("Add the ad name.");
  if (!f) errs.push("Format must be one of: " + FORMAT_NAMES.join(", ") + ".");
  if (!idOf(ad.page)) errs.push("Pick the Facebook Page.");
  if (!idOf(ad.ig)) warns.push("No Instagram account: the ad will run with the Page's name on Instagram.");
  if (!ctaOf(ad.cta)) errs.push("Call to action must be one of: " + CTA_TYPES.join(", ") + ".");
  var l = splitLink(ad.url, ad.params);
  if (f !== "catalog" && !isHttpUrl(l.link)) errs.push("Website URL must start with https://");
  if (f === "catalog" && l.link && !isHttpUrl(l.link)) errs.push("Website URL must start with https://");
  if (!String(ad.body || "").trim()) warns.push("No primary text.");
  if (String(ad.title || "").length > 40 && f !== "catalog") warns.push("Headline is over 40 characters: Meta may cut it off.");
  if (f === "image" || f === "video" || f === "collection") { if (!driveId(ad.feed)) errs.push("Add the feed visual (a Drive link)."); }
  if (ad.story && !driveId(ad.story)) errs.push("Story visual isn't a Drive link.");
  if (f === "carousel") {
    var cs = (cards || []).slice().sort(function (a, b) { return (+a.n || 0) - (+b.n || 0); });
    if (cs.length < 2) errs.push("A carousel needs at least 2 cards in the Cards tab (Row ID " + (ad.key || "?") + ").");
    if (cs.length > 10) errs.push("A carousel can have at most 10 cards.");
    cs.forEach(function (c, i) {
      if (!driveId(c.visual)) errs.push("Card " + (i + 1) + ": add the visual (a Drive link).");
      var cu = splitLink(c.url || ad.url, "").link;
      if (!isHttpUrl(cu)) errs.push("Card " + (i + 1) + ": Website URL must start with https://");
    });
  }
  var aw = isAwareness(asInfo);
  if (aw && (f === "collection" || f === "catalog")) errs.push("Awareness ads are a Single image, a Video or a Carousel, without catalog items: change the format.");
  if (aw && f && f !== "collection" && f !== "catalog" && idOf(ad.productSet)) warns.push("Awareness ads show no catalog items: the product set is left out.");
  if (!aw && (f === "catalog" || withCatalogItems(ad))) {
    if (!idOf(ad.productSet)) errs.push("Pick the product set.");
    var ps = idOf(ad.productSet) && lk && lk.productSets ? lk.productSets[idOf(ad.productSet)] : null, asCat = adsetCatalog(asInfo, lk);
    if (ps && asCat && ps.catalog && asCat !== ps.catalog) errs.push("That product set is in another catalog than the ad set's.");
    else if (ps && !(asCat && asCat === ps.catalog)) { var cw = catalogWarning(ps, mk, lk); if (cw) warns.push(cw); }
  }
  if (!aw && f === "catalog" && asInfo && !asInfo.catalog && !asInfo.productSet) errs.push("Catalog ads need an ad set that promotes a catalog or product set.");
  if (asInfo && asInfo.dynamic && ad.story && f !== "carousel" && f !== "catalog") errs.push("That ad set uses dynamic creative, which can't take a separate Stories version: clear the story visual or pick another ad set.");
  if (asInfo && asInfo.smartPromo === "AUTOMATED_SHOPPING_ADS") warns.push("This is an older Advantage+ shopping campaign: Meta may refuse new ads in it through the API. If it does, migrate the campaign to Advantage+ sales in Ads Manager or upload this ad by hand.");
  var sch = scheduleOf(ad, asInfo, lk);
  return { errors: errs.concat(sch.errors), warnings: warns.concat(sch.warnings), format: f, adset: as, schedule: sch, awareness: aw };
}
/* why no ad set was picked for the row, once the lists are there */
function pickWhy(ad, lk) {
  if (!lk || !lk.loaded || !idOf(ad.account)) return "";
  var p = pickAdset(ad, valuesOf(lk.adsets), lk.markets);
  return p.why && !p.adset ? " " + p.why : "";
}
/* the Result cell after a check */
function checkText(c) {
  var note = !c.errors.length && c.schedule ? c.schedule.note : "";
  return c.errors.concat(c.warnings, note ? [note] : []).join(" ") || "OK";
}
/* Meta gives an ad set's product set, not always its catalog: find the catalog through the product set */
function adsetCatalog(asInfo, lk) {
  if (!asInfo) return "";
  var ps = asInfo.productSet && lk && lk.productSets ? lk.productSets[asInfo.productSet] : null;
  return asInfo.catalog || (ps && ps.catalog) || "";
}
/* a market's ads use product sets of that market's catalogs: a catalog whose name has another market's code gets a warning */
function catalogWarning(ps, market, lk) {
  var markets = (lk && lk.markets) || [];
  if (!ps || !ps.catalogName || markets.indexOf(market) < 0) return "";
  var m = marketOf(ps.catalogName, markets);
  if (!m || m === market) return "";
  return "That product set is in the catalog \"" + ps.catalogName + "\", not a " + market + " catalog.";
}

/* ---------- request bodies ---------- */
/* media: {feed: {hash}|{video, thumb}, story: same, cards: [{hash}|{video, thumb}]} */
function linkBits(ad) { var l = splitLink(ad.url, ad.params); return l; }
function cta(type, link) { var c = { type: type || "SHOP_NOW" }; if (link && type !== "NO_BUTTON") c.value = { link: link }; return c; }
function identity(ad, idField) {
  var o = { page_id: idOf(ad.page) };
  if (idOf(ad.ig)) o[idField || "instagram_user_id"] = idOf(ad.ig);
  return o;
}
/* Where the 9:16 version runs, as ads made in Ads Manager with a separate Stories visual have it: Stories, Reels, Instagram search
   and Audience Network. Every other placement, also one Meta adds later, takes the feed version through a last rule without placements. */
var STORY_SPEC = {
  publisher_platforms: ["facebook", "instagram", "audience_network"],
  facebook_positions: ["story", "facebook_reels"],
  instagram_positions: ["story", "reels", "ig_search"],
  audience_network_positions: ["classic"]
};
var STORY_SPEC_VIDEO = {
  publisher_platforms: ["facebook", "instagram", "audience_network"],
  facebook_positions: ["story", "facebook_reels", "facebook_reels_overlay"],
  instagram_positions: ["story", "reels", "ig_search"],
  audience_network_positions: ["classic", "rewarded_video"]
};
/* Meta's automatic creative changes ("Advantage+ creative"): off unless Settings says "Meta default" */
var ENHANCE_OFF = {
  image: ["image_templates", "image_touchups", "image_uncrop", "image_animation", "image_brightness_and_contrast", "image_background_gen", "add_text_overlay", "text_optimizations", "inline_comment", "enhance_cta", "creative_stickers", "reveal_details_over_time", "text_translation", "image_text_translation"],
  video: ["video_auto_crop", "video_uncrop", "video_filtering", "text_optimizations", "inline_comment", "enhance_cta", "creative_stickers", "reveal_details_over_time", "text_translation", "translate_voiceover"],
  /* a carousel's own first and last cards stay as made: no Meta end card with the profile, no reordering, no video or descriptions made from it */
  carousel: ["image_templates", "image_touchups", "text_optimizations", "inline_comment", "enhance_cta", "carousel_to_video", "description_automation", "profile_card", "media_order", "product_browsing"],
  catalog: ["text_optimizations", "inline_comment"]
};
/* The three switches a team often keeps on in Ads Manager each have their own row in Settings */
var KEPT_SWITCHES = { enhance_cta: "enhanceCta", inline_comment: "comments", text_optimizations: "textImprove" };
function isOn(v) { return /^(on|yes|true|aan|1)$/i.test(String(v == null ? "" : v).trim()); }
/* Settings -> what buildCreative needs. "Meta default" sends no switch at all, so Meta decides every one of them. */
function creativeOptions(st) {
  st = st || {};
  return { enhancements: /meta default|^on$/i.test(st["Creative enhancements"] || "") ? "on" : "off", multiAds: isOn(st["Multi-advertiser ads"]),
    enhanceCta: isOn(st["Enhance CTA"]), comments: isOn(st["Relevant comments"]), textImprove: isOn(st["Text improvements"]),
    formats: isOn(st["Carousel and Collection formats"]), pixel: idOf(st["Website events pixel"]), app: idOf(st["App events app"]) };
}
/* each market may have its own Page (Settings → Facebook Page {market}); "Default Facebook Page" is for every other row */
function marketPage(market, st) {
  var mk = marketCode(market, marketList(st));
  return (mk && st && st["Facebook Page " + mk]) || (st && st["Default Facebook Page"]) || "";
}
function featureSpec(f, isVideo, opt, productSet) {
  opt = opt || {};
  var spec = {}, kind = f === "carousel" ? "carousel" : f === "catalog" ? "catalog" : isVideo ? "video" : "image";
  if (opt.enhancements !== "on") ENHANCE_OFF[kind].forEach(function (k) { spec[k] = { enroll_status: own(KEPT_SWITCHES, k) && opt[KEPT_SWITCHES[k]] ? "OPT_IN" : "OPT_OUT" }; });
  /* Since v20 every single image or video ad must say whether catalog items show under it ("Add catalog items") */
  if (kind === "image" || kind === "video") spec.product_extensions = productSet ? { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" } } : { enroll_status: "OPT_OUT" };
  if (productSet && opt.formats && spec.product_extensions) spec.product_extensions.customizations = { pe_carousel: { enroll_status: "OPT_IN" } };
  return spec;
}
/* Ads Manager's "Format display options": the catalog items may show as a carousel or a collection, not as single media only.
   Meta's docs describe only the plain "show products" switch; these three settings are what Meta returns for ads made that way in
   Ads Manager: format_transformation_spec, the pe_carousel customization above and AUTOMATIC_FORMAT in placementFeed. Settings can turn them off. */
var ITEM_FORMATS = [{ data_source: ["catalog"], format: "carousel" }, { data_source: ["catalog"], format: "sa_collection" }];
/* A carousel's own "Format display options": Single media, Carousel, Collection, exactly as Meta returns them for a carousel made in
   Ads Manager with those options ticked. The same Settings row turns them off. */
var CAROUSEL_FORMATS = [{ data_source: ["manual_uploads"], format: "single_media" }, { data_source: ["manual_uploads"], format: "sa_collection" },
  { data_source: ["manual_uploads"], format: "photo_collage" }, { data_source: ["none"], format: "video_slideshow" }];
/* "Tracking" in Ads Manager: website events (the pixel) and app events (the team's app) */
function trackingSpecs(opt) {
  var out = [];
  if (opt && opt.pixel) out.push({ "action.type": ["offsite_conversion"], fb_pixel: [opt.pixel] });
  if (opt && opt.app) out.push({ "action.type": ["app_custom_event"], application: [opt.app] }, { "action.type": ["mobile_app_install"], application: [opt.app] });
  return out;
}
/* Catalog items under the ad: always on a Collection; on a Video when the row or the Ad set map gives a product set */
function withCatalogItems(ad, opt) { var f = formatOf(ad.format); return !(opt && opt.awareness) && (f === "collection" || (f === "video" && !!idOf(ad.productSet))); }
/* opt: creativeOptions(Settings), plus awareness: true for an Awareness ad set (no catalog items whatever the row says) and
   site: the market's home page (marketSite); media: {feed, story, cards[], cardRows[]}, each {hash} or {video, thumbHash} */
function buildCreative(ad, media, opt) {
  opt = opt || {};
  var f = formatOf(ad.format), l = linkBits(ad), type = ctaOf(ad.cta) || "SHOP_NOW", isCollection = f === "collection", items = withCatalogItems(ad, opt);
  var feed = media.feed || {}, isVideo = f === "video" || (isCollection && !!feed.video), story = media.story && (media.story.hash || media.story.video) ? media.story : null;
  var c = { name: String(ad.name || "").slice(0, 100) };
  /* URL parameters go to Meta as Ads Manager writes them, starting with "?": always exactly one */
  if (l.tags) c.url_tags = "?" + l.tags;
  var oss = identity(ad, "instagram_user_id");
  c.object_story_spec = oss;
  if (f === "image" || f === "video" || isCollection) {
    if (!story && !isVideo) {
      oss.link_data = { link: l.link, image_hash: feed.hash, message: ad.body || "", name: ad.title || "", call_to_action: cta(type, l.link) };
      if (ad.desc) oss.link_data.description = ad.desc;
    } else if (!story) {
      oss.video_data = { video_id: feed.video, image_hash: feed.thumbHash, message: ad.body || "", title: ad.title || "", call_to_action: cta(type, l.link) };
      if (ad.desc) oss.video_data.link_description = ad.desc;
    } else c.asset_feed_spec = placementFeed(ad, feed, story, isVideo, type, l.link, items && !!opt.formats);
    if (items) c.creative_sourcing_spec = { associated_product_set_id: idOf(ad.productSet) };
    if (items && opt.formats) c.format_transformation_spec = ITEM_FORMATS;
  } else if (f === "carousel") {
    /* an Awareness carousel's See more URL is the market's home page, whatever page the row names; a card without its own link goes there too */
    var seeMore = opt.awareness ? homePage(ad, opt.site) || l.link : l.link;
    var cards = media.cards.map(function (m, i) {
      var cd = media.cardRows[i] || {}, cl = splitLink(cd.url || seeMore, "").link;
      var a = { link: cl, name: cd.title || "", call_to_action: cta(type, cl) };
      if (cd.desc) a.description = cd.desc;
      if (m.video) { a.video_id = m.video; a.image_hash = m.thumbHash; } else a.image_hash = m.hash;
      return a;
    });
    oss.link_data = { link: seeMore, message: ad.body || "", child_attachments: cards, multi_share_optimized: false, multi_share_end_card: false, call_to_action: cta(type, seeMore) };
    /* No portrait_customizations: Meta refuses "fixed_num_cards" unless the ad set is Instagram Stories only (error 2238100),
       and carousels made in Ads Manager carry Meta's default, "optimal_num_cards". The order stays fixed through multi_share_optimized: false. */
    if (opt.formats) c.format_transformation_spec = CAROUSEL_FORMATS;
  } else if (f === "catalog") {
    c.product_set_id = idOf(ad.productSet);
    oss.template_data = { message: ad.body || "", name: ad.title || "{{product.name}}", call_to_action: { type: type }, multi_share_end_card: false };
    if (l.link) oss.template_data.link = l.link;
    if (ad.desc) oss.template_data.description = ad.desc;
  } else throw new Error("No builder for format " + ad.format);
  c.degrees_of_freedom_spec = { creative_features_spec: featureSpec(f, isVideo, opt, items ? idOf(ad.productSet) : "") };
  if (opt.enhancements !== "on") c.contextual_multi_ads = { enroll_status: opt.multiAds ? "OPT_IN" : "OPT_OUT" };
  return c;
}
/* One ad, two versions: the 9:16 one in Stories and Reels, the 1:1 or 4:5 one everywhere else (only the media are labelled,
   the single text assets are shared; the rule without placements is the catch-all, as Ads Manager makes it) */
function placementFeed(ad, feed, story, isVideo, type, link, anyFormat) {
  var spec = { bodies: [{ text: ad.body || "" }], titles: [{ text: ad.title || "" }], link_urls: [{ website_url: link }], call_to_action_types: [type], optimization_type: "PLACEMENT" };
  if (ad.desc) spec.descriptions = [{ text: ad.desc }];
  var lab = isVideo ? "video_label" : "image_label", r1 = { customization_spec: isVideo ? STORY_SPEC_VIDEO : STORY_SPEC, priority: 1 }, r2 = { customization_spec: {}, priority: 2 };
  r1[lab] = { name: "vertical" }; r2[lab] = { name: "feed" };
  if (isVideo) {
    spec.ad_formats = [anyFormat ? "AUTOMATIC_FORMAT" : "SINGLE_VIDEO"];
    spec.videos = [{ video_id: feed.video, thumbnail_hash: feed.thumbHash, adlabels: [{ name: "feed" }] }, { video_id: story.video, thumbnail_hash: story.thumbHash, adlabels: [{ name: "vertical" }] }];
  } else {
    spec.ad_formats = [anyFormat ? "AUTOMATIC_FORMAT" : "SINGLE_IMAGE"];
    spec.images = [{ hash: feed.hash, adlabels: [{ name: "feed" }] }, { hash: story.hash, adlabels: [{ name: "vertical" }] }];
  }
  spec.asset_customization_rules = [r1, r2];
  return spec;
}
/* Settings → Website {market} ("https://northwind.nl" or "https://www.northwind.nl/") -> the home page, ending in "/"; "" when it isn't an https address */
function marketSite(market, st) {
  var mk = String(market == null ? "" : market).toUpperCase().trim(), v = mk && st ? st["Website " + mk] : "", w = String(v == null ? "" : v).trim();
  if (!isHttpUrl(w)) return "";
  return /^https:\/\/[^\/?#\s]+$/i.test(w) ? w + "/" : w;
}
/* the market's home page: Settings → Website {market} (site), else the row's own site ("https://www.northwind.nl/women/new?x=1" -> "https://www.northwind.nl/") */
function homePage(ad, site) {
  if (site) return site;
  var m = /^https:\/\/([^/?#:\s]+)/i.exec(String(ad.url || "").trim());
  return m ? "https://" + m[1].toLowerCase() + "/" : "";
}
/* "Required to create an ad in a campaign that shares data with a pixel": the site's domain, from the row's link without "www.",
   else from Settings → Website {market} (site) */
function conversionDomain(ad, site) {
  var re = /^https?:\/\/(?:www\.)?([^/?#:]+)/i, m = re.exec(String(ad.url || "").trim()) || re.exec(String(site || "").trim());
  return m ? m[1].toLowerCase() : "";
}
function buildAd(ad, adsetId, creativeId, sched, opt) {
  var o = { name: String(ad.name || "").slice(0, 400), adset_id: adsetId, creative: { creative_id: creativeId }, status: "PAUSED" }, d = conversionDomain(ad, opt && opt.site), ts = trackingSpecs(opt);
  if (d) o.conversion_domain = d;
  if (ts.length) o.tracking_specs = ts;
  if (sched && sched.start) o.ad_schedule_start_time = sched.start;
  if (sched && sched.end) o.ad_schedule_end_time = sched.end;
  return o;
}
/* Graph API form bodies: every non-string value is sent as JSON */
function formBody(o) {
  var out = {};
  Object.keys(o).forEach(function (k) { var v = o[k]; if (v == null) return; out[k] = typeof v === "string" ? v : JSON.stringify(v); });
  return out;
}

/* ---------- Meta's errors, readable ---------- */
function graphErrorText(j, httpCode) {
  var e = j && j.error;
  if (!e) return "Meta answered " + (httpCode || "with an error") + " without details.";
  var head = e.error_user_title ? e.error_user_title + ": " : "", msg = e.error_user_msg || e.message || "Unknown error";
  var hint = "";
  if (e.code === 190) hint = " The Meta access has expired or was revoked: set it again (Ad launcher → Set Meta access).";
  else if (e.code === 200 || e.code === 10 || e.code === 294) hint = " The access is missing a permission or asset (ad account, Page, catalog): check the system user's assets.";
  else if (e.code === 17 || e.code === 4 || e.code === 613 || e.code === 80004) hint = " Meta's rate limit: wait a few minutes and run it again.";
  var blame = blamedFields(e);
  if (/format_transformation_spec|pe_carousel|customizations|automatic_format|ad_formats/i.test(msg + " " + blame) && !hint) hint = " If this is about the Carousel and Collection formats, set Settings → Carousel and Collection formats to Off, run it again and switch the two formats on in Ads Manager.";
  if (/creative_features_spec|degrees_of_freedom/i.test(msg + " " + blame) && !hint) hint = " If this is about an Advantage+ enhancement, set Settings → Creative enhancements to \"Meta default\" and run it again.";
  if (/tracking_specs?/i.test(msg + " " + blame) && !hint) hint = " If this is about tracking, empty Settings → App events app, run it again and tick App events in Ads Manager.";
  return head + msg + (blame ? " [" + blame + "]" : "") + " (code " + e.code + (e.error_subcode ? "/" + e.error_subcode : "") + (e.fbtrace_id ? ", trace " + e.fbtrace_id : "") + ")" + hint;
}
/* the field Meta says is wrong, when it says so: error_data.blame_field_specs = [["asset_feed_spec", "ad_formats"]] -> "asset_feed_spec › ad_formats" */
function blamedFields(e) {
  var d = e && e.error_data, out = [];
  if (typeof d === "string") { try { d = JSON.parse(d); } catch (x) { d = null; } }
  ((d && d.blame_field_specs) || []).forEach(function (b) { var t = [].concat(b).join(" › "); if (t && out.indexOf(t) < 0) out.push(t); });
  return out.join(", ");
}
function rateLimited(j) { var e = j && j.error; return !!(e && (e.code === 17 || e.code === 4 || e.code === 613 || (e.code >= 80000 && e.code <= 80014))); }
function retryable(j) { var e = j && j.error; return !!(e && (e.is_transient || e.code === 1 || e.code === 2 || e.code === 17 || e.code === 4 || e.code === 613 || e.code === 80004)); }

/* ---------- lists ---------- */
function labelOf(id, name) { return id + " - " + String(name || "").replace(/\s+/g, " ").trim(); }
function adsetInfo(a, accountId) {
  var po = a.promoted_object || {};
  return { id: String(a.id), account: String(accountId), name: a.name || "", campaign: (a.campaign && a.campaign.name) || "", status: a.effective_status || a.status || "",
    productSet: po.product_set_id ? String(po.product_set_id) : "", catalog: po.product_catalog_id ? String(po.product_catalog_id) : "",
    smartPromo: (a.campaign && a.campaign.smart_promotion_type) || "", dynamic: !!a.is_dynamic_creative, objective: (a.campaign && a.campaign.objective) || "" };
}

/* ---------- linked dropdowns ---------- */
/* live ad sets first, then the list's own order */
var STATUS_RANK = { ACTIVE: 0, IN_PROCESS: 1, WITH_ISSUES: 1, PAUSED: 2, CAMPAIGN_PAUSED: 3 };
function tagAdsets(adsets, markets) {
  return (adsets || []).map(function (a, i) { return { a: a, i: i, market: adsetMarket(a, markets), rank: own(STATUS_RANK, a.status) ? STATUS_RANK[a.status] : 4 }; })
    .sort(function (x, y) { return x.rank - y.rank || x.i - y.i; });
}
/* The account always narrows. The market and the group narrow too, unless that would leave nothing (a test account often has no market in its names). */
function adsetChoices(tagged, account, market, group) {
  var list = account ? tagged.filter(function (t) { return t.a.account === account; }) : tagged, m, g;
  if (market) { m = list.filter(function (t) { return t.market === market; }); if (m.length) list = m; }
  if (group) { g = list.filter(function (t) { return fitsGroup(t.a, group); }); if (g.length) list = g; }
  return list.map(function (t) { return t.a.label; });
}
/* a market's product sets: those of its own catalogs (the catalog's name has the market code), else everything */
function productSetChoices(sets, market, markets) {
  var all = (sets || []).slice().sort(function (a, b) {
    var x = String(a.name).toLowerCase(), y = String(b.name).toLowerCase();
    return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  if (market) {
    var mine = all.filter(function (s) { return marketOf(s.catalogName, markets) === market; });
    all = mine.length ? mine : all;
  }
  return all.map(function (s) { return s.label; });
}
/* the Lists tab -> objects. Blocks are found by their title, their extra columns by name, so an older Lists tab still reads. */
function idText(x) { return typeof x === "number" ? x.toFixed(0) : String(x == null ? "" : x).trim(); }
function listsFromValues(v) {
  var h = (v && v[0] ? v[0] : []).map(function (x) { return String(x == null ? "" : x).trim(); }), rows = (v || []).slice(1);
  function block(title) {
    var at = h.indexOf(title), sub = {};
    if (at < 0) return [];
    for (var j = at + 1; j < h.length && h[j]; j++) sub[h[j]] = j;
    return rows.filter(function (r) { return idOf(r[at]); }).map(function (r) {
      var label = String(r[at]);
      return { label: label, id: idOf(label), name: label.replace(/^\s*\d+ - /, ""), get: function (k) { var x = own(sub, k) ? r[sub[k]] : ""; return x == null ? "" : x; } };
    });
  }
  return {
    accounts: block("Ad accounts").map(function (b) { return { id: b.id, label: b.label, zone: String(b.get("Time zone")).trim() }; }),
    adsets: block("Ad sets").map(function (b) {
      return { id: b.id, label: b.label, name: b.name, account: idText(b.get("Account")), campaign: String(b.get("Campaign")), status: String(b.get("Status")),
        catalog: idText(b.get("Catalog")), productSet: idText(b.get("Product set")), smartPromo: String(b.get("Campaign type")), dynamic: b.get("Dynamic creative") === "yes", objective: String(b.get("Objective")) };
    }),
    pages: block("Facebook Pages").map(function (b) { return { id: b.id, label: b.label }; }),
    igs: block("Instagram accounts").map(function (b) { return { id: b.id, label: b.label }; }),
    sets: block("Product sets").map(function (b) { return { id: b.id, label: b.label, name: b.name, catalog: idText(b.get("Catalog")), catalogName: String(b.get("Catalog name")), n: b.get("Products") }; })
  };
}
/* the groups that get their own ad set lists: "" (any), then every group but Other */
function choiceGroups(groups) { return [""].concat((groups || []).filter(function (g) { return norm(g) && norm(g) !== "other"; })); }
/* every list a row can point at: [{key, options}]. Keys: "Ad set|account|market|group" and "Product set|market"; an empty part means any. */
function choiceColumns(lists, markets, groups) {
  var tagged = tagAdsets(lists.adsets, markets), accs = [""].concat(lists.accounts.map(function (a) { return a.id; })), mks = [""].concat(markets || []), gs = choiceGroups(groups), cols = [];
  accs.forEach(function (acc) {
    mks.forEach(function (mk) {
      gs.forEach(function (g) { cols.push({ key: ["Ad set", acc, mk, g].join("|"), options: adsetChoices(tagged, acc, mk, g) }); });
    });
  });
  mks.forEach(function (mk) { cols.push({ key: "Product set|" + mk, options: productSetChoices(lists.sets, mk, markets) }); });
  return cols;
}
/* which lists a row points at; accounts = {id: true} for the accounts that have lists, markets and groups as the Choices tab has them */
function choiceKeys(row, accounts, markets, groups) {
  var acc = idOf(row.account), mk = marketCode(row.market, markets);
  if (!accounts || !own(accounts, acc)) acc = "";
  return { adset: ["Ad set", acc, mk, groupOf(row.group, groups)].join("|"), productSet: "Product set|" + mk };
}

/* ---------- schedule ---------- */
/* Start date and End date: fill either, both or neither.
   "2026-11-20", "2026-11-20 09:00" or "2026-11-20T09:00" is clock time in the ad account's time zone.
   A start without a time is 00:00; an end without a time is 23:59 that day. */
var MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function two(n) { return (n < 10 ? "0" : "") + n; }
function parseWhen(v) {
  var s = String(v == null ? "" : v).trim();
  if (!s) return null;
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/.exec(s);
  if (!m) return { bad: true };
  var o = { y: +m[1], mo: +m[2], d: +m[3], h: m[4] == null ? 0 : +m[4], mi: m[5] == null ? 0 : +m[5], time: m[4] != null }, t = new Date(Date.UTC(o.y, o.mo - 1, o.d, o.h, o.mi));
  if (t.getUTCFullYear() !== o.y || t.getUTCMonth() !== o.mo - 1 || t.getUTCDate() !== o.d || t.getUTCHours() !== o.h || t.getUTCMinutes() !== o.mi) return { bad: true };
  return o;
}
function whenText(w) { return w.d + " " + MONTH_NAMES[w.mo - 1] + " " + w.y + " " + two(w.h) + ":" + two(w.mi); }
/* clock time in a zone -> the moment, and Meta's text for it; offsetAt(ms, zone) = the zone's minutes ahead of UTC at that moment */
function zonedMoment(w, zone, offsetAt) {
  var wall = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi), off = offsetAt(wall, zone);
  off = offsetAt(wall - off * 60000, zone);
  var a = Math.abs(off);
  return { ms: wall - off * 60000, iso: w.y + "-" + two(w.mo) + "-" + two(w.d) + "T" + two(w.h) + ":" + two(w.mi) + ":00" + (off < 0 ? "-" : "+") + two(Math.floor(a / 60)) + two(a % 60) };
}
/* Meta documents ad_schedule_start_time and ad_schedule_end_time for sales and app campaigns only; an ad set whose objective
   the lists don't know takes them */
function takesSchedule(asInfo) {
  if (!asInfo || !asInfo.objective) return true;
  return /SALES|CONVERSIONS|APP/i.test(asInfo.objective);
}
/* An Awareness ad set: its campaign's objective says so (Refresh lists reads it). Awareness ads are a Single image, a Video or a
   Carousel, never with catalog items, and their dates go into Meta rules. */
var AWARENESS_OBJECTIVES = ["OUTCOME_AWARENESS", "BRAND_AWARENESS", "REACH", "AWARENESS"];
function isAwareness(asInfo) {
  return !!(asInfo && asInfo.objective) && AWARENESS_OBJECTIVES.indexOf(String(asInfo.objective).toUpperCase().trim()) >= 0;
}
/* A campaign that takes no dates on its ads (Awareness, Traffic, …): two Meta rules switch the ad on at the start and off at the end, as a
   team would do by hand. A rule acts only in the first 3 hours after its moment, so someone who pauses the ad later, or runs it on after
   the end, isn't overruled. */
var RULE_WINDOW_MS = 3 * 60 * 60 * 1000;
function datesByRules(asInfo) { return isAwareness(asInfo) || !takesSchedule(asInfo); }
function scheduleOf(ad, asInfo, lk) {
  var out = { errors: [], warnings: [], start: "", end: "", note: "", rules: [] }, s = parseWhen(ad.start), e = parseWhen(ad.end), acc = idOf(ad.account);
  if (!s && !e) return out;
  if (s && s.bad) out.errors.push("Start date isn't a date: use 2026-11-20 or 2026-11-20 09:00.");
  if (e && e.bad) out.errors.push("End date isn't a date: use 2026-11-20 or 2026-11-20 09:00.");
  if (out.errors.length || !acc) return out;
  var zone = lk && lk.zones && lk.offsetAt ? lk.zones[acc] : "";
  if (!zone) { out.errors.push("Refresh the lists from Meta, so the dates use the ad account's time zone."); return out; }
  if (e && !e.time) { e.h = 23; e.mi = 59; }
  var sm = s ? zonedMoment(s, zone, lk.offsetAt) : null, em = e ? zonedMoment(e, zone, lk.offsetAt) : null, now = lk.now || Date.now();
  var byRules = datesByRules(asInfo), rulesOn = lk.ruleDates !== false;
  if (sm && em && em.ms <= sm.ms) out.errors.push("End date must be after the start date.");
  else if (em && em.ms <= now) out.errors.push("End date is in the past.");
  if (out.errors.length) return out;
  if (sm && sm.ms <= now) { out.warnings.push(byRules ? "Start date is in the past: switch the ad on in Ads Manager." : "Start date is in the past: the ad starts when you publish it."); sm = null; }
  if (!sm && !em) return out;
  var zoneName = String(zone).split("/").pop().replace(/_/g, " "), where = ", " + zoneName + " time.";
  if (byRules && !rulesOn) {
    out.note = "This campaign takes no dates on its ads and Settings → Awareness dates is Off: switch it " + (sm ? "on " + whenText(s) : "") + (sm && em ? " and " : "") + (em ? "off " + whenText(e) : "") + " (" + zoneName + " time) in Ads Manager.";
    return out;
  }
  if (byRules) {
    if (sm) out.rules.push({ kind: "on", from: sm.ms, to: em ? Math.min(sm.ms + RULE_WINDOW_MS, em.ms) : sm.ms + RULE_WINDOW_MS, when: whenText(s) });
    if (em) out.rules.push({ kind: "off", from: em.ms, to: em.ms + RULE_WINDOW_MS, when: whenText(e) });
    var half = sm && em ? " (each within about half an hour)." : " (within about half an hour).";
    out.note = sm && em ? "Meta rules switch it on " + whenText(s) + " and off " + whenText(e) + ", " + zoneName + " time" + half
      : sm ? "A Meta rule switches it on " + whenText(s) + ", " + zoneName + " time" + half : "A Meta rule switches it off " + whenText(e) + ", " + zoneName + " time" + half;
    return out;
  }
  out.start = sm ? sm.iso : "";
  out.end = em ? em.iso : "";
  out.note = sm && em ? "Runs " + whenText(s) + " to " + whenText(e) + where : sm ? "Starts " + whenText(s) + where : "Ends " + whenText(e) + where;
  return out;
}
/* the end of the row's Result after Create */
function pausedText(sch) {
  return sch && (sch.rules || []).some(function (r) { return r.kind === "on"; }) ? "Paused until its rule switches it on: check it in Ads Manager before then." : "Paused: check it in Ads Manager, then publish.";
}

/* ---------- Meta rules for an ad's dates ---------- */
/* POST act_{id}/adrules_library. Only the sheet's own ads (their IDs), only within the window (current_time, epoch seconds), checked every
   half hour. The Help Center's "turn ads on and off for a holiday promotion" recipe, with a short window instead of the whole run.
   Worded as Ads Manager words such a rule: "ad.id" and a time_preset of MAXIMUM. */
function buildRule(ad, adId, r) {
  var sec = function (ms) { return Math.floor(ms / 1000); }, ids = [].concat(adId).map(String);
  return {
    name: ("Ad launcher · " + r.kind + " " + (r.when || "") + " · " + (ids.length > 1 ? ids.length + " ads" : String((ad && ad.name) || ids[0]))).replace(/\s+/g, " ").slice(0, 100),
    evaluation_spec: { evaluation_type: "SCHEDULE", filters: [
      { field: "ad.id", value: ids, operator: "IN" },
      { field: "entity_type", value: "AD", operator: "EQUAL" },
      { field: "current_time", value: [sec(r.from), sec(r.to)], operator: "IN_RANGE" },
      { field: "time_preset", value: "MAXIMUM", operator: "EQUAL" }] },
    execution_spec: { execution_type: r.kind === "on" ? "UNPAUSE" : "PAUSE" },
    schedule_spec: { schedule_type: "SEMI_HOURLY" },
    status: "ENABLED"
  };
}
/* the hidden Rules tab: every rule the sheet made, so it can make a missing one and delete its own when they are done */
var RULE_COLS = [["rule", "Rule ID"], ["account", "Ad account"], ["adId", "Ad ID"], ["key", "Row ID"], ["name", "Ad name"], ["kind", "Kind"], ["when", "When"],
  ["from", "From (epoch)"], ["to", "To (epoch)"], ["made", "Made"], ["deleted", "Deleted"]];
/* the Meta ad ID cell: the ID, or the =HYPERLINK(link, "ID") the sheet writes there */
function adIdCell(v) { var s = String(v == null ? "" : v).trim(), m = /^=HYPERLINK\(.*,\s*"([^"]*)"\s*\)$/i.exec(s); return (m ? m[1] : s).trim(); }
/* the planned rules of an ad that the Rules tab doesn't have yet */
function missingRules(planned, recorded, adId) {
  var id = adIdCell(adId);
  return (planned || []).filter(function (r) { return !(recorded || []).some(function (x) { return adIdCell(x.adId) === id && norm(x.kind) === r.kind && !blankCell(x.rule); }); });
}
/* An ad account holds 250 rules at most, switched-off ones included: the sheet deletes its own a day after their window */
var RULE_KEEP_MS = 24 * 60 * 60 * 1000;
function rulesToTidy(rows, now) {
  return (rows || []).filter(function (x) { var to = +idText(x.to); return !blankCell(x.rule) && blankCell(x.deleted) && to > 0 && now > to * 1000 + RULE_KEEP_MS; });
}
/* One rule per moment: every ad that switches on, or off, at the same moment in the same ad account shares one Meta rule
   (its ad.id filter lists them all), so the account doesn't fill up with rules. The Rules tab keeps one line per ad, several lines share a Rule ID. */
function ruleKey(acc, r) { return [idOf(acc), r.kind, Math.floor(r.from / 1000), Math.floor(r.to / 1000)].join("|"); }
function recordedKey(x) { return [idOf(idText(x.account)), norm(x.kind), +idText(x.from), +idText(x.to)].join("|"); }
/* the sheet's own live rule for that moment -> {rule, adIds} (the ads on it so far), or null */
function sharedRule(recorded, acc, r) {
  var key = ruleKey(acc, r), rows = (recorded || []).filter(function (x) { return !blankCell(x.rule) && blankCell(x.deleted) && recordedKey(x) === key; });
  if (!rows.length) return null;
  var id = idText(rows[0].rule), ids = [];
  rows.forEach(function (x) { var a = adIdCell(x.adId); if (idText(x.rule) === id && a && ids.indexOf(a) < 0) ids.push(a); });
  return { rule: id, adIds: ids };
}
/* rules the sheet made separately for the same moment (one per ad, e.g. by an older version), still to come -> one to keep with every ad, the rest to delete */
function ruleMerges(recorded, now) {
  var by = {}, order = [], out = [];
  (recorded || []).forEach(function (x) {
    if (blankCell(x.rule) || !blankCell(x.deleted) || !(+idText(x.from) * 1000 > now)) return;
    var k = recordedKey(x);
    if (!own(by, k)) { by[k] = []; order.push(k); }
    by[k].push(x);
  });
  order.forEach(function (k) {
    var rows = by[k], rules = [], ads = [];
    rows.forEach(function (x) { var id = idText(x.rule), a = adIdCell(x.adId); if (rules.indexOf(id) < 0) rules.push(id); if (a && ads.indexOf(a) < 0) ads.push(a); });
    if (rules.length < 2) return;
    out.push({ keep: rules[0], drop: rules.slice(1), adIds: ads, rows: rows, account: idOf(idText(rows[0].account)),
      rule: { kind: norm(rows[0].kind), when: String(rows[0].when || ""), from: +idText(rows[0].from) * 1000, to: +idText(rows[0].to) * 1000 } });
  });
  return out;
}
/* Meta's answer for a rule that is already gone */
function ruleGone(meta) { return !!meta && meta.code === 100 && (meta.error_subcode === 33 || /does not exist|cannot be loaded/i.test(meta.message || "")); }
function ruleFailText(adId, kind, msg) {
  return "Ad " + adId + " made (paused), but the " + (kind || "") + " rule failed: " + msg + " Tick the row and Create again to make only the missing rule.";
}

/* ---------- filling empty cells ---------- */
/* So a row is complete without picking:
   - Ad set: exactly one Ad set map row for the account, market and group; else the live ad set whose campaign or ad set name has the
     market code and the group word, when those are all in one campaign (the newest of them; see pickAdset).
   - Facebook Page: the market's own Page in Settings, else the default one. Instagram account: the one in Settings.
   - Product set (Collection, Catalog and Video rows, never in an Awareness ad set): a set whose name is in the ad name (a brand, a
     category), else the Ad set map's, else Settings → All products {market}.
   Only empty cells are filled, so whatever someone picks stays. */
var FILL_KEYS = ["adset", "page", "ig", "productSet"];
function blankCell(v) { return String(v == null ? "" : v).trim() === ""; }
function wantsProductSet(ad) { var f = formatOf(ad.format); return f === "collection" || f === "catalog" || f === "video"; }
/* a row that holds an ad with its market, isn't made yet and has a cell to fill */
function needsFill(ad) {
  if ((blankCell(ad.key) && blankCell(ad.name)) || blankCell(ad.market) || idOf(ad.adId)) return false;
  return blankCell(ad.adset) || blankCell(ad.page) || blankCell(ad.ig) || (wantsProductSet(ad) && blankCell(ad.productSet));
}
/* what a product set holds, without market codes and generic words: "NL - Karl Lagerfeld" -> "karl lagerfeld"; "All products" -> "" */
var SET_NOISE = ["all", "product", "products", "prospecting", "retargeting", "items"];
function setKey(name, markets) {
  var noise = SET_NOISE.concat((markets || []).map(function (m) { return m.toLowerCase(); }));
  return plainWords(name).split(" ").filter(function (w) { return w && noise.indexOf(w) < 0; }).join(" ");
}
/* sets = listsFromValues(…).sets; the market's own catalogs, else (no catalog of its own) every set not named for another market */
function marketSets(sets, market, markets) {
  var mine = (sets || []).filter(function (s) { return marketOf(s.catalogName, markets) === market; });
  if (mine.length) return mine;
  return (sets || []).filter(function (s) { var m = marketOf(s.catalogName, markets) || marketOf(s.name, markets); return !m || m === market; });
}
function setCount(s) { var n = +String(s.n == null ? "" : s.n).replace(/[^\d.]/g, ""); return n > 0 ? n : 0; }
/* a set whose name is a word or phrase of the ad name ("NL - Brand - KarlLagerfeld - Collection" -> "NL - Karl Lagerfeld"):
   the longest such name wins, then the set with the most products */
function namedSet(ad, usable, markets) {
  var words = " " + plainWords(ad.name) + " ";
  var hits = (usable || []).filter(function (s) { var k = setKey(s.name, markets); return k.replace(/ /g, "").length >= 3 && words.indexOf(" " + k + " ") >= 0; });
  return hits.sort(function (a, b) { return setKey(b.name, markets).length - setKey(a.name, markets).length || setCount(b) - setCount(a); })[0] || null;
}
/* -> {value, why} or null. mapSet: the Ad set map's product set for this row's ad set */
function autoProductSet(ad, sets, st, mapSet) {
  var markets = marketList(st), mk = marketCode(ad.market, markets);
  if (!wantsProductSet(ad) || !mk) return null;
  var usable = marketSets(sets, mk, markets).filter(function (s) { return setCount(s) > 0; });
  var w = namedSet(ad, usable, markets);
  if (w) return { value: w.label, why: "its name is in the ad name" };
  if (idOf(mapSet)) return { value: setLabel(mapSet, sets), why: "the Ad set map" };
  var mine = st ? idOf(st["All products " + mk]) : "", listed = (sets || []).filter(function (s) { return s.id === mine && setCount(s) > 0; })[0];
  return listed ? { value: listed.label, why: "all products (Settings)" } : null;
}
function setLabel(id, sets) { var s = (sets || []).filter(function (x) { return x.id === idOf(id); })[0]; return s ? s.label : String(id).trim(); }
/* ctx: {adsets, sets} from the Lists tab, settings: the Settings tab, map: the Ad set map's rows -> {adset, page, ig, productSet: {value, why}} for the empty cells it can fill */
function autoFill(ad, ctx) {
  ctx = ctx || {};
  var st = ctx.settings || {}, markets = marketList(st), out = {}, known = {};
  if (!needsFill(ad)) return out;
  /* a map row whose ad set the lists put in another ad account is a mistake: neither its ad set nor its product set is used */
  (ctx.adsets || []).forEach(function (a) { known[a.id] = idText(a.account); });
  var map = (ctx.map || []).filter(function (m) { var id = idOf(m.adset); return !id || !own(known, id) || known[id] === idOf(m.account); });
  if (blankCell(ad.adset)) {
    var mp = mapPick(ad, map), p = mp.n ? null : pickAdset(ad, ctx.adsets, markets);
    if (mp.n === 1) out.adset = { value: String(mp.row.adset).trim(), why: "the Ad set map" };
    else if (p && p.adset) out.adset = { value: p.adset.label, why: p.why };
  }
  if (blankCell(ad.page)) { var pg = marketPage(ad.market, st); if (pg) out.page = { value: pg, why: "Settings" }; }
  if (blankCell(ad.ig) && !blankCell(st["Default Instagram account"])) out.ig = { value: String(st["Default Instagram account"]).trim(), why: "Settings" };
  if (blankCell(ad.productSet)) {
    var withSet = {};
    Object.keys(ad).forEach(function (k) { withSet[k] = ad[k]; });
    withSet.adset = out.adset ? out.adset.value : ad.adset;
    /* an Awareness ad shows no catalog items, so its row gets no product set */
    var asId = resolveAdset(withSet, map).id, asInfo = (ctx.adsets || []).filter(function (a) { return a.id === asId; })[0] || null;
    var ps = isAwareness(asInfo) ? null : autoProductSet(ad, ctx.sets, st, withMapDefaults(withSet, map).productSet);
    if (ps) out.productSet = ps;
  }
  return out;
}
/* A tool that writes the ad account as its bare number gets a cell the dropdown doesn't know (the dropdown says "123 - Name"), so Sheets
   marks it as invalid. Same account, the list's wording: -> the label to write, or "" when the cell is fine, empty or an account the lists don't have */
function accountLabel(cell, accounts) {
  var s = String(cell == null ? "" : cell).trim();
  if (!/^(?:act_)?\d{5,}$/.test(s)) return "";
  var hit = (accounts || []).filter(function (a) { return a.id === idOf(s); })[0];
  return hit ? hit.label : "";
}
/* the Log line for a filled row */
function fillText(f) {
  var names = { adset: "Ad set", page: "Facebook Page", ig: "Instagram account", productSet: "Product set" };
  return FILL_KEYS.filter(function (k) { return f[k]; }).map(function (k) { return names[k] + ": " + f[k].value + " (" + f[k].why + ")"; }).join("; ");
}

/* ---------- requests from other tools ---------- */
/* A dashboard, a script or an agent can't press this sheet's menu. It adds a line to the Requests tab ("Check" or "Create", with the
   Row IDs it wants done), and a timer in the sheet (runRequests in Code.gs) does the work the way the menu does, for those rows only.
   A request nobody picked up within half an hour is dropped, so no ad is made long after someone asked.
   A Create for more ads than one run can make (Google stops a run after 6 minutes) carries on by itself: the line goes back
   to Waiting with the rows still to do in "Rows left", and "Asked" moves to the moment of the last progress, so a batch that keeps making
   ads never expires, and one that stops making progress (a video Meta never finishes, Meta's limit) ends after half an hour. */
var REQUEST_COLS = [["id", "Request ID"], ["at", "Asked"], ["by", "Asked by"], ["action", "Action"], ["rows", "Row IDs"], ["status", "Status"], ["result", "Result"], ["done", "Finished"], ["left", "Rows left"]];
var REQUEST_STATUS = { waiting: "Waiting", running: "Running", done: "Done", error: "Error", expired: "Expired" };
var REQUEST_MAX_AGE_MS = 30 * 60 * 1000;
function requestAction(v) { var s = norm(v); return s === "check" || s === "create" ? s : ""; }
function requestKeys(v) {
  var out = [];
  String(v == null ? "" : v).split(/[\s,;]+/).forEach(function (k) { if (k && out.indexOf(k) < 0) out.push(k); });
  return out;
}
/* the tool writes the moment as text ("2026-11-19T10:05:00.000Z"); a date cell counts too -> milliseconds, or NaN */
function requestTime(v) {
  if (Object.prototype.toString.call(v) === "[object Date]") return v.getTime();
  var s = String(v == null ? "" : v).trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) ? Date.parse(s) : NaN;
}
/* one line of the Requests tab -> {todo: "skip"} (not waiting), {todo: "run", action, keys, all, more}, or {todo: "expired" | "bad", why}.
   keys: the rows to do now ("Rows left" when it is carrying on); all: every row the request named; more: it is carrying on */
function requestPlan(r, now) {
  if (norm(r && r.status) !== "waiting") return { todo: "skip" };
  var action = requestAction(r.action), all = requestKeys(r.rows), left = requestKeys(r.left), t = requestTime(r.at), more = left.length > 0 && action === "create";
  if (!action) return { todo: "bad", why: "Unknown action: Check or Create." };
  if (!all.length) return { todo: "bad", why: "No Row IDs in the request." };
  if (isNaN(t)) return { todo: "bad", why: "The request has no time, so its age is unknown: ask again." };
  if (now - t > REQUEST_MAX_AGE_MS) return { todo: "expired", why: more ? "Stopped: no new ad for 30 minutes (a video Meta is still processing, or Meta's limit). The rows say why: ask again." : "Not picked up within 30 minutes: ask again." };
  return { todo: "run", action: action, keys: more ? left : all, all: all, more: more };
}
/* a request's rows as the Ads tab has them now (rows = readAll_().rows) -> {n, made, failed}: made has a Meta ad ID, failed is in Error */
function requestTally(rows, keys) {
  var t = { n: 0, made: 0, failed: 0 };
  /* the cell holds =HYPERLINK(link, id) once the ad exists: any value counts */
  rowsAsked(rows || [], keys || []).forEach(function (o) { t.n++; if (!blankCell(o.adId)) t.made++; else if (norm(o.status) === "error") t.failed++; });
  return t;
}
/* the request's Result while it carries on */
function progressText(t) {
  return "Still creating: " + t.made + " of " + t.n + " created (paused)" + (t.failed ? ", " + t.failed + " with errors" : "") + " so far. The rest follows in the next minutes.";
}
/* the rows a request names, or every row when it is the menu asking (keys = null) */
function rowsAsked(rows, keys) { return keys ? rows.filter(function (o) { return keys.indexOf(String(o.key == null ? "" : o.key).trim()) >= 0; }) : rows; }
function checkSummary(r, asked) {
  if (!r.n) return asked ? "No ticked row without a Meta ad ID among the rows asked for." : "No ticked rows without a Meta ad ID.";
  return r.n - r.bad + " of " + r.n + (asked ? " rows are ready." : " ticked rows are ready.");
}
function createSummary(r, asked) {
  if (!r.n) return asked ? "No ticked row without a Meta ad ID among the rows asked for." : "No ticked rows without a Meta ad ID.";
  return r.made + " created (paused)" + (r.failed ? ", " + r.failed + " with errors" : "") + (r.left ? ", " + r.left + " still to do: run it again" : "") + ".";
}

/* ---------- example ads (read only) ---------- */
/* "Read example ads from Meta" copies how the team's existing ads are set up in Ads Manager into a tab, so a new team can see (and have
   Claude compare) the settings its own ads use. Nothing in this part writes to Meta. */
var EXAMPLE_COLS = [["ad", "Ad ID or link"], ["at", "Read"], ["name", "Ad name"], ["status", "Status"], ["campaign", "Campaign"], ["adset", "Ad set"], ["kind", "Kind (a guess)"],
  ["adJson", "Ad"], ["creative", "Creative"], ["story", "object_story_spec"], ["feed", "asset_feed_spec"], ["dof", "degrees_of_freedom_spec"], ["canvas", "Instant Experience"], ["note", "Note"],
  ["rules", "Rules"]];
/* the Meta rules that switch an example ad on or off (GET {ad}/adrules_governed): how the team schedules ads that take no dates */
var RULE_READ_FIELDS = "id,name,status,evaluation_spec,execution_spec,schedule_spec";
/* the short lists are fields Meta has had for years; the long ones add what may not exist in every API version */
var AD_FIELDS = ["id", "name", "status", "effective_status", "created_time", "updated_time", "adset_id", "campaign_id", "conversion_domain", "tracking_specs"];
var AD_FIELDS_MORE = ["ad_schedule_start_time", "ad_schedule_end_time", "conversion_specs", "source_ad_id"];
var CREATIVE_FIELDS = ["id", "name", "status", "object_type", "title", "body", "call_to_action_type", "link_url", "object_url", "url_tags", "object_story_id", "effective_object_story_id",
  "effective_instagram_media_id", "source_instagram_media_id", "instagram_permalink_url", "instagram_user_id", "actor_id", "object_story_spec", "asset_feed_spec", "degrees_of_freedom_spec",
  "contextual_multi_ads", "product_set_id", "creative_sourcing_spec", "template_url_spec"];
var CREATIVE_FIELDS_MORE = ["call_to_action", "branded_content", "branded_content_sponsor_page_id", "facebook_branded_content", "instagram_branded_content", "source_facebook_post_id", "destination_set_id", "dynamic_ad_voice",
  "applink_treatment", "link_destination_display_url", "image_hash", "video_id", "image_crops", "interactive_components_spec", "omnichannel_link_spec", "platform_customizations", "portrait_customizations",
  "recommender_settings", "use_page_actor_override", "media_sourcing_spec", "format_transformation_spec", "product_data", "template_url"];
var CANVAS_FIELDS = ["id", "name", "is_published", "is_hidden", "source_template", "canvas_link", "collection_hero_image", "collection_hero_video", "collection_thumbnails", "use_retailer_item_ids", "body_elements"];
/* lists are keyed by Meta's name for the kind of object, in lower case: that is what its "nonexisting field" error names */
function adFieldLists(more) { return { adgroup: AD_FIELDS.concat(more ? AD_FIELDS_MORE : []), adcreative: CREATIVE_FIELDS.concat(more ? CREATIVE_FIELDS_MORE : []) }; }
function adFieldsText(lists) {
  return lists.adgroup.concat(["adset{name,is_dynamic_creative,optimization_goal,destination_type,promoted_object}", "campaign{name,objective,smart_promotion_type}", "creative{" + lists.adcreative.join(",") + "}"]).join(",");
}
function canvasFieldLists() { return { canvas: CANVAS_FIELDS.slice() }; }
function canvasFieldsText(lists) { return lists.canvas.join(","); }
/* "(#100) Tried accessing nonexisting field (x) on node type (AdCreative)" -> {field: "x", node: "adcreative"};
   "(#12) x field is deprecated for versions v22.0 and higher" -> {field: "x", node: ""} */
function unknownField(message) {
  var s = String(message || ""), m = /nonexisting field \(([^)]+)\)(?: on node type \(([^)]+)\))?/i.exec(s);
  if (m) return { field: m[1], node: String(m[2] || "").toLowerCase() };
  m = /(?:^|\s)(\w+) field is deprecated/i.exec(s);
  return m ? { field: m[1], node: "" } : null;
}
/* takes the field Meta doesn't know out of the lists; false when it isn't in them */
function dropField(lists, u) {
  if (!u) return false;
  var keys = own(lists, u.node) ? [u.node] : Object.keys(lists);
  return keys.some(function (k) { var at = lists[k].indexOf(u.field); if (at < 0) return false; lists[k].splice(at, 1); return true; });
}
/* ad IDs from what someone pastes: Ads Manager links (their selected_ad_ids only, not the account, ad set or campaign in the same link) and bare IDs */
function adIdsFrom(text) {
  var out = [], seen = {};
  function add(id) { if (/^\d{8,20}$/.test(id) && !own(seen, id)) { seen[id] = true; out.push(id); } }
  String(text == null ? "" : text).replace(/(https?:\/\/)/gi, " $1").split(/\s+/).forEach(function (tok) {
    tok = tok.replace(/^['"<(]+|['">).]+$/g, "");
    if (!tok) return;
    var m = /[?&#]selected_ad_ids=([^&#\s]*)/i.exec(tok), val = "";
    if (m) { try { val = decodeURIComponent(m[1]); } catch (e) { val = m[1]; } val.split(/[^0-9]+/).forEach(add); }
    else if (!/[:\/?=&]/.test(tok)) tok.split(/[,;]+/).forEach(add);
  });
  return out;
}
/* Instant Experiences a creative opens ("https://fb.com/canvas_doc/123") */
function canvasIdsIn(creative) {
  var out = [], re = /canvas_doc\\?\/(\d+)/g, s = JSON.stringify(creative || {}), m;
  while ((m = re.exec(s))) if (out.indexOf(m[1]) < 0) out.push(m[1]);
  return out;
}
/* a first reading of what kind of ad this is; the columns next to it hold what Meta really said */
function creativeKind(cr) {
  cr = cr || {};
  var oss = cr.object_story_spec || {}, link = oss.link_data || {}, afs = cr.asset_feed_spec || {}, all = JSON.stringify(cr);
  if (cr.branded_content || cr.facebook_branded_content || cr.instagram_branded_content || cr.branded_content_sponsor_page_id || /"sponsor(_page)?_id"|partnership/i.test(all)) return "Partnership ad";
  if (canvasIdsIn(cr).length || link.collection_thumbnails || link.retailer_item_ids) return "Collection (Instant Experience)";
  if (cr.product_set_id || oss.template_data) return "Catalog";
  if (cr.creative_sourcing_spec && cr.creative_sourcing_spec.associated_product_set_id) return (oss.video_data || (afs.videos || []).length ? "Video" : "Image") + " with catalog items";
  if ((link.child_attachments || []).length || (afs.ad_formats || []).indexOf("CAROUSEL") >= 0) return "Carousel";
  if (oss.video_data || (afs.videos || []).length) return "Video";
  if (link.image_hash || link.picture || oss.photo_data || (afs.images || []).length) return "Image";
  if (!cr.object_story_spec && !cr.asset_feed_spec && (cr.object_story_id || cr.effective_object_story_id || cr.source_instagram_media_id)) return "Existing post";
  return "";
}
/* a cell holds 50,000 characters at most */
function cellJson(v) {
  if (v == null) return "";
  var s = JSON.stringify(v);
  return s.length > 49000 ? s.slice(0, 49000) + " …(cut)" : s;
}
/* text that Sheets would read as a formula or a number stays text */
function plainText(v) { var s = String(v == null ? "" : v); return /^[=+\-@']/.test(s) || /^\d+$/.test(s) ? "'" + s : s; }
/* A partnership ad comes back with the creator's ad code ("instagram_boost_post_access_token"): codes and tokens are not copied into the sheet */
function hideSecrets(o) {
  if (Array.isArray(o)) return o.map(hideSecrets);
  if (!o || typeof o !== "object") return o;
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = /token|secret|password/i.test(k) && typeof o[k] === "string" ? "(hidden)" : hideSecrets(o[k]); });
  return out;
}
/* one ad as Meta returned it -> the tab's cells */
function exampleCells(ad) {
  ad = hideSecrets(ad);
  var cr = ad.creative || {}, adRest = {}, crRest = {}, big = ["object_story_spec", "asset_feed_spec", "degrees_of_freedom_spec"];
  Object.keys(ad).forEach(function (k) { if (k !== "creative") adRest[k] = ad[k]; });
  Object.keys(cr).forEach(function (k) { if (big.indexOf(k) < 0) crRest[k] = cr[k]; });
  return { name: plainText(ad.name), status: ad.effective_status || ad.status || "", campaign: plainText(ad.campaign && ad.campaign.name), adset: plainText(ad.adset && ad.adset.name), kind: creativeKind(cr),
    adJson: cellJson(adRest), creative: cellJson(crRest), story: cellJson(cr.object_story_spec), feed: cellJson(cr.asset_feed_spec), dof: cellJson(cr.degrees_of_freedom_spec) };
}
