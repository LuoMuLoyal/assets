# assets

Static images that pages elsewhere reference — screenshots, figures, promo art.
Nothing here is built; every file is served as committed.

## Layout

```
<product>/<kind>/<rendition>/<module>/<platform>/<frame>.webp
```

`luminous/screenshots/webp/medicine/phone/` reads as: the Luminous app's
screenshots, WebP rendition, the medicine module, the phone frame. The path
names the image; the filename only names the page inside it.

- **module** — the feature the screen belongs to (`today`, `record`, `medicine`,
  `review`, `mine`, `settings`, `assistant`, …).
- **platform** — `phone` or `desktop`. The same page at both sizes sits side by
  side, which is what makes the comparison reviewable.
- **frame** — no suffix is the first screen, `-scrolled` is the page after a
  scroll, and `long/` is the whole page.
- A module's own root screen is `index`.

## Renditions

`png/` (the generator's output) stays out of this repository: it is ~4x the
weight and serves no page. Only `webp/` is committed, at width 1000 and quality
80.

Regenerate an added or changed capture with the Luminous tool:

```powershell
cd ../../Luminous
$env:SHARP_PATH = 'D:/path/to/sharp'
dart run tool/to_webp.dart --src outputs/screenshots/png --dst outputs/screenshots/webp
```

Then copy `outputs/screenshots/webp/` into `luminous/screenshots/`.

## Why a separate repository

The site and app repositories are checked out on every CI run; image history
there would be paid for on every clone forever. Here it costs one checkout of
the images' own repository, and only when someone actually needs the images.

## Rules

- Paths are permanent. Pages reference these URLs, so moving a file breaks
  them; add and delete rather than reorganise.
- Filenames are lowercase kebab-case, with no ordering prefix and no repeated
  module name.
- Nothing here is generated at build time, and nothing here is an input to a
  build. If a file is only useful to a generator, it does not belong here.
