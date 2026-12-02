# What the sheet sends to Meta

Marketing API `v26.0` (Settings → API version), host `graph.facebook.com` (video uploads: `graph-video.facebook.com`). Pure builders are in `Builders.gs` (`buildCreative`, `placementFeed`, `featureSpec`, `buildAd`, `buildRule`); IO is in `Code.gs` (`graph`, the image, video and thumbnail upload helpers, the rule maker).

## Every call the sheet makes

The complete list of **writes** (pinned by `flow_linked_test.js`):
- `POST act_{acc}/adimages`
- `POST act_{acc}/advideos`
- `POST act_{acc}/adcreatives`
- `POST act_{acc}/ads`
- `POST act_{acc}/adrules_library`
- `POST {rule id}`: adds ads to one of its own rules
- `DELETE {rule id}`: only rules recorded in its Rules tab

**Reads:**
- `me`, `me/adaccounts`, `act_{acc}/adsets`, `me/accounts`;
- `{business}/owned_product_catalogs`, `{catalog}/product_sets`;
- video status and thumbnails;
- `{adset}/ads`, to find an ad that a stopped run already made;
- the example reader's `GET {ad}` and `{ad}/adrules_governed`.

`/adcreatives`, `/ads` and new rules carry an `X-Client-Idempotent-Key`, so a retried call can't make a second creative or ad. Transient errors (codes 1, 2, 4, 17, 613, 80004, or `is_transient`) are retried once after 4 s. Rate-limit codes (4, 17, 613, 80000–80014) put the row in `Waiting (Meta limit)`.

## Media

