/* Meta ad launcher: pure tests (Builders.gs). A fictional company, Northwind Outlet, with invented IDs (100000000000xxx assets,
   200000000000xxx ad sets, 300000000000xxx ads). */
var HDR = ADS_COLS.map(function (c) { return c[1]; });
var ST = { Markets: "NL, DE, BE, UK, FR" }, MK = marketList(ST);
var ACC = "100000000000011", ACC_LABEL = ACC + " - Northwind NL", TESTS = "100000000000012", TESTS_LABEL = TESTS + " - Northwind Tests";
var FEED = "https://drive.google.com/file/d/1FeedNorthwindAAAAAAAAAAAAA/view";
section("reading the sheet");
var idx = colIndex(["Row ID", "launch", "Status", "Result", "Meta ad ID", "Ad account", "Ad set", "Market", "Group", "Ad name", "Format", "Facebook Page", "Instagram account", "Primary text", "Headline", "Description", "Website URL", "URL parameters", "Call to action", "Feed visual (1:1 or 4:5)", "Story visual (9:16)", "Product set", "Team notes"], ADS_COLS);
ok("headers found whatever the case; a team column is ignored", [idx.key, idx.launch, idx.group, idx.story, idx.productSet, idx.source], [0, 1, 8, 20, 21, undefined]);
ok("missing columns named", missingCols(colIndex(["Row ID", "Ad name"], ADS_COLS), ADS_COLS, ["key", "name", "format"]), ["Format"]);
ok("ids from dropdown labels", [idOf("200000000000001 - NL - Sales - WK44"), idOf("act_" + ACC), idOf(ACC_LABEL), idOf(""), idOf("NL Sales")], ["200000000000001", ACC, ACC, "", ""]);
ok("Drive ids from every link form", [driveId(FEED + "?usp=drive_link"), driveId("https://drive.usercontent.google.com/download?export=download&id=1DownloadNorthwindAAAAAAAAA"), driveId("1BareNorthwindAAAAAAAAAAAAAA"), driveId("Start carousel_DE.png")],
  ["1FeedNorthwindAAAAAAAAAAAAA", "1DownloadNorthwindAAAAAAAAA", "1BareNorthwindAAAAAAAAAAAAAA", ""]);
ok("formats", ["Single image", "Carousel", "Video", "Catalog", "Collection", "DPA", "Static", "", "Story"].map(formatOf), ["image", "carousel", "video", "catalog", "collection", "catalog", "image", "", ""]);
ok("call to action: empty means Shop now, a typo is refused", [ctaOf(""), ctaOf("learn more"), ctaOf("Shop-Now"), ctaOf("Buy")], ["SHOP_NOW", "LEARN_MORE", "SHOP_NOW", ""]);
ok("UTMs pasted on the URL move to url_tags", splitLink("https://www.northwind.de/brands/fjord-wear?utm_source=facebook&utm_medium=paid", ""), { link: "https://www.northwind.de/brands/fjord-wear", tags: "utm_source=facebook&utm_medium=paid" });
ok("URL parameters column wins and loses its ?", splitLink("https://www.northwind.nl/", "?utm_source=facebook"), { link: "https://www.northwind.nl/", tags: "utm_source=facebook" });
ok("checkbox values", [true, "TRUE", "x", "", false, "no"].map(boolCell), [true, true, true, false, false, false]);

section("markets (Settings → Markets) and groups (the Ad set map)");
ok("Markets: codes in capitals, any separator, each once; anything that isn't a code is left out", [marketList({ Markets: "nl, DE;uk  FR,,  BE, NL, x1, TOOLONG" }), marketList({ Markets: "" }), marketList({}), marketList(null)],
  [["NL", "DE", "UK", "FR", "BE"], [], [], []]);
ok("a cell's market only when it is one of the team's", [marketCode(" nl ", MK), marketCode("PL", MK), marketCode("", MK), marketCode("NL", [])], ["NL", "", "", ""]);
var G = groupList([{ group: "Value" }, { group: " sales " }, { group: "Retargeting  Sales" }, { group: "" }, { group: "a|b" }, {}]);
ok("groups: the four defaults, then the Ad set map's own, each once", G, ["Sales", "Awareness", "Catalog", "Other", "Value", "Retargeting Sales", "a b"]);
ok("a row's group as the list writes it; Other, empty or unknown mean any", [groupOf("sales", G), groupOf(" VALUE ", G), groupOf("Other", G), groupOf("", G), groupOf("Brand", G)], ["Sales", "Value", "", "", ""]);
ok("whole words, any case, camel case split; several words as a phrase", [fitsGroup({ campaign: "NL - Prospecting - Sales" }, "Sales"), fitsGroup({ campaign: "NL-Sales-Broad" }, "sales"), fitsGroup({ name: "Wholesales" }, "Sales"),
  fitsGroup({ campaign: "NL - ProspectingValue" }, "Value"), fitsGroup({ campaign: "NL - Retargeting - Sales" }, "Retargeting Sales"), fitsGroup({ campaign: "NL - Sales", name: "Retargeting" }, "Retargeting Sales"), fitsGroup(null, "Sales"), fitsGroup({ campaign: "x" }, "")],
  [true, true, false, true, true, false, false, false]);

section("which ad set");
var MAP = [{ account: ACC_LABEL, market: "NL", group: "Sales", adset: "200000000000001 - NL - Sales" }, { account: ACC_LABEL, market: "DE", group: "Awareness", adset: "200000000000003 - DE - Awareness" }];
ok("the row's own ad set wins", resolveAdset({ adset: "200000000000099 - x", account: ACC, market: "NL", group: "Sales" }, MAP), { id: "200000000000099", from: "row" });
ok("empty: from the map by account + market + group", resolveAdset({ adset: "", account: ACC_LABEL, market: "de", group: "awareness" }, MAP), { id: "200000000000003", from: "map", productSet: "" });
ok("nothing mapped", resolveAdset({ account: ACC, market: "FR", group: "Sales" }, MAP).id, "");
var MAP_DUP = MAP.concat([{ account: ACC, market: "NL", group: "Sales", adset: "200000000000005 - NL - Sales 2" }]);
ok("two map rows naming different ad sets: the map decides nothing; the same ad set twice is fine", [resolveAdset({ account: ACC, market: "NL", group: "Sales" }, MAP_DUP), resolveAdset({ account: ACC, market: "NL", group: "Sales" }, MAP.concat([MAP[0]])).id],
  [{ id: "", from: "", dup: 2 }, "200000000000001"]);

section("checks");
var LK = { markets: MK, adsets: { "200000000000001": { account: ACC, catalog: "100000000000051" }, "200000000000002": { account: ACC, catalog: "" }, "200000000000003": { account: ACC, catalog: "", objective: "OUTCOME_AWARENESS" }, "200000000000009": { account: TESTS } },
  productSets: { "100000000000061": { catalog: "100000000000051" }, "1111111111": { catalog: "999" } } };
var base = { key: "auto-501-NL-Sales", account: ACC_LABEL, market: "NL", group: "Sales", name: "NL - NewBrand - FjordWear - Static - WK44", format: "Single image",
  page: "100000000000023 - Northwind", ig: "100000000000031 - @northwind", body: "Fjord Wear is nieuw bij Northwind.", title: "Tot 60%", desc: "Jouw outlet", url: "https://www.northwind.nl/merken/fjord-wear", params: "utm_source=facebook", cta: "",
  feed: FEED, story: "" };
var good = checkAd(base, [], LK, MAP);
ok("a complete single image: no errors, ad set from the map", [good.errors, good.adset.id, good.format], [[], "200000000000001", "image"]);
var bad = checkAd(Object.assign({}, base, { account: "", page: "", url: "http://northwind.nl", feed: "", ig: "" }), [], LK, []);
ok("everything missing is named", bad.errors, ["Pick the ad account.", "No ad set for NL Sales: pick one in this row or in the Ad set map.", "Pick the Facebook Page.", "Website URL must start with https://", "Add the feed visual (a Drive link)."]);
ok("no Instagram account is only a warning", bad.warnings.indexOf("No Instagram account: the ad will run with the Page's name on Instagram.") >= 0, true);
ok("an ad set of another account", checkAd(Object.assign({}, base, { adset: "200000000000009 - Tests" }), [], LK, MAP).errors, ["That ad set belongs to another ad account."]);
ok("two map rows for the row's account, market and group: the row says so", checkAd(Object.assign({}, base), [], LK, MAP_DUP).errors, ["2 Ad set map rows for NL Sales name different ad sets: keep one, or pick the ad set in this row."]);
var LKW = { markets: MK, loaded: true, productSets: {}, adsets: { "200000000000031": { id: "200000000000031", account: ACC, name: "NL - Broad", campaign: "NL - Prospecting - Sales", status: "ACTIVE" } } };
ok("once the lists are there, the missing ad set says why none was picked", [checkAd(Object.assign({}, base, { market: "BE", group: "Value" }), [], LKW, []).errors[0], checkAd(Object.assign({}, base, { market: "PL", group: "Sales" }), [], LKW, []).errors[0], checkAd(Object.assign({}, base, { group: "Other" }), [], LKW, []).errors[0]],
  ["No ad set for BE Value: pick one in this row or in the Ad set map. No live ad set in that ad account has BE and Value in its campaign or ad set name.", "No ad set for PL Sales: pick one in this row or in the Ad set map. PL isn't in Settings → Markets, so no ad set is picked for it.",
   "No ad set for NL Other: pick one in this row or in the Ad set map."]);
var CARDS = [
  { key: "auto-502-DE-Awareness", n: 2, visual: "https://drive.google.com/file/d/1CardNorthwindAAAAAAAAAAAA2/view", title: "Bis zu 60%", desc: "Dein Outlet", url: "https://www.northwind.de/marken/fjord-wear" },
  { key: "auto-502-DE-Awareness", n: 1, visual: "https://drive.google.com/file/d/1CardNorthwindAAAAAAAAAAAA1/view", title: "Bis zu 65%", desc: "Dein Outlet", url: "https://www.northwind.de/" },
  { key: "auto-502-DE-Awareness", n: 3, visual: "https://drive.google.com/file/d/1CardNorthwindAAAAAAAAAAAA3/view", title: "Bis zu 60%", desc: "Dein Outlet", url: "" }
];
var car = Object.assign({}, base, { key: "auto-502-DE-Awareness", market: "DE", group: "Awareness", format: "Carousel", name: "DE - Campaign - NewBrands - Carousel - WK44", url: "https://www.northwind.de/", feed: "" });
ok("carousel: cards checked, a card without its own URL uses the ad's", checkAd(car, CARDS, LK, MAP).errors, []);
ok("carousel with one card", checkAd(car, CARDS.slice(0, 1), LK, MAP).errors, ["A carousel needs at least 2 cards in the Cards tab (Row ID auto-502-DE-Awareness)."]);
var cat = Object.assign({}, base, { format: "Catalog", productSet: "1111111111 - Other catalog", feed: "", title: "", url: "" });
ok("catalog: product set from another catalog", checkAd(cat, [], LK, MAP).errors, ["That product set is in another catalog than the ad set's."]);
ok("catalog in an ad set without a catalog", checkAd(Object.assign({}, cat, { market: "DE", group: "Other", adset: "200000000000002 - DE - Broad", productSet: "100000000000061 - Master" }), [], LK, MAP).errors.slice(-1), ["Catalog ads need an ad set that promotes a catalog or product set."]);
ok("catalog in an ad set whose campaign objective is Awareness: Awareness takes no catalog ads", checkAd(Object.assign({}, cat, { market: "DE", group: "Awareness", productSet: "100000000000061 - Master" }), [], LK, MAP).errors, ["Awareness ads are a Single image, a Video or a Carousel, without catalog items: change the format."]);

section("request bodies (Meta v26 shapes)");
var img = buildCreative(base, { feed: { hash: "aaa111" } });
ok("single image: link_data with the row's copy, UTMs in url_tags, Instagram as instagram_user_id", [img.url_tags, img.object_story_spec], ["?utm_source=facebook", { page_id: "100000000000023", instagram_user_id: "100000000000031",
  link_data: { link: "https://www.northwind.nl/merken/fjord-wear", image_hash: "aaa111", message: "Fjord Wear is nieuw bij Northwind.", name: "Tot 60%", call_to_action: { type: "SHOP_NOW", value: { link: "https://www.northwind.nl/merken/fjord-wear" } }, description: "Jouw outlet" } }]);
var fs = img.degrees_of_freedom_spec.creative_features_spec;
ok("enhancements off by default: Meta's automatic changes opted out, no catalog items, no multi-advertiser ads", [fs.image_templates.enroll_status, fs.text_optimizations.enroll_status, fs.product_extensions.enroll_status, img.contextual_multi_ads.enroll_status], ["OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT"]);
var imgOn = buildCreative(base, { feed: { hash: "aaa111" } }, { enhancements: "on" });
ok("Settings \"Meta default\": only the required catalog-items answer is sent", [Object.keys(imgOn.degrees_of_freedom_spec.creative_features_spec), imgOn.contextual_multi_ads], [["product_extensions"], undefined]);
var both = buildCreative(Object.assign({}, base, { story: "x" }), { feed: { hash: "sq1" }, story: { hash: "st1" } });
ok("feed + story: one ad, two labelled images, placement optimisation", [both.asset_feed_spec.images, both.asset_feed_spec.optimization_type, both.asset_feed_spec.ad_formats], [[{ hash: "sq1", adlabels: [{ name: "feed" }] }, { hash: "st1", adlabels: [{ name: "vertical" }] }], "PLACEMENT", ["SINGLE_IMAGE"]]);
ok("feed + story, as Ads Manager sets it: Stories, Reels, Instagram search and Audience Network take the 9:16 image; a last rule without placements gives everything else the feed one",
  both.asset_feed_spec.asset_customization_rules.map(function (r) { return [r.image_label.name, r.customization_spec, r.priority]; }),
  [["vertical", { publisher_platforms: ["facebook", "instagram", "audience_network"], facebook_positions: ["story", "facebook_reels"], instagram_positions: ["story", "reels", "ig_search"], audience_network_positions: ["classic"] }, 1], ["feed", {}, 2]]);
