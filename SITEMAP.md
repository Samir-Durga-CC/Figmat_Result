# Airolam Website — Sitemap

Figma file: `mCgliqKAfeWfnM91gCCvRs` ("Airolam (Copy)")

Each leaf folder contains a `page.json` with the Figma `nodeId` and direct link
for that page/frame — use these to drive per-page exports via the Figma connector.

```
01-Home/
  desktop/            -> Home                              (16:1180)
  responsive/         -> Home - res                         (522:412)

02-About-Us/
  desktop/            -> About us                           (873:351)
  responsive/         -> About us- res                      (873:849)

03-Product-Detail/
  desktop/            -> Product detail                     (592:1487)
  responsive/         -> Product detail - ref                (639:342)

04-Product-Categories/
  Compact/
    desktop/          -> Product Category - Compact          (1883:13406)
    responsive/       -> Product Category - Compact - res     (2149:11475)
    sub-categories/   -> Compact - Sub category pages         (2446:5366)
                         [Shower Panels, Anti-Fingerprint, Colour Core,
                          Exterior, Standard, Chemical Resistant]
  HPL/
    desktop/          -> Product Category - HPL              (1883:13943)
    sub-categories/   -> HPL - Sub category pages             (2348:9246)
                         [Anti-Fingerprint, Standard, Color Core, Fire
                          Retardant, Chalk Grade, Chemical Resistant,
                          Customize, Metal (x2), Postforming]
  Edge-Bands/
    desktop/          -> Product Category - Edge Bands        (1883:14393)

05-Applications/            (parent frame: applications pages -- 1883:18870)
  Residential/         -> 1022:2797
  Commercial/           -> 1883:19344
  Hospitality/          -> 1883:19839
  Office/               -> 1883:20112
  Kitchens/             -> 1883:20384
  Wardrobes/            -> 1883:20656
  Furniture/            -> 1883:20926
  Labs/                 -> 1883:21198
  Washroom-Cubicles/    -> 1883:21468
  responsive/           -> Application - res    (1883:19076)

06-Certifications/
  desktop/             -> Certificate page       (1738:5922)
  responsive/           -> Certificate page - res  (1738:5665)

07-Resources/
  desktop/              -> Resources              (2117:7238)
  responsive/            -> Resources _res          (2117:7419)
  legacy-draft/          -> Resources page (possible duplicate/outdated) (1357:4067)

08-Contact-Us/
  desktop/              -> Contact Us              (1883:15000)
  responsive/            -> Contact Us (responsive)  (1883:15201)
```

## Excluded from sitemap (not standalone pages)
Header, footer, logo, nav "copy" links, banners/mobile banners, hero image
rectangles, testimonial/gallery card groups, component-set card templates
(e.g. "Frame 1321316031/32/33"), color swatches, fevicon, popup form,
texture image sheets for slider/popup, Vietnam map marker.