- **Images:** the Drive file's bytes (base64) go to `/adimages`. Png, jpg, gif and webp up to 30 MB. Each upload is cached per Drive file × ad account in Uploads, so two rows using the same banner in one account share one upload.
- **Videos:** the Drive file goes to `/advideos` (multipart) on graph-video, up to 45 MB.
  - The run waits up to 90 s for `video_status: ready`; after that the row goes to "Waiting for video".
  - The thumbnail (Meta's preferred frame) is downloaded and re-uploaded as an ad image.
- **GIFs** go up as videos in Video rows and in carousel and collection cards. In a Single image row, a GIF stays an image.
- **Access:** the person running Create (or whoever switched the timer on) must be able to open the Drive file.

## The creative, per format (`buildCreative`)

Every format has:
- `name` (100 characters at most);
- `url_tags` = `"?" + parameters`, with exactly one "?". The ad's link itself stays clean. Teams often paste parameters with the leading "?", and the sheet accepts both forms;
- `object_story_spec` with `page_id` and `instagram_user_id` (no `actor_id`; this works without the `instagram_basic` permission);
- the call to action from the row (default SHOP_NOW).

| Format | Shape |
|---|---|
| Single image | Feed only: `link_data {link, image_hash, message, name, description, call_to_action}`. With a story visual: `asset_feed_spec` (below). `product_extensions` OPT_OUT. Never catalog items |
| Video | `video_data {video_id, image_hash (thumbnail), message, title, link_description, call_to_action}`, or `asset_feed_spec` with a story video. Catalog items only when the row (or map) gives a product set and the ad set isn't awareness |
| Collection | An image **or video** as above, **plus catalog items under it**: `creative_sourcing_spec.associated_product_set_id`, and `product_extensions {enroll_status: OPT_IN, action_metadata: {type: MANUAL}, customizations: {pe_carousel: OPT_IN}}`. While Settings → Carousel and Collection formats is On, also `format_transformation_spec` `[{data_source:["catalog"], format:"carousel"}, {data_source:["catalog"], format:"sa_collection"}]` and `ad_formats ["AUTOMATIC_FORMAT"]`. Never an Instant Experience |
| Carousel | `link_data {link: See more URL, message, child_attachments: [{link, name, description, image_hash or video_id + image_hash, call_to_action}], multi_share_optimized: false, multi_share_end_card: false}`. With formats On, `format_transformation_spec` = manual_uploads single_media, sa_collection, photo_collage, and none video_slideshow. **No `portrait_customizations`.** An awareness carousel's See more URL, and any card without its own link, is the market's home page |
| Catalog | `product_set_id` + `template_data {message, name (default "{{product.name}}"), link?, description?, call_to_action, multi_share_end_card: false}`. Needs an ad set that promotes a catalog or product set |

**Feed + story in one ad** (`placementFeed`): `asset_feed_spec` with `optimization_type: PLACEMENT`, one body, title, link and description, two labelled media ("feed", "vertical") and two rules:
1. **Priority 1:** the 9:16 visual in Facebook story and reels, Instagram story, reels and ig_search, and Audience Network classic. Videos also get facebook_reels_overlay and rewarded_video.
2. **Priority 2:** `customization_spec: {}`, the catch-all that takes the feed visual everywhere else. This is how Ads Manager stores a feed + story ad.

**Switches** (`degrees_of_freedom_spec.creative_features_spec`):
- With "Creative enhancements: Off", every visual Advantage+ feature is OPT_OUT:
  - images: image_templates, image_touchups, image_uncrop, image_animation, image_brightness_and_contrast, image_background_gen, add_text_overlay, creative_stickers, reveal_details_over_time, text_translation, image_text_translation;
  - videos: video_auto_crop, video_uncrop, video_filtering, translate_voiceover;
  - carousels also: carousel_to_video, description_automation, profile_card, media_order, product_browsing.
- Three features follow their own Settings rows instead: `enhance_cta` (Enhance CTA), `inline_comment` (Relevant comments) and `text_optimizations` (Text improvements).
- `contextual_multi_ads` follows "Multi-advertiser ads".
- "Meta default" sends none of these.

## The ad (`buildAd`)

`{name (400 characters), adset_id, creative: {creative_id}, status: "PAUSED", conversion_domain, tracking_specs, ad_schedule_start_time?, ad_schedule_end_time?}`

- **`conversion_domain`:** the URL's host without www, else the market's Website host.
- **`tracking_specs`:** `offsite_conversion` with the pixel, plus `app_custom_event` and `mobile_app_install` with the app when Settings has one. In Ads Manager these show as Tracking → Website events + App events.
- **Dates:** like `"2026-11-23T00:00:00+0100"`, in the ad account's time zone, and only for sales and app ad sets.

## Awareness dates = Meta automated rules (`buildRule`)

Meta takes ad dates only for sales and app campaigns. Many teams schedule awareness ads with automated rules instead. For an awareness ad set (objective OUTCOME_AWARENESS, BRAND_AWARENESS or REACH) with Settings → Awareness dates = Rules, the sheet sends:

`POST act_{acc}/adrules_library` with:
- `name`: like "Ad launcher · on 30 Nov 2026 00:00 · 3 ads", 100 characters at most;
- `evaluation_spec`: `{evaluation_type: SCHEDULE, filters: [ad.id IN [ids], entity_type = AD, current_time IN_RANGE [from, to] (epoch s), time_preset = MAXIMUM]}`;
- `execution_spec`: `{execution_type: UNPAUSE | PAUSE}`;
- `schedule_spec`: `{schedule_type: SEMI_HOURLY}`;
- `status`: ENABLED.

How the rules behave:
- **Window:** 3 hours after the moment. An "on" window stops at the ad's end if the run is shorter. Because of the window, a later manual pause sticks and the two rules never fight.
- **One rule per moment:** ads in the same account that switch at the same moment share one rule. A new ad joins it with `POST {rule id}` and the full ad.id list. A rule that Meta no longer has (error 100/33) is marked deleted and a new one is made.
- **Tidy:** a day after a rule's window, the sheet deletes the rule, at every Create and once a day from the timer. An account holds 250 rules at most, switched-off ones included.
- **A refused rule** leaves the ad made and paused. The row says so; Create again makes only the missing rule.
- **Ownership:** rules belong to the token's user. They may stop if that user loses access.
- **Other rules:** someone's hand-made rule ("turn on from date X", with no end) keeps re-enabling its ads every half hour, so a manual pause won't stick. If ads switch back on unexpectedly, look for such rules (the example reader shows `adrules_governed`).

## Reading the team's own ads first

**Read example ads from Meta…** copies an ad's fields into the Ad examples tab. That covers the ad, the creative (asset_feed_spec, product_extensions, degrees_of_freedom_spec, format_transformation_spec), the canvas if any, and the rules that govern it. It writes nothing to Meta and hides any token-like value. Use it before changing a default: real ads often differ from Meta's docs. For example:
- every sales ad may carry catalog items (so "Collection" is the right default);
- `conversion_domain` may be empty on hand-made ads;
- some ads use `media_sourcing_spec` "multi_media" instead of placement rules. That shape is undocumented for writes, so don't copy it.

## Partnership ads: not built

A partnership (creator) ad has no `object_story_spec`. It uses:
- `source_instagram_media_id`, with the creator as actor;
- `branded_content {instagram_boost_post_access_token: <creator's ad code>, ad_format, testimonial}`;
- the sponsor fields (`facebook_branded_content.sponsor_page_id`, `instagram_branded_content.sponsor_id`).

The ad code is a secret: never print, store or log it. Building this needs its own research and the user's go; until then, partnership ads are made by hand in Ads Manager.