ok("the catch-all rule is sent as an empty object, not left out", /"customization_spec":\{\},"priority":2/.test(formBody(both).asset_feed_spec), true);
ok("no position Meta removed (video_feeds, explore, Messenger stories)", JSON.stringify(both.asset_feed_spec.asset_customization_rules).match(/video_feeds|"explore"|messenger/g), null);
ok("feed + story: the single texts are shared, identity stays in object_story_spec", [both.asset_feed_spec.bodies, both.asset_feed_spec.titles[0].text, both.object_story_spec], [[{ text: "Fjord Wear is nieuw bij Northwind." }], "Tot 60%", { page_id: "100000000000023", instagram_user_id: "100000000000031" }]);
var vid = buildCreative(Object.assign({}, base, { format: "Video", story: "" }), { feed: { video: "v1", thumbHash: "th1" } });
ok("video: video_data with the thumbnail as an ad image hash", [vid.object_story_spec.video_data.video_id, vid.object_story_spec.video_data.image_hash, vid.object_story_spec.video_data.image_url, vid.degrees_of_freedom_spec.creative_features_spec.video_auto_crop.enroll_status], ["v1", "th1", undefined, "OPT_OUT"]);
var vboth = buildCreative(Object.assign({}, base, { format: "Video", story: "x" }), { feed: { video: "v1", thumbHash: "th1" }, story: { video: "v2", thumbHash: "th2" } });
ok("video feed + story: the 9:16 video also runs over Facebook Reels and in rewarded video", vboth.asset_feed_spec.asset_customization_rules.map(function (r) { return [r.customization_spec.facebook_positions, r.customization_spec.audience_network_positions, r.priority]; }),
  [[["story", "facebook_reels", "facebook_reels_overlay"], ["classic", "rewarded_video"], 1], [undefined, undefined, 2]]);
ok("video feed + story: videos with thumbnail hashes and video labels", [vboth.asset_feed_spec.videos, vboth.asset_feed_spec.asset_customization_rules.map(function (r) { return r.video_label.name; })],
  [[{ video_id: "v1", thumbnail_hash: "th1", adlabels: [{ name: "feed" }] }, { video_id: "v2", thumbnail_hash: "th2", adlabels: [{ name: "vertical" }] }], ["vertical", "feed"]]);
var col = buildCreative(Object.assign({}, base, { format: "Collection", productSet: "100000000000061 - Clearance" }), { feed: { hash: "aaa111" } });
ok("collection = the banner with catalog items under it (Ads Manager's \"Add catalog items\")", [col.object_story_spec.link_data.image_hash, col.creative_sourcing_spec, col.degrees_of_freedom_spec.creative_features_spec.product_extensions],
  ["aaa111", { associated_product_set_id: "100000000000061" }, { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" } }]);
var colv = buildCreative(Object.assign({}, base, { format: "Collection", productSet: "100000000000061" }), { feed: { video: "v9", thumbHash: "th9" } });
ok("a video collection uses video_data", [!!colv.object_story_spec.video_data, colv.creative_sourcing_spec.associated_product_set_id], [true, "100000000000061"]);
var cr = buildCreative(car, { cards: [{ hash: "c1" }, { hash: "c2" }, { video: "v3", thumbHash: "th3" }], cardRows: sortedCardsForTest(CARDS) });
function sortedCardsForTest(l) { return l.slice().sort(function (a, b) { return a.n - b.n; }); }
ok("carousel: cards in the sheet's order, own headline/description/link; a video card carries its thumbnail hash", cr.object_story_spec.link_data.child_attachments.map(function (a) { return [a.name, a.link, a.image_hash, a.video_id || ""]; }),
  [["Bis zu 65%", "https://www.northwind.de/", "c1", ""], ["Bis zu 60%", "https://www.northwind.de/marken/fjord-wear", "c2", ""], ["Bis zu 60%", "https://www.northwind.de/", "th3", "v3"]]);
ok("carousel: Meta may not reorder the cards, no end card, no catalog-items answer", [cr.object_story_spec.link_data.multi_share_optimized, cr.object_story_spec.link_data.multi_share_end_card, cr.degrees_of_freedom_spec.creative_features_spec.product_extensions], [false, false, undefined]);
var dpa = buildCreative(Object.assign({}, cat, { productSet: "100000000000061 - Master", body: "Tot 75% korting" }), {});
ok("catalog: product set on the creative, product name as headline", [dpa.product_set_id, dpa.object_story_spec.template_data.name, dpa.object_story_spec.template_data.link], ["100000000000061", "{{product.name}}", undefined]);
ok("the ad is always created paused, with the site's domain for the pixel", buildAd(base, "200000000000001", "238500"), { name: base.name, adset_id: "200000000000001", creative: { creative_id: "238500" }, status: "PAUSED", conversion_domain: "northwind.nl" });
ok("conversion domain: from the URL without www., else from Settings → Website of the market, else none", [conversionDomain({ url: "https://www.northwind.co.uk/women/trousers" }), conversionDomain({ url: "", market: "DE" }, "https://www.northwind.de/"), conversionDomain({ url: "https://northwind.fr/", market: "NL" }, "https://northwind.nl/"),
  conversionDomain({ url: "https://shop.northwind.nl/x" }), conversionDomain({ url: "", market: "DE" })], ["northwind.co.uk", "northwind.de", "northwind.fr", "shop.northwind.nl", ""]);
ok("form body: objects sent as JSON text", formBody({ name: "x", object_story_spec: { page_id: "1" }, skip: null }), { name: "x", object_story_spec: "{\"page_id\":\"1\"}" });
var LK2 = { markets: MK, adsets: { "200000000000007": { account: ACC, smartPromo: "AUTOMATED_SHOPPING_ADS" }, "200000000000008": { account: ACC, dynamic: true } }, productSets: {} };
ok("older Advantage+ shopping campaign: a warning, not a stop", [checkAd(Object.assign({}, base, { adset: "200000000000007 - Shopping" }), [], LK2, []).errors, /older Advantage\+ shopping/.test(checkAd(Object.assign({}, base, { adset: "200000000000007 - Shopping" }), [], LK2, []).warnings.join(" "))], [[], true]);
ok("dynamic-creative ad set can't take a Stories version", checkAd(Object.assign({}, base, { adset: "200000000000008 - DC", story: "https://drive.google.com/file/d/1StoryNorthwindAAAAAAAAAAAA/view" }), [], LK2, []).errors, ["That ad set uses dynamic creative, which can't take a separate Stories version: clear the story visual or pick another ad set."]);

section("Meta's errors");
ok("user title + message + code", graphErrorText({ error: { message: "Invalid parameter", code: 100, error_subcode: 1885183, error_user_title: "Ads creative post was created by an app that is in development mode", error_user_msg: "It must be in public to create this ad." } }),
  "Ads creative post was created by an app that is in development mode: It must be in public to create this ad. (code 100/1885183)");
ok("expired access says what to do, in the menu's words", /\(Ad launcher → Set Meta access\)/.test(graphErrorText({ error: { message: "Error validating access token", code: 190 } })), true);
ok("rate limit is retried", [retryable({ error: { code: 17 } }), retryable({ error: { code: 100 } }), retryable({ error: { code: 2, is_transient: true } })], [true, false, true]);
ok("rate limits recognised (app, user, account, business)", [17, 4, 613, 80004, 100, 190].map(function (c) { return rateLimited({ error: { code: c } }); }), [true, true, true, true, false, false]);
ok("trace id kept for Meta support", /trace AbC123/.test(graphErrorText({ error: { message: "x", code: 100, fbtrace_id: "AbC123" } })), true);
ok("an enhancement Meta refuses points at the setting", /Creative enhancements/.test(graphErrorText({ error: { message: "Invalid creative_features_spec", code: 100 } })), true);

section("the ad set map's product set");
var MAP2 = [{ account: ACC, market: "NL", group: "Sales", adset: "200000000000001 - NL Sales", productSet: "100000000000061 - All products" }];
ok("a Collection row without a product set takes the map's", idOf(withMapDefaults({ account: ACC, market: "NL", group: "Sales", format: "Collection", productSet: "" }, MAP2).productSet), "100000000000061");
ok("the row's own product set wins", idOf(withMapDefaults({ account: ACC, market: "NL", group: "Sales", productSet: "1234567890 - other" }, MAP2).productSet), "1234567890");
ok("a row with its own ad set doesn't borrow the map's product set", withMapDefaults({ adset: "200000000000099 - x", account: ACC, market: "NL", group: "Sales", productSet: "" }, MAP2).productSet, "");

section("market and group, read from the names");
ok("market: the first of the team's codes in capitals as a word, GB as UK; no country names", ["BE/NL - Prospecting - Sales", "UK/EN - Sales", "Old_ES_Prospecting_Broad", "be de retargeting", "GB - Sales", "Germany - Reach", "Global catalog", "Northwind | NL | Catalog", "FR - Collection catalog", "constructor", null].map(function (t) { return marketOf(t, MK); }),
  ["BE", "UK", "", "", "UK", "", "", "NL", "FR", "", ""]);
ok("only the configured codes count: ES when the team has it; GB is UK only when the team uses UK, else GB itself", [marketOf("ES - Sales", MK), marketOf("ES - Sales", ["ES"]), marketOf("GB - Sales", ["NL", "GB"]), marketOf("GB - Sales", ["NL"]), marketOf("NL - Sales", [])], ["", "ES", "GB", "", ""]);
ok("an ad set's market: the campaign's name first, then its own", [adsetMarket({ campaign: "BE/NL - Prospecting - Sales", name: "NL - Broad" }, MK), adsetMarket({ campaign: "Launcher test", name: "DE - Broad" }, MK), adsetMarket({ campaign: "Old_USA_Prospecting", name: "Lookalike - old" }, MK)], ["BE", "DE", ""]);
var GV = groupList([{ group: "Value" }]);
ok("an ad set's group: the first group of the list its names have; Other never", [
  { campaign: "NL - Prospecting - Sales", name: "NL - Broad" },
  { campaign: "NL - Prospecting - Value", name: "NL - Value - WK40" },
  { campaign: "DE - Awareness", name: "DE - Broad" },
  { campaign: "NL - Catalog", name: "NL - Broad" },
  { campaign: "NL - Retention", name: "Customers" },
  { campaign: "NL - Other things", name: "x" },
  { campaign: "NL - Sales - Value", name: "x" }
].map(function (a) { return adsetGroup(a, GV); }), ["Sales", "Value", "Awareness", "Catalog", "", "", "Sales"]);
ok("the groups that get their own ad set lists: any, then every group but Other", choiceGroups(GV), ["", "Sales", "Awareness", "Catalog", "Value"]);

section("linked dropdowns: which ad sets and product sets a row offers");
var AS = [
  { label: "a1 NL sales, paused", account: "A", campaign: "NL - Prospecting - Sales", name: "NL - Sales - WK40", status: "PAUSED" },
  { label: "a2 NL sales", account: "A", campaign: "NL - Prospecting - Sales", name: "NL - Sales - WK44", status: "ACTIVE" },
  { label: "a3 NL value", account: "A", campaign: "NL - Prospecting - Value", name: "NL - Value - WK44", status: "ACTIVE" },
  { label: "a4 NL retention", account: "A", campaign: "NL - Retention", name: "NL - Customers", status: "ACTIVE" },
  { label: "a5 DE awareness, campaign paused", account: "A", campaign: "DE - Awareness", name: "DE - Broad", status: "CAMPAIGN_PAUSED" },
  { label: "a6 old, no market", account: "A", campaign: "Old_ES_Prospecting", name: "Lookalike - old", status: "PAUSED" },
  { label: "a7 NL sales, with issues", account: "A", campaign: "NL - Prospecting - Sales", name: "NL - Sales - WK45", status: "WITH_ISSUES" },
  { label: "b1 test", account: "B", campaign: "Launcher test", name: "Test - ad set", status: "PAUSED" },
  { label: "b2 test, archived", account: "B", campaign: "Launcher test", name: "Test - old", status: "ARCHIVED" }
];
var TAG = tagAdsets(AS, MK);
function two2(list) { return list.map(function (x) { return x.slice(0, 2); }); }
ok("order: active first, then in review, paused, campaign paused, the rest; Meta's order within each", two2(TAG.map(function (t) { return t.a.label; })), ["a2", "a3", "a4", "a7", "a1", "a6", "b1", "a5", "b2"]);
ok("account + market + group", two2(adsetChoices(TAG, "A", "NL", "Sales")), ["a2", "a7", "a1"]);
ok("no group (Other or empty): all of the market's ad sets", two2(adsetChoices(TAG, "A", "NL", "")), ["a2", "a3", "a4", "a7", "a1"]);
ok("a group of its own", two2(adsetChoices(TAG, "A", "NL", "Value")), ["a3"]);
ok("the market has none of that group: the market's ad sets", two2(adsetChoices(TAG, "A", "NL", "Awareness")), ["a2", "a3", "a4", "a7", "a1"]);
ok("the account has none for that market: its ad sets of that group", two2(adsetChoices(TAG, "A", "UK", "Sales")), ["a2", "a7", "a1"]);
ok("another account never leaks in", [two2(adsetChoices(TAG, "B", "NL", "Sales")), adsetChoices(TAG, "C", "NL", "Sales")], [["b1", "b2"], []]);
ok("a market picked: ad sets without a market are left out", two2(adsetChoices(TAG, "", "DE", "")), ["a5"]);
ok("nothing picked: every ad set", adsetChoices(TAG, "", "", "").length, 9);
var PS = [
  { id: "30", label: "30 - NL - Clearance", name: "NL - Clearance", catalogName: "NL catalog" },
  { id: "10", label: "10 - NL - All products", name: "NL - All products", catalogName: "NL catalog" },
  { id: "20", label: "20 - NL - Partner feed", name: "NL - Partner feed", catalogName: "Northwind | NL | Partner catalog" },
  { id: "40", label: "40 - FR - Femme", name: "FR - Femme", catalogName: "FR - Collection catalog" },
  { id: "50", label: "50 - All products", name: "All products", catalogName: "Global catalog" },
  { id: "45", label: "45 - All products", name: "All products", catalogName: "Global catalog" }
];
ok("product sets: every catalog of the market, by name", productSetChoices(PS, "NL", MK), ["10 - NL - All products", "30 - NL - Clearance", "20 - NL - Partner feed"]);
ok("one catalog for the market", productSetChoices(PS, "FR", MK), ["40 - FR - Femme"]);
ok("no catalog for the market, or no market: every product set", [productSetChoices(PS, "UK", MK), productSetChoices(PS, "", MK).length], [["45 - All products", "50 - All products", "40 - FR - Femme", "10 - NL - All products", "30 - NL - Clearance", "20 - NL - Partner feed"], 6]);

section("reading the Lists tab");
var OLD_LISTS = [
  ["Ad accounts", "", "Ad sets", "Account", "Campaign", "Status", "Catalog", "Product set", "Campaign type", "Dynamic creative", "", "Facebook Pages", "", "Instagram accounts", "", "Product sets", "Catalog", "Catalog name", "Products"],
  [TESTS_LABEL, "", "200000000000001 - NL - Sales - WK40", ACC, "NL - Prospecting - Sales", "ACTIVE", "", "", "", "", "", "100000000000021 - Northwind", "", "100000000000031 - @northwind", "", "100000000000062 - NL - Partner feed", "100000000000052", "Northwind | NL | Partner catalog", "41000"],
  [ACC_LABEL, "", "20000000000011 - (Migration) NL - Catalog - Broad - WK32", ACC, "NL - Prospecting - Catalog", "PAUSED", "", "100000000000062", "AUTOMATED_SHOPPING_ADS", "yes", "", "", "", "", "", "60000000001 - FR - Femme", "10000000000000053", "FR catalog", ""],
  ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""]
];
var L_OLD = listsFromValues(OLD_LISTS);
ok("an older layout: no time zone, no objective", [L_OLD.accounts, L_OLD.adsets.length, L_OLD.adsets[0].objective], [[{ id: TESTS, label: TESTS_LABEL, zone: "" }, { id: ACC, label: ACC_LABEL, zone: "" }], 2, ""]);
ok("an ad set row", [L_OLD.adsets[1].id, L_OLD.adsets[1].name, L_OLD.adsets[1].account, L_OLD.adsets[1].campaign, L_OLD.adsets[1].status, L_OLD.adsets[1].productSet, L_OLD.adsets[1].smartPromo, L_OLD.adsets[1].dynamic, L_OLD.adsets[0].dynamic],
  ["20000000000011", "(Migration) NL - Catalog - Broad - WK32", ACC, "NL - Prospecting - Catalog", "PAUSED", "100000000000062", "AUTOMATED_SHOPPING_ADS", true, false]);
ok("Pages, Instagram and product sets; a 17-digit catalog id stays exact as text", [L_OLD.pages, L_OLD.igs, L_OLD.sets.map(function (s) { return [s.id, s.name, s.catalog, s.catalogName]; })],
  [[{ id: "100000000000021", label: "100000000000021 - Northwind" }], [{ id: "100000000000031", label: "100000000000031 - @northwind" }],
   [["100000000000062", "NL - Partner feed", "100000000000052", "Northwind | NL | Partner catalog"], ["60000000001", "FR - Femme", "10000000000000053", "FR catalog"]]]);
var NEW_LISTS = [
  ["Ad accounts", "Time zone", "", "Ad sets", "Account", "Campaign", "Status", "Catalog", "Product set", "Campaign type", "Dynamic creative", "Objective", "", "Facebook Pages", "", "Instagram accounts", "", "Product sets", "Catalog", "Catalog name", "Products"],
  [ACC_LABEL, "Europe/Amsterdam", "", "200000000000001 - NL - Sales - WK40", 100000000000011, "NL - Prospecting - Sales", "ACTIVE", "", 100000000000063, "", "", "OUTCOME_SALES", "", "100000000000021 - Northwind", "", "100000000000031 - @northwind", "", "100000000000063 - NL - All products", 100000000000051, "NL catalog", 41000]
];
var L_NEW = listsFromValues(NEW_LISTS);
ok("this version's layout: time zone and objective; ids Sheets turned into numbers are read back as text", [L_NEW.accounts[0].zone, L_NEW.adsets[0].account, L_NEW.adsets[0].productSet, L_NEW.adsets[0].objective, L_NEW.sets[0].catalog, L_NEW.sets[0].n],
  ["Europe/Amsterdam", ACC, "100000000000063", "OUTCOME_SALES", "100000000000051", 41000]);
ok("an empty or missing Lists tab", [listsFromValues([]).adsets, listsFromValues(null).accounts, listsFromValues([["Ad sets"]]).adsets], [[], [], []]);
var CC = choiceColumns({ accounts: [{ id: "A" }, { id: "B" }], adsets: AS, sets: PS }, MK, GV);
function ccOf(key) { return CC.filter(function (c) { return c.key === key; })[0].options; }
ok("one list per account x market x group, plus one product-set list per market", [CC.length, CC[0].key, CC[1].key, CC[5].key, CC[89].key, CC[90].key, CC[95].key], [96, "Ad set|||", "Ad set|||Sales", "Ad set||NL|", "Ad set|B|FR|Value", "Product set|", "Product set|FR"]);
ok("no key twice", CC.map(function (c) { return c.key; }).filter(function (k, i, all) { return all.indexOf(k) !== i; }), []);
ok("the lists hold the dropdown labels", [two2(ccOf("Ad set|A|NL|Sales")), two2(ccOf("Ad set|B||")), ccOf("Product set|NL")], [["a2", "a7", "a1"], ["b1", "b2"], ["10 - NL - All products", "30 - NL - Clearance", "20 - NL - Partner feed"]]);
ok("no markets in Settings yet: one market-free list per account and group", choiceColumns({ accounts: [{ id: "A" }], adsets: AS, sets: PS }, [], GV).map(function (c) { return c.key; }),
  ["Ad set|||", "Ad set|||Sales", "Ad set|||Awareness", "Ad set|||Catalog", "Ad set|||Value", "Ad set|A||", "Ad set|A||Sales", "Ad set|A||Awareness", "Ad set|A||Catalog", "Ad set|A||Value", "Product set|"]);
var ACCS_ON = {}; ACCS_ON[ACC] = true;
ok("which lists a row points at", [
  choiceKeys({ account: ACC_LABEL, market: "NL", group: "sales" }, ACCS_ON, MK, GV),
  choiceKeys({ account: ACC, market: "be", group: "Other" }, ACCS_ON, MK, GV),
  choiceKeys({ account: "100000000000013 - Northwind PL", market: "PL", group: "Retargeting" }, ACCS_ON, MK, GV),
  choiceKeys({ account: "", market: "", group: "" }, null, MK, GV),
  choiceKeys({}, null, [], [])
], [
  { adset: "Ad set|" + ACC + "|NL|Sales", productSet: "Product set|NL" },
  { adset: "Ad set|" + ACC + "|BE|", productSet: "Product set|BE" },
  { adset: "Ad set|||", productSet: "Product set|" },
  { adset: "Ad set|||", productSet: "Product set|" },
  { adset: "Ad set|||", productSet: "Product set|" }
]);
ok("a row with its own ad set takes the product set the map has for that ad set", idOf(withMapDefaults({ adset: "200000000000001 - NL Sales", account: ACC, market: "NL", group: "Value", productSet: "" }, MAP2).productSet), "100000000000061");

section("checks against the names in the lists");
var LK3 = { markets: MK, adsets: {
    "200000000000011": { account: ACC, name: "DE - Awareness - Broad", campaign: "DE - Awareness", objective: "OUTCOME_AWARENESS" },
    "200000000000012": { account: ACC, name: "NL - Sales - WK40", campaign: "NL - Prospecting - Sales", objective: "OUTCOME_SALES" },
    "200000000000013": { account: ACC, name: "NL - Broad - WK40", campaign: "NL - Prospecting", objective: "OUTCOME_SALES" } },
  productSets: { "100000000000062": { catalog: "100000000000052", catalogName: "Northwind | NL | Partner catalog" }, "100000000000064": { catalog: "100000000000054", catalogName: "DE catalog" } } };
var wrongSet = checkAd(Object.assign({}, base, { adset: "200000000000011 - DE - Awareness - Broad" }), [], LK3, []);
ok("an ad set of another market and group: two warnings, no stop", [wrongSet.errors, wrongSet.warnings], [[], ["That ad set seems to be for DE, not NL.", "That ad set seems to be for Awareness, not Sales."]]);
ok("an ad set whose names have the row's group, or name no group at all: no warning", [checkAd(Object.assign({}, base, { adset: "200000000000012 - NL Sales" }), [], LK3, []).warnings, checkAd(Object.assign({}, base, { group: "Value", adset: "200000000000013 - NL Broad" }), [], LK3, []).warnings,
  checkAd(Object.assign({}, base, { group: "Other", adset: "200000000000011 - DE" }), [], LK3, []).warnings], [[], [], ["That ad set seems to be for DE, not NL."]]);
ok("a group the Ad set map adds counts as a group", checkAd(Object.assign({}, base, { group: "Value", adset: "200000000000012 - NL Sales" }), [], LK3, [{ group: "Value" }]).warnings, ["That ad set seems to be for Sales, not Value."]);
ok("lists without names (before a refresh): no guessing", good.warnings, []);
var other = Object.assign({}, base, { format: "Collection", adset: "200000000000012 - NL Sales", productSet: "100000000000064 - DE - All products" });
ok("a product set in another market's catalog: a warning, no stop", [checkAd(other, [], LK3, []).errors, checkAd(other, [], LK3, []).warnings], [[], ["That product set is in the catalog \"DE catalog\", not a NL catalog."]]);
ok("any catalog of the market: fine", checkAd(Object.assign({}, other, { productSet: "100000000000062 - NL - Partner feed" }), [], LK3, []).warnings, []);
ok("only another market's catalog warns; no markets in Settings, no warning", [catalogWarning({ catalogName: "Northwind | NL | Partner catalog" }, "NL", { markets: MK }), catalogWarning({ catalogName: "Northwind | NL | Partner catalog" }, "DE", { markets: MK }), catalogWarning({ catalogName: "Global catalog" }, "DE", { markets: MK }),
  catalogWarning({ catalogName: "Northwind | NL | Partner catalog" }, "", { markets: MK }), catalogWarning({ catalogName: "Northwind | NL | Partner catalog" }, "DE", {})],
  ["", "That product set is in the catalog \"Northwind | NL | Partner catalog\", not a DE catalog.", "", "", ""]);

section("start and end dates");
ok("dates as text: a day, a day and time, the ISO form, a one-digit day, seconds, spaces around", ["2026-11-20", "2026-11-20 09:00", "2026-11-20T09:05", "2026-08-2T23:30", "2026-11-20T09:00:00", " 2026-11-20 "].map(parseWhen), [
  { y: 2026, mo: 11, d: 20, h: 0, mi: 0, time: false }, { y: 2026, mo: 11, d: 20, h: 9, mi: 0, time: true }, { y: 2026, mo: 11, d: 20, h: 9, mi: 5, time: true },
  { y: 2026, mo: 8, d: 2, h: 23, mi: 30, time: true }, { y: 2026, mo: 11, d: 20, h: 9, mi: 0, time: true }, { y: 2026, mo: 11, d: 20, h: 0, mi: 0, time: false }]);
ok("empty is no date; anything else is refused", ["", null, "20/11/2031", "2026-02-30", "2026-11-20 25:00", "2026-13-01", "tomorrow", "2026-11-20 9:5", 46346].map(parseWhen), [null, null, { bad: true }, { bad: true }, { bad: true }, { bad: true }, { bad: true }, { bad: true }, { bad: true }]);
function amsOff(ms) { return ms >= Date.UTC(2026, 2, 29, 1) && ms < Date.UTC(2026, 9, 25, 1) ? 120 : 60; }
ok("the sheet's time is the ad account's clock: +0100 in winter, +0200 in summer", [zonedMoment(parseWhen("2026-11-20"), "Europe/Amsterdam", amsOff), zonedMoment(parseWhen("2026-07-03T01:00"), "Europe/Amsterdam", amsOff)],
  [{ ms: Date.UTC(2026, 10, 19, 23), iso: "2026-11-20T00:00:00+0100" }, { ms: Date.UTC(2026, 6, 2, 23), iso: "2026-07-03T01:00:00+0200" }]);
ok("the nights the clock changes: 02:30 that doesn't exist, 02:30 that comes twice", [zonedMoment(parseWhen("2026-03-29 02:30"), "Europe/Amsterdam", amsOff), zonedMoment(parseWhen("2026-10-25 02:30"), "Europe/Amsterdam", amsOff)],
  [{ ms: Date.UTC(2026, 2, 29, 1, 30), iso: "2026-03-29T02:30:00+0100" }, { ms: Date.UTC(2026, 9, 25, 1, 30), iso: "2026-10-25T02:30:00+0100" }]);
ok("zones behind UTC and half-hour zones", [zonedMoment(parseWhen("2026-11-20 09:00"), "America/New_York", function () { return -300; }), zonedMoment(parseWhen("2026-11-20 09:00"), "Asia/Kolkata", function () { return 330; }).iso],
  [{ ms: Date.UTC(2026, 10, 20, 14), iso: "2026-11-20T09:00:00-0500" }, "2026-11-20T09:00:00+0530"]);
var NOW = Date.UTC(2026, 10, 17, 12), SLK = { zones: {}, offsetAt: amsOff, now: NOW };
SLK.zones[ACC] = "Europe/Amsterdam";
function sched(start, end, asInfo, lk) { return scheduleOf(Object.assign({}, base, { start: start, end: end }), asInfo || null, lk || SLK); }
ok("no dates: nothing to send", sched("", ""), { errors: [], warnings: [], start: "", end: "", note: "", rules: [] });
ok("both dates: an end day runs through 23:59", sched("2026-11-20", "2026-11-22"), { errors: [], warnings: [], start: "2026-11-20T00:00:00+0100", end: "2026-11-22T23:59:00+0100", note: "Runs 20 Nov 2026 00:00 to 22 Nov 2026 23:59, Amsterdam time.", rules: [] });
ok("a start only", sched("2026-11-20 09:00", ""), { errors: [], warnings: [], start: "2026-11-20T09:00:00+0100", end: "", note: "Starts 20 Nov 2026 09:00, Amsterdam time.", rules: [] });
ok("an end only, with its own time", sched("", "2026-11-22T18:30"), { errors: [], warnings: [], start: "", end: "2026-11-22T18:30:00+0100", note: "Ends 22 Nov 2026 18:30, Amsterdam time.", rules: [] });
ok("one day: the same date as start and end", sched("2026-11-20", "2026-11-20"), { errors: [], warnings: [], start: "2026-11-20T00:00:00+0100", end: "2026-11-20T23:59:00+0100", note: "Runs 20 Nov 2026 00:00 to 20 Nov 2026 23:59, Amsterdam time.", rules: [] });
ok("end before the start", sched("2026-11-22", "2026-11-20").errors, ["End date must be after the start date."]);
ok("end in the past", [sched("", "2026-11-01").errors, sched("2026-10-01", "2026-11-01").errors], [["End date is in the past."], ["End date is in the past."]]);
ok("start in the past: left out with a warning, the end still goes", sched("2026-11-01", "2026-11-22"), { errors: [], warnings: ["Start date is in the past: the ad starts when you publish it."], start: "", end: "2026-11-22T23:59:00+0100", note: "Ends 22 Nov 2026 23:59, Amsterdam time.", rules: [] });
ok("only a start, in the past", sched("2026-11-01", ""), { errors: [], warnings: ["Start date is in the past: the ad starts when you publish it."], start: "", end: "", note: "", rules: [] });
ok("dates that aren't dates", sched("20/11/2026", "next week").errors, ["Start date isn't a date: use 2026-11-20 or 2026-11-20 09:00.", "End date isn't a date: use 2026-11-20 or 2026-11-20 09:00."]);
ok("no time zone for the account yet (lists from an older version)", sched("2026-11-20", "", null, { zones: {}, offsetAt: amsOff, now: NOW }).errors, ["Refresh the lists from Meta, so the dates use the ad account's time zone."]);
ok("no ad account in the row: that error is enough", scheduleOf(Object.assign({}, base, { account: "", start: "2026-11-20" }), null, SLK), { errors: [], warnings: [], start: "", end: "", note: "", rules: [] });
var NYZ = {}; NYZ[ACC] = "America/New_York";
ok("another zone is named in the note", sched("2026-11-20 09:00", "", null, { zones: NYZ, offsetAt: function () { return -300; }, now: NOW }), { errors: [], warnings: [], start: "2026-11-20T09:00:00-0500", end: "", note: "Starts 20 Nov 2026 09:00, New York time.", rules: [] });
ok("an awareness campaign: no dates on the ad, a Meta rule instead", [sched("2026-11-20", "", { objective: "OUTCOME_AWARENESS" }).warnings, sched("2026-11-20", "", { objective: "OUTCOME_AWARENESS" }).start, sched("2026-11-20", "", { objective: "OUTCOME_AWARENESS" }).rules.length], [[], "", 1]);
ok("which ad sets take dates: by the campaign's objective; without an objective, they do (names don't count)", [null, { objective: "OUTCOME_SALES" }, { objective: "OUTCOME_APP_PROMOTION" }, { objective: "CONVERSIONS" }, { objective: "OUTCOME_AWARENESS" }, { objective: "OUTCOME_TRAFFIC" }, { account: "1" }, { name: "DE - Awareness - Broad", campaign: "DE - Awareness" }, { name: "NL - Sales", campaign: "NL - Prospecting - Sales" }].map(takesSchedule),
  [true, true, true, true, false, false, true, true, true]);
ok("the ad carries Meta's ad_schedule fields", buildAd(base, "200000000000001", "238500", { start: "2026-11-20T00:00:00+0100", end: "2026-11-22T23:59:00+0100" }),
  { name: base.name, adset_id: "200000000000001", creative: { creative_id: "238500" }, status: "PAUSED", conversion_domain: "northwind.nl", ad_schedule_start_time: "2026-11-20T00:00:00+0100", ad_schedule_end_time: "2026-11-22T23:59:00+0100" });
ok("only an end; and no dates leaves the request as it was", [Object.keys(buildAd(base, "1", "2", { start: "", end: "2026-11-22T23:59:00+0100" })), Object.keys(buildAd(base, "1", "2", { start: "", end: "" }))],
  [["name", "adset_id", "creative", "status", "conversion_domain", "ad_schedule_end_time"], ["name", "adset_id", "creative", "status", "conversion_domain"]]);
var withDates = checkAd(Object.assign({}, base, { start: "2026-11-20", end: "2026-11-22" }), [], Object.assign({}, LK, SLK), MAP);
ok("Check shows the dates it will send", [withDates.errors, checkText(withDates), withDates.schedule.start], [[], "Runs 20 Nov 2026 00:00 to 22 Nov 2026 23:59, Amsterdam time.", "2026-11-20T00:00:00+0100"]);
ok("a row with an error shows the error, not the dates", checkText(checkAd(Object.assign({}, base, { name: "", start: "2026-11-20" }), [], Object.assign({}, LK, SLK), MAP)), "Add the ad name.");
ok("a date that isn't a date stops the row", checkAd(Object.assign({}, base, { end: "22-11-2026" }), [], Object.assign({}, LK, SLK), MAP).errors, ["End date isn't a date: use 2026-11-20 or 2026-11-20 09:00."]);
ok("nothing to say: OK", checkText(good), "OK");

section("example ads (read only)");
var AM_LINK = "https://adsmanager.facebook.com/adsmanager/manage/ads/edit/standalone?act=" + ACC + "&attribution_windows=default&business_id=100000000000001&columns=name%2Cdelivery%2Cresults&date=2026-10-05_2026-10-12%2Clast_7d&nav_source=ads_manager&quick_view_id=100000000000071&selected_ad_ids=300000000000001&selected_adset_ids=200000000000001&selected_campaign_ids=400000000000001&sort=delivery_info~1&treenav=true&current_step=0";
ok("an Ads Manager link gives its ad, not the account, business, ad set or campaign in the same link", adIdsFrom(AM_LINK), ["300000000000001"]);
ok("two links pasted one after the other, with or without a space", [adIdsFrom(AM_LINK + " " + AM_LINK.replace("300000000000001", "300000000000002")), adIdsFrom(AM_LINK + AM_LINK.replace("300000000000001", "300000000000002"))], [["300000000000001", "300000000000002"], ["300000000000001", "300000000000002"]]);
ok("several ads selected in one link", adIdsFrom("https://adsmanager.facebook.com/adsmanager/manage/ads?act=1&selected_ad_ids=300000000000011%2C300000000000012,300000000000001"), ["300000000000011", "300000000000012", "300000000000001"]);
ok("bare IDs with commas, spaces or new lines; the same ad once; a quoted ID from a cell", adIdsFrom("300000000000001, 300000000000002\n300000000000001;300000000000011 '300000000000099"), ["300000000000001", "300000000000002", "300000000000011", "300000000000099"]);
ok("a link without an ad, words, short numbers, a number cell, nothing", [adIdsFrom("https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=" + ACC), adIdsFrom("the ad from week 48"), adIdsFrom(300000000000001), adIdsFrom(""), adIdsFrom(null)], [[], [], ["300000000000001"], [], []]);
var FL = adFieldLists(true), FT = adFieldsText(FL);
ok("one read asks for the ad, its ad set, its campaign and the creative's settings", [/^id,name,status/.test(FT), /adset\{name,is_dynamic_creative/.test(FT), /campaign\{name,objective,smart_promotion_type\}/.test(FT), /creative\{id,name,.*object_story_spec,asset_feed_spec,degrees_of_freedom_spec.*branded_content.*\}$/.test(FT), adFieldsText(adFieldLists(false)).indexOf("branded_content")], [true, true, true, true, -1]);
ok("Meta names the field it doesn't know", [unknownField("(#100) Tried accessing nonexisting field (media_sourcing_spec) on node type (AdCreative)"), unknownField("(#12) instagram_actor_id field is deprecated for versions v22.0 and higher"), unknownField("(#10) Application does not have permission for this action"), unknownField("")],
  [{ field: "media_sourcing_spec", node: "adcreative" }, { field: "instagram_actor_id", node: "" }, null, null]);
ok("that field is left out, from the right list, and only once", [dropField(FL, unknownField("(#100) Tried accessing nonexisting field (media_sourcing_spec) on node type (AdCreative)")), FL.adcreative.indexOf("media_sourcing_spec"), dropField(FL, { field: "media_sourcing_spec", node: "adcreative" }),
  dropField(FL, { field: "status", node: "adcreative" }), FL.adgroup.indexOf("status") >= 0, FL.adcreative.indexOf("status"), dropField(FL, { field: "source_ad_id", node: "ad" }), FL.adgroup.indexOf("source_ad_id"), dropField(FL, null), dropField(FL, { field: "not_asked", node: "" })],
  [true, -1, false, true, true, -1, true, -1, false, false]);
ok("a fresh read starts with the whole list again", adFieldLists(true).adcreative.indexOf("media_sourcing_spec") >= 0, true);
ok("Instant Experiences a creative opens", [canvasIdsIn({ object_story_spec: { link_data: { link: "https://fb.com/canvas_doc/998877", child_attachments: [{ link: "https://fb.com/canvas_doc/998877" }, { link: "https://fb.com/canvas_doc/112233" }] } } }), canvasIdsIn({ link_url: "https://www.northwind.nl/" }), canvasIdsIn(null)], [["998877", "112233"], [], []]);
ok("a first reading of the kind of ad", [
  creativeKind({ source_instagram_media_id: "1790", instagram_branded_content: { sponsor_id: "1784" } }),
  creativeKind({ object_story_spec: { link_data: { link: "https://fb.com/canvas_doc/998877" } } }),
  creativeKind({ product_set_id: "23", object_story_spec: { template_data: { link: "https://www.northwind.nl/" } } }),
  creativeKind({ creative_sourcing_spec: { associated_product_set_id: "23" }, object_story_spec: { link_data: { image_hash: "abc" } } }),
  creativeKind({ object_story_spec: { link_data: { child_attachments: [{}, {}] } } }),
  creativeKind({ object_story_spec: { video_data: { video_id: "9" } } }),
  creativeKind({ asset_feed_spec: { images: [{ hash: "a" }, { hash: "b" }], ad_formats: ["SINGLE_IMAGE"] } }),
  creativeKind({ effective_object_story_id: "1_2" }), creativeKind({}), creativeKind(null)],
  ["Partnership ad", "Collection (Instant Experience)", "Catalog", "Image with catalog items", "Carousel", "Video", "Image", "Existing post", "", ""]);
ok("cells: nothing stays empty, long settings are cut, a name that looks like a formula or a number stays text", [cellJson(null), cellJson(undefined), cellJson({ a: [1, "x"] }), cellJson({ t: new Array(60001).join("x") }).length, cellJson({ t: new Array(60001).join("x") }).slice(-7), plainText("=SUM(A1)"), plainText("300000000000001"), plainText("NL - Promo"), plainText(null)],
  ["", "", "{\"a\":[1,\"x\"]}", 49007, " …(cut)", "'=SUM(A1)", "'300000000000001", "NL - Promo", ""]);
var EXC = exampleCells({ id: "300000000000001", name: "DE - Collection", effective_status: "ACTIVE", adset: { name: "DE - Sales - Broad - WK10" }, campaign: { name: "DE - Prospecting - Sales" }, conversion_domain: "northwind.de",
  creative: { id: "777", url_tags: "utm_source=fb", object_story_spec: { page_id: "1" }, asset_feed_spec: { images: [{ hash: "a" }] }, degrees_of_freedom_spec: { creative_features_spec: { text_optimizations: { enroll_status: "OPT_IN" } } } } });
ok("one ad becomes the tab's cells: the big settings each in their own column", [EXC.name, EXC.status, EXC.campaign, EXC.adset, EXC.kind, J0(EXC.adJson).conversion_domain, J0(EXC.adJson).creative, J0(EXC.creative), J0(EXC.story), J0(EXC.feed).images.length, J0(EXC.dof).creative_features_spec.text_optimizations.enroll_status],
  ["DE - Collection", "ACTIVE", "DE - Prospecting - Sales", "DE - Sales - Broad - WK10", "Image", "northwind.de", undefined, { id: "777", url_tags: "utm_source=fb" }, { page_id: "1" }, 1, "OPT_IN"]);
function J0(s) { return JSON.parse(s); }
var PART = exampleCells({ id: "1", name: "NL - UGC - PAd", creative: { id: "2", source_instagram_media_id: "1790", branded_content: { instagram_boost_post_access_token: "adcode-SECRETSECRET", ad_format: 3, testimonial: "Northwind – jouw outlet" }, facebook_branded_content: { sponsor_page_id: "100000000000021" }, list: [{ access_token: "EAAB-SECRET" }] } });
ok("a creator's ad code or any token is never copied into the sheet; the rest of the partnership settings is", [/SECRET/.test(JSON.stringify(PART)), J0(PART.creative).branded_content, J0(PART.creative).list, J0(PART.creative).facebook_branded_content.sponsor_page_id, PART.kind],
  [false, { instagram_boost_post_access_token: "(hidden)", ad_format: 3, testimonial: "Northwind – jouw outlet" }, [{ access_token: "(hidden)" }], "100000000000021", "Partnership ad"]);
ok("hiding leaves the answer from Meta itself untouched", (function () { var o = { a: { my_token: "x" } }; hideSecrets(o); return o.a.my_token; })(), "x");

section("the Settings switches and Pages");
var TEAM = { Markets: "NL, DE, BE, UK, FR", "Creative enhancements": "Off", "Multi-advertiser ads": "On", "Enhance CTA": "On", "Relevant comments": "On", "Text improvements": "Off", "Default Facebook Page": "100000000000025 - Northwind",
  "Facebook Page NL": "100000000000021 - Northwind", "Facebook Page DE": "100000000000022 - Northwind", "Facebook Page FR": "100000000000023 - Northwind", "Facebook Page BE": "100000000000024 - Northwind", "Facebook Page UK": "" };
ok("Settings become the builder's options", [creativeOptions(TEAM), creativeOptions(Object.assign({}, TEAM, { "Creative enhancements": "Meta default", "Text improvements": "on" })).enhancements, creativeOptions({}), creativeOptions(null).multiAds],
  [{ enhancements: "off", multiAds: true, enhanceCta: true, comments: true, textImprove: false, formats: false, pixel: "", app: "" }, "on", { enhancements: "off", multiAds: false, enhanceCta: false, comments: false, textImprove: false, formats: false, pixel: "", app: "" }, false]);
var timg = buildCreative(base, { feed: { hash: "aaa111" } }, creativeOptions(TEAM)), tfs = timg.degrees_of_freedom_spec.creative_features_spec;
ok("the default switches: multi-advertiser ads, Enhance CTA and Relevant comments on; text improvements and every visual change off", [timg.contextual_multi_ads.enroll_status, tfs.enhance_cta.enroll_status, tfs.inline_comment.enroll_status, tfs.text_optimizations.enroll_status, tfs.image_templates.enroll_status, tfs.image_touchups.enroll_status, tfs.text_translation.enroll_status, tfs.product_extensions.enroll_status],
  ["OPT_IN", "OPT_IN", "OPT_IN", "OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT"]);
var ttxt = buildCreative(base, { feed: { hash: "aaa111" } }, creativeOptions(Object.assign({}, TEAM, { "Text improvements": "On", "Multi-advertiser ads": "Off" })));
ok("each switch on its own: text improvements on, multi-advertiser ads off", [ttxt.degrees_of_freedom_spec.creative_features_spec.text_optimizations.enroll_status, ttxt.contextual_multi_ads.enroll_status, ttxt.degrees_of_freedom_spec.creative_features_spec.image_templates.enroll_status], ["OPT_IN", "OPT_OUT", "OPT_OUT"]);
var tdef = buildCreative(base, { feed: { hash: "aaa111" } }, creativeOptions(Object.assign({}, TEAM, { "Creative enhancements": "Meta default" })));
ok("\"Meta default\" still sends no switch at all, whatever the rows say", [Object.keys(tdef.degrees_of_freedom_spec.creative_features_spec), tdef.contextual_multi_ads], [["product_extensions"], undefined]);
var tcat = buildCreative(Object.assign({}, base, { format: "Catalog", productSet: "100000000000061" }), {}, creativeOptions(TEAM)).degrees_of_freedom_spec.creative_features_spec;
var tcar = buildCreative(Object.assign({}, base, { format: "Carousel" }), { cards: [{ hash: "c1" }, { hash: "c2" }], cardRows: [{ title: "a" }, { title: "b" }] }, creativeOptions(TEAM)).degrees_of_freedom_spec.creative_features_spec;
ok("a catalog ad and a carousel get the same switches, as far as they have them", [tcat, [tcar.enhance_cta.enroll_status, tcar.inline_comment.enroll_status, tcar.text_optimizations.enroll_status, tcar.image_templates.enroll_status]],
  [{ text_optimizations: { enroll_status: "OPT_OUT" }, inline_comment: { enroll_status: "OPT_IN" } }, ["OPT_IN", "OPT_IN", "OPT_OUT", "OPT_OUT"]]);
ok("each market's own Page; a market without one, no market or an unknown one takes the default", [marketPage("NL", TEAM), marketPage("de", TEAM), marketPage("FR", TEAM), marketPage("BE", TEAM), marketPage("UK", TEAM), marketPage("", TEAM), marketPage("PL", TEAM), marketPage("NL", {}), marketPage("NL", null)],
  ["100000000000021 - Northwind", "100000000000022 - Northwind", "100000000000023 - Northwind", "100000000000024 - Northwind", "100000000000025 - Northwind", "100000000000025 - Northwind", "100000000000025 - Northwind", "", ""]);
ok("a Page row for a market that isn't in Settings → Markets isn't used", marketPage("NL", { "Facebook Page NL": "100000000000021 - Northwind", "Default Facebook Page": "100000000000025 - Northwind" }), "100000000000025 - Northwind");
var vitems = buildCreative(Object.assign({}, base, { format: "Video", productSet: "100000000000061 - Clearance" }), { feed: { video: "v1", thumbHash: "th1" } }, creativeOptions(TEAM));
var vplain = buildCreative(Object.assign({}, base, { format: "Video", productSet: "" }), { feed: { video: "v1", thumbHash: "th1" } }, creativeOptions(TEAM));
var iplain = buildCreative(Object.assign({}, base, { format: "Single image", productSet: "100000000000061 - Clearance" }), { feed: { hash: "aaa111" } }, creativeOptions(TEAM));
ok("a video with a product set shows catalog items under it; without one it doesn't; a single image never does", [
  [vitems.creative_sourcing_spec, vitems.degrees_of_freedom_spec.creative_features_spec.product_extensions, !!vitems.object_story_spec.video_data],
  [vplain.creative_sourcing_spec, vplain.degrees_of_freedom_spec.creative_features_spec.product_extensions.enroll_status],
  [iplain.creative_sourcing_spec, iplain.degrees_of_freedom_spec.creative_features_spec.product_extensions.enroll_status]],
  [[{ associated_product_set_id: "100000000000061" }, { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" } }, true], [undefined, "OPT_OUT"], [undefined, "OPT_OUT"]]);
var vmap = withMapDefaults(Object.assign({}, base, { format: "Video", adset: "" }), MAP2);
ok("the Ad set map's product set reaches a video row too", [vmap.productSet, withCatalogItems(vmap), withCatalogItems(Object.assign({}, base, { format: "Video" })), withCatalogItems(Object.assign({}, base, { format: "Collection" })), withCatalogItems(Object.assign({}, base, { format: "Carousel", productSet: "100000000000061" }))], ["100000000000061", true, false, true, false]);
ok("Check: a video needs no product set; one from another catalog than the ad set's is refused as on a Collection", [checkAd(Object.assign({}, base, { format: "Video" }), [], LK, MAP).errors, checkAd(Object.assign({}, base, { format: "Video", productSet: "1111111111 - other" }), [], LK, MAP).errors], [[], ["That product set is in another catalog than the ad set's."]]);

section("filling empty cells");
function lset(id, name, campaign, status, account) { return { id: id, label: id + " - " + name, name: name, account: account || ACC, campaign: campaign, status: status }; }
var LIVE = [
  lset("200000000000031", "NL - Broad - WK32", "NL - Prospecting - Sales", "ACTIVE"),
  lset("200000000000032", "NL - Value - WK24", "NL - Prospecting - Value", "ACTIVE"),
  lset("200000000000033", "DE - Broad - WK10", "DE - Prospecting - Sales", "ACTIVE"),
  lset("200000000000034", "DE - Value - WK37", "DE - Prospecting - Value", "ACTIVE"),
  lset("200000000000035", "BE - Broad - WK39", "BE/NL - Prospecting - Sales", "ACTIVE"),
  lset("200000000000036", "UK - Broad - WK39", "GB - Prospecting - Sales", "ACTIVE"),
  lset("200000000000037", "FR - Broad - WK39", "FR - Prospecting - Sales", "ACTIVE"),
  lset("200000000000038", "NL - Reach - WK24", "NL - Awareness", "ACTIVE"),
  lset("200000000000040", "NL - Broad - WK11", "NL - Prospecting - Sales (old)", "CAMPAIGN_PAUSED"),
  lset("200000000000041", "NL - Customers - WK43", "NL - Retention", "ACTIVE"),
  lset("200000000000042", "BE - Broad - WK40", "BE/NL - Prospecting - Sales", "PAUSED"),
  lset("200000000000043", "Promo lookalike", "Old_NL_Prospecting_Promo", "ACTIVE")
];
function picked(account, market, group, list) { var p = pickAdset({ account: account, market: market, group: group }, list || LIVE, MK); return p.adset ? p.adset.id : ""; }
ok("the live ad set whose names have the market code and the group word: NL, DE, BE (campaign first), UK (GB in the name), FR, Awareness", [
  picked(ACC, "NL", "Sales"), picked(ACC, "NL", "Value"), picked(ACC_LABEL, "DE", "sales"), picked(ACC, "DE", "Value"), picked(ACC, "BE", "Sales"), picked(ACC, "UK", "Sales"), picked(ACC, "fr", "Sales"), picked(ACC, "NL", "Awareness")],
  ["200000000000031", "200000000000032", "200000000000033", "200000000000034", "200000000000035", "200000000000036", "200000000000037", "200000000000038"]);
ok("nothing to pick: no such group in the market, Catalog without that word, Other, another ad account, no ad account, no group", [
  picked(ACC, "BE", "Value"), picked(ACC, "NL", "Catalog"), picked(ACC, "NL", "Other"), picked(ACC, "DE", "Awareness"), picked(TESTS, "NL", "Sales"), picked("", "NL", "Sales"), picked(ACC, "NL", "")], ["", "", "", "", "", "", ""]);
var TWO = LIVE.concat([lset("200000000000044", "NL - Broad - WK47", "NL - Prospecting - Sales", "ACTIVE")]);
ok("a second live ad set in the same campaign: the newest; a switched-off one never", [picked(ACC, "NL", "Sales", TWO), picked(ACC, "NL", "Sales", LIVE.filter(function (a) { return a.id !== "200000000000031"; }))], ["200000000000044", ""]);
var AMBIG = LIVE.concat([lset("200000000000045", "NL - Test - Reach", "NL - Awareness test", "ACTIVE")]);
ok("why nothing was picked: no match, a market not in Settings, live ad sets in two campaigns", [pickAdset({ account: ACC, market: "BE", group: "Value" }, LIVE, MK).why, pickAdset({ account: ACC, market: "ES", group: "Sales" }, LIVE, MK).why,
  pickAdset({ account: ACC, market: "NL", group: "Awareness" }, AMBIG, MK), pickAdset({ account: ACC, market: "NL", group: "Other" }, LIVE, MK)],
  ["No live ad set in that ad account has BE and Value in its campaign or ad set name.", "ES isn't in Settings → Markets, so no ad set is picked for it.",
   { adset: null, why: "Live ad sets in 2 campaigns have NL and Awareness in their names (NL - Awareness; NL - Awareness test): pick one." }, { adset: null, why: "" }]);
ok("a pick says where it came from", pickAdset({ account: ACC, market: "NL", group: "Sales" }, LIVE, MK).why, "auto-picked: the live ad set in NL - Prospecting - Sales");

function pset(id, name, n, catalog) { return { id: id, label: id + " - " + name, name: name, catalog: "c", catalogName: catalog, n: n }; }
var SETS = [
  pset("100000000000101", "All items", 189657, "NL catalog"),
  pset("100000000000102", "NL - All products", 2150, "NL catalog"),
  pset("100000000000103", "NL - Jackets", "", "NL catalog"),
  pset("100000000000104", "NL - Coats and Jackets", 142, "NL catalog"),
  pset("100000000000118", "Jackets", 50, "NL catalog"),
  pset("100000000000105", "Dresses", 152, "NL catalog"),
  pset("100000000000106", "NL - Fjord Wear", 88, "NL catalog"),
  pset("100000000000107", "NL - ACME", "", "NL catalog"),
  pset("100000000000108", "Mira & Co", 1785, "NL catalog"),
  pset("100000000000109", "Mira & Co - Men", 1, "NL catalog"),
  pset("100000000000110", "NL - Partner feed", 41000, "Northwind | NL | Partner catalog"),
  pset("100000000000111", "All products", 2146, "DE catalog"),
  pset("100000000000112", "Dresses", 491, "DE catalog"),
  pset("100000000000113", "DE - Fjord Wear", 25, "DE catalog"),
  pset("100000000000114", "UK - Festive Outfits", 711, "UK catalog"),
  pset("100000000000115", "UK - Dresses", "", "UK catalog"),
  pset("100000000000116", "Festive", 500, "Global catalog"),
  pset("100000000000117", "DE - Festive", 300, "Global catalog")
];
var FESTIVE = { market: "NL", format: "Collection", name: "NL - Campaign - BF-FestiveEdit - Collection - WK48", title: "Festive Edit: tot 85% korting",
  url: "https://www.northwind.nl/women/collections/festive", source: "WEEK 48 - Meta Banner - Festive edit", body: "December has a dress code." };
function setFor(ad, st, mapSet) { var r = autoProductSet(Object.assign({}, FESTIVE, ad), SETS, Object.assign({ Markets: "NL, DE, BE, UK, FR" }, st), mapSet); return r ? idOf(r.value) + " " + r.why : ""; }
ok("a market's sets: its own catalogs; a market without one gets the sets not named for another market", [marketSets(SETS, "NL", MK).length, marketSets(SETS, "BE", MK).map(function (s) { return s.name; }), marketSets(SETS, "DE", MK).map(function (s) { return s.id; })],
  [11, ["Festive"], ["100000000000111", "100000000000112", "100000000000113"]]);
ok("what a set's name holds: market codes and generic words left out", [setKey("NL - All products", MK), setKey("All items", MK), setKey("NL - Fjord Wear", MK), setKey("Mira & Co - Retargeting", MK), setKey("NL - Coats and Jackets", [])], ["", "", "fjord wear", "mira co", "nl coats and jackets"]);
ok("a set named in the ad name: a brand, written as one word or two; a two-word brand", [setFor({ name: "NL - NewBrand - FjordWear - Collection - WK47" }), setFor({ name: "NL - Brand - Fjord Wear - Collection" }), setFor({ name: "NL - Brand - MiraCo - Collection - WK47" }), setFor({ market: "DE", name: "DE - NewBrand - FjordWear - Collection" })],
  ["100000000000106 its name is in the ad name", "100000000000106 its name is in the ad name", "100000000000108 its name is in the ad name", "100000000000113 its name is in the ad name"]);
ok("a category word works the same way; the longest name wins; a set without products is skipped", [setFor({ name: "NL - Category - Dresses - Collection" }), setFor({ name: "NL - Category - CoatsAndJackets - Collection" }), setFor({ name: "NL - Brand - ACME - Collection" }), setFor({ market: "UK", name: "UK - Category - Dresses - Collection" })],
  ["100000000000105 its name is in the ad name", "100000000000104 its name is in the ad name", "", ""]);
ok("a market without its own catalog: a market-free set by name, never another market's", [setFor({ market: "BE", name: "BE - Campaign - Festive - Collection" }), setFor({ market: "BE", name: "BE - Campaign - Gifts - Collection" })], ["100000000000116 its name is in the ad name", ""]);
ok("the primary text and the landing page don't count, only the ad name", [setFor({ name: "NL - Campaign - Gifts - Collection", body: "Dresses!", url: "https://www.northwind.nl/dresses" })], [""]);
ok("then the Ad set map's set, then Settings → All products (if the lists have it, with products)", [setFor({}, {}, "100000000000110"), setFor({}, { "All products NL": "100000000000102 - x" }), setFor({}, { "All products NL": "999 - gone" }), setFor({}, { "All products NL": "100000000000103 - empty" }), setFor({})],
  ["100000000000110 the Ad set map", "100000000000102 all products (Settings)", "", "", ""]);
ok("only Collection, Catalog and Video rows get a product set; a market not in Settings, or none, gets nothing", [setFor({ format: "Single image" }, { "All products NL": "100000000000102" }), setFor({ format: "Carousel" }, { "All products NL": "100000000000102" }), setFor({ format: "Catalog" }, { "All products NL": "100000000000102" }), setFor({ format: "Video" }, { "All products NL": "100000000000102" }), setFor({ market: "PL" }), setFor({ market: "" })],
  ["", "", "100000000000102 all products (Settings)", "100000000000102 all products (Settings)", "", ""]);

var FILL_ST = { Markets: "NL, DE, BE, UK, FR", "Facebook Page NL": "100000000000021 - Northwind", "Facebook Page DE": "100000000000022 - Northwind", "Facebook Page UK": "100000000000021 - Northwind", "Default Instagram account": "100000000000031 - @northwind", "All products NL": "100000000000102 - NL - All products" };
var DASH = Object.assign({}, FESTIVE, { key: "auto-601-NL-Sales", launch: "TRUE", status: "Ready", account: ACC, adset: "", group: "Sales", page: "", ig: "", productSet: "" });
var TEST_MAP = [{ account: ACC_LABEL, market: "NL", group: "Sales", adset: "200000000000040 - NL - Broad - WK11", productSet: "100000000000110 - NL - Partner feed" }];
function filled(ad, map, adsets) { var f = autoFill(ad, { adsets: adsets || LIVE, sets: SETS, settings: FILL_ST, map: map || [] }), o = {}; Object.keys(f).forEach(function (k) { o[k] = f[k].value; }); return o; }
ok("a row another tool sent: the live NL Sales ad set, the NL Page, Instagram and the market's all-products set", filled(DASH),
  { adset: "200000000000031 - NL - Broad - WK32", page: "100000000000021 - Northwind", ig: "100000000000031 - @northwind", productSet: "100000000000102 - NL - All products" });
ok("with a row in the Ad set map: the map's ad set comes first, and its product set", [filled(DASH, TEST_MAP).adset, filled(DASH, TEST_MAP).productSet], ["200000000000040 - NL - Broad - WK11", "100000000000110 - NL - Partner feed"]);
ok("two map rows naming different ad sets: no ad set is filled (Check says why)", filled(DASH, TEST_MAP.concat([{ account: ACC, market: "NL", group: "Sales", adset: "200000000000031 - x" }])).adset, undefined);
ok("a map row that puts another account's ad set there is ignored, product set and all", filled(DASH, [{ account: TESTS, market: "NL", group: "Sales", adset: "200000000000031 - x", productSet: "100000000000110 - Partner" }]),
  filled(DASH));
ok("the DE Value row: the DE Page and the live DE Value ad set", [filled(Object.assign({}, DASH, { market: "DE", group: "Value" })).adset, filled(Object.assign({}, DASH, { market: "DE", group: "Value" })).page],
  ["200000000000034 - DE - Value - WK37", "100000000000022 - Northwind"]);
ok("only empty cells: what the row has stays, and a filled row gets nothing", [filled(Object.assign({}, DASH, { adset: "200000000000099 - mine", page: "999999 - p" })), filled(Object.assign({}, DASH, { adset: "1 - a", page: "2 - p", ig: "3 - i", productSet: "4 - s" }))],
  [{ ig: "100000000000031 - @northwind", productSet: "100000000000102 - NL - All products" }, {}]);
ok("never: a row made already, a row without a market, an empty row", [filled(Object.assign({}, DASH, { adId: "300000000000001" })), filled(Object.assign({}, DASH, { market: "" })), filled({ launch: false })], [{}, {}, {}]);
ok("the Log says what came from where, and that the ad set was auto-picked", fillText(autoFill(DASH, { adsets: LIVE, sets: SETS, settings: FILL_ST, map: [] })),
  "Ad set: 200000000000031 - NL - Broad - WK32 (auto-picked: the live ad set in NL - Prospecting - Sales); Facebook Page: 100000000000021 - Northwind (Settings); Instagram account: 100000000000031 - @northwind (Settings); Product set: 100000000000102 - NL - All products (all products (Settings))");

section("the ad account's wording");
var ACCS = [{ id: ACC, label: ACC_LABEL }, { id: TESTS, label: TESTS_LABEL }];
ok("a bare account number becomes the dropdown's \"number - name\"; a number cell and act_ too", [accountLabel(ACC, ACCS), accountLabel(" " + TESTS + " ", ACCS), accountLabel(100000000000011, ACCS), accountLabel("act_" + ACC, ACCS)],
  [ACC_LABEL, TESTS_LABEL, ACC_LABEL, ACC_LABEL]);
ok("a cell that already has a name, an empty cell, an account the lists don't have, no lists: left alone", [accountLabel(ACC_LABEL, ACCS), accountLabel(ACC + " - my own note", ACCS), accountLabel("", ACCS), accountLabel(null, ACCS), accountLabel("100000000000013", ACCS), accountLabel(ACC, []), accountLabel(ACC, null)],
  ["", "", "", "", "", "", ""]);

section("URL parameters, the Carousel and Collection formats, app events");
function tagsOf(url, params) { return buildCreative(Object.assign({}, base, { url: url, params: params }), { feed: { hash: "aaa111" } }).url_tags; }
ok("URL parameters always go to Meta with exactly one leading ?: typed with it, without it, with an &, or carried on the URL itself; none means none", [tagsOf("https://www.northwind.nl/women", "?bg_source=fb&utm_source=fb"), tagsOf("https://www.northwind.nl/women", "bg_source=fb&utm_source=fb"), tagsOf("https://www.northwind.nl/women", "??bg_source=fb"), tagsOf("https://www.northwind.nl/women", "&bg_source=fb"), tagsOf("https://www.northwind.nl/women?bg_source=fb", ""), tagsOf("https://www.northwind.nl/women", "")],
  ["?bg_source=fb&utm_source=fb", "?bg_source=fb&utm_source=fb", "?bg_source=fb", "?bg_source=fb", "?bg_source=fb", undefined]);
var PIXEL = "100000000000041", APP = "100000000000042";
var TEAM2 = Object.assign({}, TEAM, { "Carousel and Collection formats": "On", "Website events pixel": PIXEL, "App events app": APP }), OPT2 = creativeOptions(TEAM2);
ok("the format and tracking settings reach the builder", [OPT2.formats, OPT2.pixel, OPT2.app, creativeOptions(Object.assign({}, TEAM2, { "Carousel and Collection formats": "Off", "App events app": "" })).formats, creativeOptions(Object.assign({}, TEAM2, { "App events app": "" })).app], [true, PIXEL, APP, false, ""]);
var WANT_FORMATS = [{ data_source: ["catalog"], format: "carousel" }, { data_source: ["catalog"], format: "sa_collection" }], WANT_PE = { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" }, customizations: { pe_carousel: { enroll_status: "OPT_IN" } } };
var COLL = Object.assign({}, base, { format: "Collection", productSet: "100000000000061 - Clearance" });
var f1 = buildCreative(COLL, { feed: { hash: "aaa111" } }, OPT2);
ok("a Collection may show its catalog items as a carousel or a collection", [f1.format_transformation_spec, f1.degrees_of_freedom_spec.creative_features_spec.product_extensions, f1.creative_sourcing_spec, !!f1.object_story_spec.link_data], [WANT_FORMATS, WANT_PE, { associated_product_set_id: "100000000000061" }, true]);
var f2 = buildCreative(Object.assign({}, COLL, { story: "x" }), { feed: { hash: "sq1" }, story: { hash: "st1" } }, OPT2);
ok("with a story visual too: any format instead of single image only, the two placement rules stay", [f2.asset_feed_spec.ad_formats, f2.asset_feed_spec.optimization_type, f2.asset_feed_spec.asset_customization_rules.map(function (r) { return r.image_label.name; }), f2.format_transformation_spec, f2.degrees_of_freedom_spec.creative_features_spec.product_extensions.customizations],
  [["AUTOMATIC_FORMAT"], "PLACEMENT", ["vertical", "feed"], WANT_FORMATS, { pe_carousel: { enroll_status: "OPT_IN" } }]);
var f3 = buildCreative(Object.assign({}, base, { format: "Video", productSet: "100000000000061", story: "x" }), { feed: { video: "v1", thumbHash: "t1" }, story: { video: "v2", thumbHash: "t2" } }, OPT2);
var f4 = buildCreative(Object.assign({}, base, { format: "Video", productSet: "", story: "x" }), { feed: { video: "v1", thumbHash: "t1" }, story: { video: "v2", thumbHash: "t2" } }, OPT2);
ok("a video with catalog items the same way; a video without them stays a single video", [[f3.asset_feed_spec.ad_formats, f3.format_transformation_spec, f3.degrees_of_freedom_spec.creative_features_spec.product_extensions], [f4.asset_feed_spec.ad_formats, f4.format_transformation_spec, f4.degrees_of_freedom_spec.creative_features_spec.product_extensions]],
  [[["AUTOMATIC_FORMAT"], WANT_FORMATS, WANT_PE], [["SINGLE_VIDEO"], undefined, { enroll_status: "OPT_OUT" }]]);
var f5 = buildCreative(Object.assign({}, base, { story: "x" }), { feed: { hash: "sq1" }, story: { hash: "st1" } }, OPT2);
var f6 = buildCreative(Object.assign({}, base, { format: "Carousel" }), { cards: [{ hash: "c1" }, { hash: "c2" }], cardRows: [{}, {}] }, OPT2);
var f7 = buildCreative(Object.assign({}, base, { format: "Catalog", productSet: "100000000000061" }), {}, OPT2);
ok("ads without catalog items under them get no catalog formats: single image, carousel (its own formats, below), catalog ad", [[f5.asset_feed_spec.ad_formats, f5.format_transformation_spec, f5.degrees_of_freedom_spec.creative_features_spec.product_extensions], JSON.stringify(f6.format_transformation_spec).indexOf("catalog"), [f7.format_transformation_spec, f7.degrees_of_freedom_spec.creative_features_spec.product_extensions]],
  [[["SINGLE_IMAGE"], undefined, { enroll_status: "OPT_OUT" }], -1, [undefined, undefined]]);
var f8 = buildCreative(Object.assign({}, COLL, { story: "x" }), { feed: { hash: "sq1" }, story: { hash: "st1" } }, creativeOptions(Object.assign({}, TEAM2, { "Carousel and Collection formats": "Off" })));
ok("Settings → Carousel and Collection formats = Off: single image only, catalog items without the extra formats", [f8.asset_feed_spec.ad_formats, f8.format_transformation_spec, f8.degrees_of_freedom_spec.creative_features_spec.product_extensions, f8.creative_sourcing_spec], [["SINGLE_IMAGE"], undefined, { enroll_status: "OPT_IN", action_metadata: { type: "MANUAL" } }, { associated_product_set_id: "100000000000061" }]);
var f9 = buildCreative(COLL, { feed: { hash: "aaa111" } }, creativeOptions(Object.assign({}, TEAM2, { "Creative enhancements": "Meta default" })));
ok("\"Meta default\" for the enhancements leaves the formats as Settings say", [f9.format_transformation_spec, Object.keys(f9.degrees_of_freedom_spec.creative_features_spec), f9.degrees_of_freedom_spec.creative_features_spec.product_extensions], [WANT_FORMATS, ["product_extensions"], WANT_PE]);
ok("the formats travel as JSON text in the form body", J0(formBody(f1).format_transformation_spec), WANT_FORMATS);
var WANT_TRACK = [{ "action.type": ["offsite_conversion"], fb_pixel: [PIXEL] }, { "action.type": ["app_custom_event"], application: [APP] }, { "action.type": ["mobile_app_install"], application: [APP] }];
ok("tracking: website events and app events; only what Settings name", [trackingSpecs(OPT2), trackingSpecs({ app: APP }), trackingSpecs({ pixel: PIXEL }), trackingSpecs({}), trackingSpecs(null)], [WANT_TRACK, WANT_TRACK.slice(1), WANT_TRACK.slice(0, 1), [], []]);
var adT = buildAd(base, "200000000000001", "cr1", { start: "2026-11-23T00:00:00+0100", end: "" }, OPT2), adPlain = buildAd(base, "200000000000001", "cr1", null);
ok("the ad carries the tracking, is still paused and keeps its start date; without settings nothing is added", [adT.tracking_specs, adT.status, adT.ad_schedule_start_time, adT.ad_schedule_end_time, adPlain.tracking_specs, adPlain.status, J0(formBody(adT).tracking_specs).length], [WANT_TRACK, "PAUSED", "2026-11-23T00:00:00+0100", undefined, undefined, "PAUSED", 3]);
var E_FMT = graphErrorText({ error: { message: "Invalid parameter", code: 100, error_data: "{\"blame_field_specs\":[[\"asset_feed_spec\",\"ad_formats\"]]}" } });
var E_PE = graphErrorText({ error: { message: "Invalid parameter", code: 100, error_data: { blame_field_specs: [["degrees_of_freedom_spec", "creative_features_spec", "product_extensions", "customizations"]] } } });
var E_FT = graphErrorText({ error: { message: "(#100) Param format_transformation_spec is not valid", code: 100 } });
var E_TR = graphErrorText({ error: { message: "Invalid parameter", code: 100, error_data: "{\"blame_field_specs\":[[\"tracking_specs\"]]}" } });
ok("when Meta refuses a field it names, the row shows which one", [/\[asset_feed_spec › ad_formats\]/.test(E_FMT), /\[degrees_of_freedom_spec › creative_features_spec › product_extensions › customizations\]/.test(E_PE), /\[tracking_specs\]/.test(E_TR), /\[/.test(E_FT)], [true, true, true, false]);
ok("and the way out: the formats setting for the three format fields, the app setting for tracking, the enhancements setting for the rest", [/Carousel and Collection formats to Off/.test(E_FMT), /Carousel and Collection formats to Off/.test(E_PE), /Carousel and Collection formats to Off/.test(E_FT), /empty Settings → App events app/.test(E_TR), /Creative enhancements/.test(E_PE),
  /Creative enhancements/.test(graphErrorText({ error: { message: "Invalid parameter", code: 100, error_data: "{\"blame_field_specs\":[[\"degrees_of_freedom_spec\",\"creative_features_spec\",\"image_touchups\"]]}" } })), /Creative enhancements/.test(graphErrorText({ error: { message: "Invalid creative_features_spec", code: 100 } })), graphErrorText({ error: { message: "Invalid parameter", code: 100, error_data: "not json" } })],
  [true, true, true, true, false, true, true, "Invalid parameter (code 100)"]);

section("requests from other tools");
var RNOW = Date.parse("2026-11-19T10:10:00.000Z");
function rq(o) { return requestPlan(Object.assign({ id: "req-1", at: "2026-11-19T10:09:30.000Z", by: "Alex", action: "Check", rows: "auto-1-NL-Sales, auto-1-NL-Value", status: "Waiting" }, o), RNOW); }
ok("a waiting request for the rows a tool sent is run, for those rows only", [rq({}), rq({ action: " create ", rows: "auto-1-NL-Sales\nauto-1-NL-Sales;auto-2-DE-Sales", status: "waiting" })],
  [{ todo: "run", action: "check", keys: ["auto-1-NL-Sales", "auto-1-NL-Value"], all: ["auto-1-NL-Sales", "auto-1-NL-Value"], more: false }, { todo: "run", action: "create", keys: ["auto-1-NL-Sales", "auto-2-DE-Sales"], all: ["auto-1-NL-Sales", "auto-2-DE-Sales"], more: false }]);
ok("a Create carrying on runs the rows left; its age counts from its last progress, and running out says why", [rq({ action: "Create", left: "auto-1-NL-Value" }), rq({ action: "Create", left: "auto-1-NL-Value", at: "2026-11-19T09:00:00.000Z" }), rq({ action: "Check", left: "auto-1-NL-Value" }).keys],
  [{ todo: "run", action: "create", keys: ["auto-1-NL-Value"], all: ["auto-1-NL-Sales", "auto-1-NL-Value"], more: true },
   { todo: "expired", why: "Stopped: no new ad for 30 minutes (a video Meta is still processing, or Meta's limit). The rows say why: ask again." }, ["auto-1-NL-Sales", "auto-1-NL-Value"]]);
var TROWS = [{ key: "a", adId: '=HYPERLINK("x","300000000000301")', status: "Created (paused)" }, { key: "b", adId: "", status: "Error" }, { key: "c", adId: "", status: "Waiting for video" }, { key: "d", adId: "300000000000302", status: "Created (paused)" }];
ok("a batch's tally from the Ads tab: made, failed, still open; the rows it didn't name don't count", [requestTally(TROWS, ["a", "b", "c", "x"]), requestTally(TROWS, []), progressText(requestTally(TROWS, ["a", "b", "c"])), progressText({ n: 5, made: 2, failed: 0 })],
  [{ n: 3, made: 1, failed: 1 }, { n: 0, made: 0, failed: 0 }, "Still creating: 1 of 3 created (paused), 1 with errors so far. The rest follows in the next minutes.", "Still creating: 2 of 5 created (paused) so far. The rest follows in the next minutes."]);
ok("a request that is running, done, in error or expired is never run again", ["Running", "Done", "Error", "Expired", "", "whatever"].map(function (s) { return rq({ status: s }).todo; }), ["skip", "skip", "skip", "skip", "skip", "skip"]);
ok("older than half an hour: dropped, so no ad is made long after someone asked; exactly half an hour still runs", [rq({ at: "2026-11-19T09:39:59.000Z" }), rq({ at: "2026-11-19T09:40:00.000Z" }).todo, rq({ at: new Date("2026-11-19T10:05:00Z") }).todo, rq({ at: new Date("2026-11-18T10:05:00Z") }).todo],
  [{ todo: "expired", why: "Not picked up within 30 minutes: ask again." }, "run", "run", "expired"]);
ok("a request the sheet can't read is refused with the reason: no action, no rows, no time", [rq({ action: "Publish" }), rq({ rows: " " }), rq({ at: "" }), rq({ at: "yesterday" }).todo, requestPlan(null, RNOW)],
  [{ todo: "bad", why: "Unknown action: Check or Create." }, { todo: "bad", why: "No Row IDs in the request." }, { todo: "bad", why: "The request has no time, so its age is unknown: ask again." }, "bad", { todo: "skip" }]);
var RROWS = [{ key: "auto-1-NL-Sales" }, { key: " auto-1-NL-Value " }, { key: "auto-2-DE-Sales" }, { key: "" }];
ok("the rows a request names; the menu (no names) takes every row", [rowsAsked(RROWS, ["auto-1-NL-Value", "auto-9"]).length, rowsAsked(RROWS, []).length, rowsAsked(RROWS, null).length], [1, 0, 4]);
ok("what the request's line says afterwards", [checkSummary({ n: 2, bad: 0 }, true), checkSummary({ n: 2, bad: 1 }, true), checkSummary({ n: 0, bad: 0 }, true), checkSummary({ n: 3, bad: 1 }, false), checkSummary({ n: 0, bad: 0 }, false),
  createSummary({ n: 2, made: 2, failed: 0, left: 0 }, true), createSummary({ n: 3, made: 1, failed: 1, left: 1 }, true), createSummary({ n: 0, made: 0, failed: 0, left: 0 }, true), createSummary({ n: 0, made: 0, failed: 0, left: 0 }, false)],
  ["2 of 2 rows are ready.", "1 of 2 rows are ready.", "No ticked row without a Meta ad ID among the rows asked for.", "2 of 3 ticked rows are ready.", "No ticked rows without a Meta ad ID.",
   "2 created (paused).", "1 created (paused), 1 with errors, 1 still to do: run it again.", "No ticked row without a Meta ad ID among the rows asked for.", "No ticked rows without a Meta ad ID."]);

section("Awareness ads (by the campaign's objective): Single image, Video or Carousel, no catalog items, dates by Meta rules");
var AWI = { id: "200000000000038", account: ACC, name: "NL - Reach - WK24", campaign: "NL - Awareness", objective: "OUTCOME_AWARENESS", status: "ACTIVE" };
ok("which ad sets are Awareness: the campaign objective only, never a name or a group word", [
  isAwareness({ objective: "OUTCOME_AWARENESS" }), isAwareness({ objective: "REACH" }), isAwareness({ objective: "BRAND_AWARENESS" }), isAwareness({ objective: " outcome_awareness " }), isAwareness({ objective: "OUTCOME_SALES", name: "NL - Reach" }),
  isAwareness({ name: "NL - Reach - WK24", campaign: "NL - Awareness" }), isAwareness({ account: ACC }), isAwareness(null)],
  [true, true, true, true, false, false, false, false]);
function asched(start, end, asInfo, lk) { return scheduleOf(Object.assign({}, base, { group: "Awareness", start: start, end: end }), asInfo === undefined ? AWI : asInfo, lk || SLK); }
var ON23 = Date.UTC(2026, 10, 22, 23), OFF30 = Date.UTC(2026, 10, 30, 22, 59), H3 = 3 * 3600 * 1000;
ok("both dates: two rules, on at the start and off at the end, each for 3 hours; nothing on the ad", asched("2026-11-23", "2026-11-30"),
  { errors: [], warnings: [], start: "", end: "", note: "Meta rules switch it on 23 Nov 2026 00:00 and off 30 Nov 2026 23:59, Amsterdam time (each within about half an hour).",
    rules: [{ kind: "on", from: ON23, to: ON23 + H3, when: "23 Nov 2026 00:00" }, { kind: "off", from: OFF30, to: OFF30 + H3, when: "30 Nov 2026 23:59" }] });
ok("a start only: the on rule; the ad runs until someone stops it", asched("2026-11-23", ""),
  { errors: [], warnings: [], start: "", end: "", note: "A Meta rule switches it on 23 Nov 2026 00:00, Amsterdam time (within about half an hour).", rules: [{ kind: "on", from: ON23, to: ON23 + H3, when: "23 Nov 2026 00:00" }] });
ok("an end only: the off rule; someone switches it on", [asched("", "2026-11-30").rules, asched("", "2026-11-30").note], [[{ kind: "off", from: OFF30, to: OFF30 + H3, when: "30 Nov 2026 23:59" }], "A Meta rule switches it off 30 Nov 2026 23:59, Amsterdam time (within about half an hour)."]);
ok("a start in the past: no on rule, the row says to switch it on; the end still gets its rule", [asched("2026-11-01", "2026-11-30").warnings, asched("2026-11-01", "2026-11-30").rules.map(function (r) { return r.kind; }), asched("2026-11-01", "").rules, asched("2026-11-01", "").note],
  [["Start date is in the past: switch the ad on in Ads Manager."], ["off"], [], ""]);
var short = asched("2026-11-23 10:00", "2026-11-23 11:00");
ok("a run shorter than 3 hours: the on rule stops at the end, so the two never fight", [short.rules[0].to, short.rules[1].from], [Date.UTC(2026, 10, 23, 10), Date.UTC(2026, 10, 23, 10)]);
ok("summer time: the moment is the ad account's clock", asched("2026-07-03", "", AWI, { zones: SLK.zones, offsetAt: amsOff, now: Date.UTC(2026, 5, 1) }).rules[0].from, Date.UTC(2026, 6, 2, 22));
ok("wrong dates still stop the row", [asched("2026-11-30", "2026-11-23").errors, asched("", "2026-11-01").errors, asched("23-11-2026", "").errors], [["End date must be after the start date."], ["End date is in the past."], ["Start date isn't a date: use 2026-11-20 or 2026-11-20 09:00."]]);
ok("a Traffic campaign takes no dates on its ads either: rules too; a sales campaign keeps its ad dates", [asched("2026-11-23", "", { objective: "OUTCOME_TRAFFIC" }).rules.length, scheduleOf(Object.assign({}, base, { start: "2026-11-23" }), { objective: "OUTCOME_SALES" }, SLK).rules, scheduleOf(Object.assign({}, base, { start: "2026-11-23" }), { objective: "OUTCOME_SALES" }, SLK).start],
  [1, [], "2026-11-23T00:00:00+0100"]);
ok("an ad set the lists don't have (no objective): the dates go on the ad, whatever the row's group says", [asched("2026-11-23", "", null).rules.length, asched("2026-11-23", "", null).start], [0, "2026-11-23T00:00:00+0100"]);
ok("Settings → Awareness dates: Off makes no rule and says what to do by hand", asched("2026-11-23", "2026-11-30", AWI, Object.assign({}, SLK, { ruleDates: false })),
  { errors: [], warnings: [], start: "", end: "", note: "This campaign takes no dates on its ads and Settings → Awareness dates is Off: switch it on 23 Nov 2026 00:00 and off 30 Nov 2026 23:59 (Amsterdam time) in Ads Manager.", rules: [] });
ok("the row's Result ends by saying who switches it on", [pausedText(asched("2026-11-23", "")), pausedText(asched("", "2026-11-30")), pausedText(sched("2026-11-20", "")), pausedText(null)],
  ["Paused until its rule switches it on: check it in Ads Manager before then.", "Paused: check it in Ads Manager, then publish.", "Paused: check it in Ads Manager, then publish.", "Paused: check it in Ads Manager, then publish."]);

var r1 = buildRule({ name: "NL - Campaign - FestiveEdit - Static - WK48" }, "300000000000101", asched("2026-11-23", "2026-11-30").rules[0]);
ok("the on rule: only this ad, only in its window, every half hour, switched on; named after the menu", r1, {
  name: "Ad launcher · on 23 Nov 2026 00:00 · NL - Campaign - FestiveEdit - Static - WK48",
  evaluation_spec: { evaluation_type: "SCHEDULE", filters: [{ field: "ad.id", value: ["300000000000101"], operator: "IN" }, { field: "entity_type", value: "AD", operator: "EQUAL" }, { field: "current_time", value: [ON23 / 1000, (ON23 + H3) / 1000], operator: "IN_RANGE" }, { field: "time_preset", value: "MAXIMUM", operator: "EQUAL" }] },
  execution_spec: { execution_type: "UNPAUSE" }, schedule_spec: { schedule_type: "SEMI_HOURLY" }, status: "ENABLED" });
var r2 = buildRule({ name: "x" }, "300000000000101", asched("2026-11-23", "2026-11-30").rules[1]);
ok("the off rule pauses", [r2.execution_spec, r2.evaluation_spec.filters[2].value, r2.name], [{ execution_type: "PAUSE" }, [OFF30 / 1000, (OFF30 + H3) / 1000], "Ad launcher · off 30 Nov 2026 23:59 · x"]);
ok("a long ad name is cut to 100 characters; the specs go to Meta as JSON", [buildRule({ name: new Array(80).join("ab") }, "1", { kind: "on", from: 0, to: 1000 }).name.length, typeof formBody(r1).evaluation_spec, JSON.parse(formBody(r1).evaluation_spec).filters[0].value, formBody(r1).status],
  [100, "string", ["300000000000101"], "ENABLED"]);

var LKA = Object.assign({}, LK, SLK, { adsets: Object.assign({}, LK.adsets, { "200000000000038": AWI }) });
var AWROW = Object.assign({}, base, { group: "Awareness", adset: "200000000000038 - NL - Reach - WK24", name: "NL - Campaign - FestiveEdit - Static - WK48", start: "2026-11-23" });
var awc = checkAd(AWROW, [], LKA, []);
ok("Check: a static banner in the NL Awareness ad set is fine, and says how it starts", [awc.errors, awc.awareness, checkText(awc), awc.schedule.start], [[], true, "A Meta rule switches it on 23 Nov 2026 00:00, Amsterdam time (within about half an hour).", ""]);
ok("Check: Collection and Catalog are refused in Awareness", [checkAd(Object.assign({}, AWROW, { format: "Collection", productSet: "100000000000061" }), [], LKA, []).errors, checkAd(Object.assign({}, AWROW, { format: "Catalog", productSet: "100000000000061" }), [], LKA, []).errors],
  [["Awareness ads are a Single image, a Video or a Carousel, without catalog items: change the format."], ["Awareness ads are a Single image, a Video or a Carousel, without catalog items: change the format."]]);
ok("Check: a video with a product set in Awareness: the set is left out, no product set check", [checkAd(Object.assign({}, AWROW, { format: "Video", productSet: "1111111111 - other" }), [], LKA, []).errors, checkAd(Object.assign({}, AWROW, { format: "Video", productSet: "1111111111 - other" }), [], LKA, []).warnings],
  [[], ["Awareness ads show no catalog items: the product set is left out."]]);
ok("Check: a carousel of banners in Awareness", checkAd(Object.assign({}, AWROW, { format: "Carousel", feed: "" }), CARDS, LKA, []).errors, []);
var OPTA = Object.assign({}, OPT2, { awareness: true });
var av = buildCreative(Object.assign({}, AWROW, { format: "Video", productSet: "100000000000061", story: "x" }), { feed: { video: "v1", thumbHash: "t1" }, story: { video: "v2", thumbHash: "t2" } }, OPTA);
var ai = buildCreative(AWROW, { feed: { hash: "aaa111" } }, OPTA);
var ac = buildCreative(Object.assign({}, AWROW, { format: "Carousel" }), { cards: [{ hash: "c1" }, { hash: "c2" }], cardRows: [{ title: "Tot 60%", url: "https://www.northwind.nl/merken/fjord-wear" }, { title: "Tot 70%" }] }, OPTA);
ok("the creative: no catalog items on an Awareness video, even with a product set in the row", [av.creative_sourcing_spec, av.format_transformation_spec, av.asset_feed_spec.ad_formats, av.degrees_of_freedom_spec.creative_features_spec.product_extensions],
  [undefined, undefined, ["SINGLE_VIDEO"], { enroll_status: "OPT_OUT" }]);
ok("the creative: a static banner and a carousel as usual, with the card copy per card (a card without its own link goes to the home page)", [ai.creative_sourcing_spec, ai.degrees_of_freedom_spec.creative_features_spec.product_extensions, !!ai.object_story_spec.link_data.image_hash,
  ac.object_story_spec.link_data.child_attachments.map(function (c) { return [c.name, c.link]; }), ac.object_story_spec.link_data.multi_share_end_card],
  [undefined, { enroll_status: "OPT_OUT" }, true, [["Tot 60%", "https://www.northwind.nl/merken/fjord-wear"], ["Tot 70%", "https://www.northwind.nl/"]], false]);
ok("the ad: no ad dates for Awareness", Object.keys(buildAd(AWROW, "200000000000038", "cr1", awc.schedule, OPT2)).filter(function (k) { return /schedule/.test(k); }), []);
ok("a Sales Collection is unchanged by all this", [withCatalogItems(COLL, OPT2), withCatalogItems(COLL, OPTA), buildCreative(COLL, { feed: { hash: "aaa111" } }, OPT2).format_transformation_spec], [true, false, WANT_FORMATS]);

var LIVE_OBJ = LIVE.map(function (a) { return Object.assign({}, a, { objective: /Awareness/.test(a.campaign) ? "OUTCOME_AWARENESS" : "OUTCOME_SALES" }); });
var AWDASH = Object.assign({}, DASH, { key: "auto-601-NL-Awareness", group: "Awareness", format: "Video" });
ok("filling an Awareness video row: the live NL Awareness ad set, the Page, Instagram, but no product set (the lists know its objective)", filled(AWDASH, [], LIVE_OBJ),
  { adset: "200000000000038 - NL - Reach - WK24", page: "100000000000021 - Northwind", ig: "100000000000031 - @northwind" });
ok("…also when the row names its Awareness ad set itself; a Sales video still gets its set; without the objective in the lists it can't tell", [filled(Object.assign({}, AWDASH, { group: "Other", adset: "200000000000038 - NL - Reach - WK24" }), [], LIVE_OBJ).productSet,
  filled(Object.assign({}, AWDASH, { group: "Sales" }), [], LIVE_OBJ).productSet, filled(AWDASH, [], LIVE).productSet], [undefined, "100000000000102 - NL - All products", "100000000000102 - NL - All products"]);

var HL = '=HYPERLINK("https://adsmanager.facebook.com/adsmanager/manage/ads?act=' + ACC + '&selected_ad_ids=300000000000101","300000000000101")';
ok("the Meta ad ID cell, as the sheet writes it or as a plain ID", [adIdCell(HL), adIdCell("300000000000101"), adIdCell(300000000000101), adIdCell(""), adIdCell(null), adIdCell(" ad1015 ")], ["300000000000101", "300000000000101", "300000000000101", "", "", "ad1015"]);
var PLAN = asched("2026-11-23", "2026-11-30").rules;
ok("which rules an ad still misses: by its ID and the kind; a line without a rule ID or of another ad doesn't count", [
  missingRules(PLAN, [], HL).map(function (r) { return r.kind; }),
  missingRules(PLAN, [{ rule: "880000001", adId: "300000000000101", kind: "on" }], HL).map(function (r) { return r.kind; }),
  missingRules(PLAN, [{ rule: "880000001", adId: "300000000000101", kind: "on" }, { rule: "880000002", adId: "300000000000101", kind: "Off" }], "300000000000101"),
  missingRules(PLAN, [{ rule: "", adId: "300000000000101", kind: "on" }, { rule: "880000003", adId: "300000000000102", kind: "off" }], HL).map(function (r) { return r.kind; }),
  missingRules([], [], HL)], [["on", "off"], ["off"], [], ["on", "off"], []]);
var TO = Math.floor((OFF30 + H3) / 1000), DAY = 24 * 3600 * 1000;
var TROWS2 = [{ rule: "880000001", to: TO, deleted: "" }, { rule: "880000002", to: String(TO), deleted: "" }, { rule: "880000003", to: TO, deleted: new Date(0) }, { rule: "", to: TO }, { rule: "880000004", to: TO + 7200, deleted: "" }, { rule: "880000005", to: "", deleted: "" }];
ok("which rules are done: a day after their window, not deleted yet; never a line without a rule ID or a window", rulesToTidy(TROWS2, TO * 1000 + DAY + 1000).map(function (x) { return x.rule; }), ["880000001", "880000002"]);
ok("a day exactly after the window: not yet", rulesToTidy(TROWS2, TO * 1000 + DAY).length, 0);

/* one rule per moment: two ads, NL and DE, switched on at the same moment by two rules an older version made */
var FS_ON = { kind: "on", from: Date.UTC(2026, 10, 29, 23), to: Date.UTC(2026, 10, 30, 2), when: "30 Nov 2026 00:00" }, S0 = FS_ON.from / 1000, S1 = FS_ON.to / 1000;
var FS_ROWS = [{ rule: "880000101", account: ACC, adId: "300000000000201", kind: "on", when: "30 Nov 2026 00:00", from: S0, to: String(S1), deleted: "" },
  { rule: "880000102", account: ACC, adId: '=HYPERLINK("https://adsmanager.facebook.com/x","300000000000202")', kind: "On", when: "30 Nov 2026 00:00", from: String(S0), to: S1, deleted: "" }];
ok("a new ad that starts at the same moment joins the sheet's first rule for it", sharedRule(FS_ROWS, ACC_LABEL, FS_ON), { rule: "880000101", adIds: ["300000000000201"] });
ok("another moment, kind or account, or a deleted rule: no rule to join", [sharedRule(FS_ROWS, ACC, Object.assign({}, FS_ON, { from: FS_ON.from + 1800000 })), sharedRule(FS_ROWS, ACC, Object.assign({}, FS_ON, { kind: "off" })),
  sharedRule(FS_ROWS, "999999999", FS_ON), sharedRule(FS_ROWS.map(function (x) { return Object.assign({}, x, { deleted: new Date(0) }); }), ACC, FS_ON), sharedRule([], ACC, FS_ON)], [null, null, null, null, null]);
var shared = [{ rule: "880000010", account: ACC, adId: "1001", kind: "on", from: S0, to: S1, deleted: "" }, { rule: "880000010", account: ACC, adId: "1002", kind: "on", from: S0, to: S1, deleted: "" }];
ok("a shared rule's ads are every line with its ID", sharedRule(shared, ACC, FS_ON), { rule: "880000010", adIds: ["1001", "1002"] });
var many = buildRule(null, ["300000000000201", "300000000000202"], FS_ON);
ok("one rule, every ad: the filter lists them all and the name counts them", [many.name, many.evaluation_spec.filters[0], many.execution_spec.execution_type],
  ["Ad launcher · on 30 Nov 2026 00:00 · 2 ads", { field: "ad.id", value: ["300000000000201", "300000000000202"], operator: "IN" }, "UNPAUSE"]);
var mg = ruleMerges(FS_ROWS, Date.UTC(2026, 10, 24));
ok("the two rules become one: the first keeps both ads, the second is deleted", mg.map(function (g) { return [g.keep, g.drop, g.adIds, g.account, g.rule.kind, g.rule.from, g.rule.to, g.rule.when]; }),
  [["880000101", ["880000102"], ["300000000000201", "300000000000202"], ACC, "on", FS_ON.from, FS_ON.to, "30 Nov 2026 00:00"]]);
ok("nothing to merge: one rule per moment already, a moment that has passed, or deleted lines", [ruleMerges(shared, 0).length, ruleMerges(FS_ROWS, FS_ON.from).length,
  ruleMerges([FS_ROWS[0], Object.assign({}, FS_ROWS[1], { deleted: new Date(0) })], 0).length], [0, 0, 0]);
ok("Meta's answer for a rule that is gone already", [ruleGone({ code: 100, error_subcode: 33, message: "Unsupported delete request" }), ruleGone({ code: 100, message: "Object with ID '1' does not exist" }), ruleGone({ code: 190 }), ruleGone(null)], [true, true, false, false]);
ok("a rule Meta refuses: the row says the ad is made and how to get the rule", ruleFailText("300000000000101", "on", "Invalid parameter (code 100)."), "Ad 300000000000101 made (paused), but the on rule failed: Invalid parameter (code 100). Tick the row and Create again to make only the missing rule.");
ok("the example ads tab has a Rules column, read with the rules' own settings", [EXAMPLE_COLS[EXAMPLE_COLS.length - 1], RULE_READ_FIELDS], [["rules", "Rules"], "id,name,status,evaluation_spec,execution_spec,schedule_spec"]);

section("the market's home page (Settings → Website) and an Awareness carousel's See more URL");
var hpRow = Object.assign({}, base, { format: "Carousel", market: "NL", url: "https://www.northwind.nl/women/new?orderBy=new&brand=fjord&brand=mira", params: "?utm_source=fb&g_yes" });
var hpMedia = { cards: [{ hash: "c1" }, { hash: "c2" }, { hash: "c3" }], cardRows: [{ title: "Start", url: "https://www.northwind.nl/" }, { title: "Mira", url: "https://www.northwind.nl/brands/mira" }, { title: "End" }] };
var hpAw = buildCreative(hpRow, hpMedia, Object.assign({}, creativeOptions(TEAM), { awareness: true })).object_story_spec.link_data;
var hpSite = buildCreative(hpRow, hpMedia, Object.assign({}, creativeOptions(TEAM), { awareness: true, site: marketSite("NL", { "Website NL": "https://northwind.nl" }) })).object_story_spec.link_data;
var hpSales = buildCreative(hpRow, hpMedia, Object.assign({}, creativeOptions(TEAM), { site: "https://northwind.nl/" })).object_story_spec.link_data;
ok("Awareness without a Website setting: See more URL and its button go to the row's own site; each card keeps its own link, a card without one goes there too", [hpAw.link, hpAw.call_to_action.value.link, hpAw.child_attachments.map(function (c) { return c.link; })],
  ["https://www.northwind.nl/", "https://www.northwind.nl/", ["https://www.northwind.nl/", "https://www.northwind.nl/brands/mira", "https://www.northwind.nl/"]]);
ok("Awareness with Settings → Website NL: that home page", [hpSite.link, hpSite.call_to_action.value.link, hpSite.child_attachments.map(function (c) { return c.link; })],
  ["https://northwind.nl/", "https://northwind.nl/", ["https://www.northwind.nl/", "https://www.northwind.nl/brands/mira", "https://northwind.nl/"]]);
ok("a Sales carousel still uses the row's page", [hpSales.link, hpSales.child_attachments[2].link], ["https://www.northwind.nl/women/new?orderBy=new&brand=fjord&brand=mira", "https://www.northwind.nl/women/new"]);
ok("Settings → Website {market}: an https address, a bare host gets its \"/\"; anything else is no site", [marketSite("nl", { "Website NL": " https://northwind.nl " }), marketSite("NL", { "Website NL": "https://www.northwind.nl/home" }), marketSite("NL", { "Website NL": "northwind.nl" }),
  marketSite("NL", { "Website NL": "http://northwind.nl" }), marketSite("DE", { "Website NL": "https://northwind.nl" }), marketSite("", { "Website NL": "https://northwind.nl" }), marketSite("NL", null)],
  ["https://northwind.nl/", "https://www.northwind.nl/home", "", "", "", "", ""]);
ok("the home page: the market's Website setting first, else the row's own site", [homePage({ url: "https://www.northwind.de/women/new?x=1", market: "DE" }), homePage({ url: "https://www.northwind.co.uk/women", market: "UK" }, ""), homePage({ url: "", market: "FR" }, marketSite("FR", { "Website FR": "https://www.northwind.fr" })),
  homePage({ url: "https://www.northwind.nl/x" }, "https://shop.northwind.nl/"), homePage({ url: "", market: "" })],
  ["https://www.northwind.de/", "https://www.northwind.co.uk/", "https://www.northwind.fr/", "https://shop.northwind.nl/", ""]);
ok("the ad's conversion domain falls back to the market's Website setting when the row has no link (a catalog ad)", [buildAd({ name: "x", url: "" }, "1", "2", null, { site: "https://www.northwind.be/" }).conversion_domain, buildAd({ name: "x", url: "https://northwind.nl/a" }, "1", "2", null, { site: "https://www.northwind.be/" }).conversion_domain, buildAd({ name: "x", url: "" }, "1", "2", null).conversion_domain],
  ["northwind.be", "northwind.nl", undefined]);

section("GIFs are videos for Meta");
ok("video files and GIFs go up as videos; stills don't", [videoMime("video/mp4"), videoMime("video/quicktime"), videoMime("image/gif"), videoMime("IMAGE/GIF"), videoMime("image/png"), videoMime("image/jpeg"), videoMime("")], [true, true, true, true, false, false, false]);

section("carousels keep their own first and last cards");
var kc = buildCreative(Object.assign({}, base, { format: "Carousel" }), { cards: [{ hash: "c1" }, { hash: "c2" }, { hash: "c3" }], cardRows: [{ title: "Start" }, { title: "Fjord" }, { title: "End" }] }, creativeOptions(TEAM)), kfs = kc.degrees_of_freedom_spec.creative_features_spec;
ok("fixed order, no Meta end card, and no forced card count on phones (Meta refuses it outside Stories-only ad sets)", [kc.object_story_spec.link_data.multi_share_optimized, kc.object_story_spec.link_data.multi_share_end_card, kc.portrait_customizations, kc.object_story_spec.link_data.child_attachments.map(function (c) { return c.name; })],
  [false, false, undefined, ["Start", "Fjord", "End"]]);
ok("Meta may not add a profile card, reorder the cards, make a video or descriptions from them, or show products", ["profile_card", "media_order", "carousel_to_video", "description_automation", "product_browsing", "image_touchups"].map(function (k) { return kfs[k].enroll_status; }),
  ["OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT", "OPT_OUT"]);
ok("Enhance CTA and Relevant comments still follow Settings; a single image doesn't get the carousel switches", [kfs.enhance_cta.enroll_status, kfs.inline_comment.enroll_status, buildCreative(base, { feed: { hash: "aaa111" } }, creativeOptions(TEAM)).degrees_of_freedom_spec.creative_features_spec.profile_card, buildCreative(base, { feed: { hash: "aaa111" } }, creativeOptions(TEAM)).portrait_customizations],
  ["OPT_IN", "OPT_IN", undefined, undefined]);
ok("a carousel's Format display options: Single media, Carousel, Collection; the Settings row turns them off", [f6.format_transformation_spec, kc.format_transformation_spec],
  [[{ data_source: ["manual_uploads"], format: "single_media" }, { data_source: ["manual_uploads"], format: "sa_collection" }, { data_source: ["manual_uploads"], format: "photo_collage" }, { data_source: ["none"], format: "video_slideshow" }], undefined]);
