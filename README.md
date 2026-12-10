# assets

Static images that pages elsewhere reference — screenshots, diagrams, slides,
manual figures. Nothing here is built; every file is served as committed.

## Layout

```
<product>/
├── screenshot/    the app generator's output, <platform>/<module>/
├── collage/       one image that tells one story
├── slide/         the roadshow deck, one image per slide
├── diagram/       drawio diagrams, grouped by theme
├── manual/        manual figures, one directory per module
├── history/       how the app looked at each stage (devlog material)
└── ops/           operational captures (monitoring, traces, alerts, …)
```

Most kinds hold a source subtree and a `webp/` subtree with identical paths:

```
<kind>/png/<path>.png      the source        (slide uses `jpg/`)
<kind>/webp/<path>.webp    what pages use
```

The source subtree is committed because it is the authored raster and the thing
`webp/` is derived from; `webp/` is committed because it is what ships.

The source is PNG *except for `slide/jpg/` and `collage/jpg/`*, which keep the native JPEG.
The rule is "the authored raster is the source", not "the source must be PNG":
the deck was exported as JPEG and carries no layer or transparency a PNG would
preserve, so wrapping it in PNG multiplied 36 MB into 185 MB for no gain.

## diagram

Diagrams are the one kind with a third axis: the `.drawio` source is kept beside
its render, so the diagram stays editable instead of decaying into a bitmap.

```
diagram/<theme>/drawio/<name>.drawio    editable source
diagram/<theme>/png/<name>.png          its render
diagram/<theme>/webp/<name>.webp        the render, for pages
```

**drawio-related files live only here.** That means the `.drawio`, its
`.预览.png` / `.drawio.png` render, and nothing else. No diagram output appears
under `slide/`, `collage/`, `ops/`, or `manual/`, and `diagram/` contains no
screenshot. `.svg` is not kept: the source plus a raster render covers both
"edit it" and "show it".

Themes, and what each holds:

| theme | what it covers |
| --- | --- |
| `architecture` | deployable shape: services, layers, topology, orchestration |
| `data` | schema and graph: ER, dual graph, graph vs chunks |
| `retrieval` | how an answer is assembled and traced |
| `delivery` | the surfaces a user sees, and the journey across them |
| `assistant` | the assistant's orchestration, tools and permissions |
| `engineering` | contracts, proposals, error taxonomy, reminder delivery |
| `product` | product boundary, and the defect-to-innovation argument |
| `ops` | observability and the login/access path |

## og

`luminous/og/og.png` is the site's social preview card (1200x630). It is the
one image here with no `webp/` sibling: every card crawler reads PNG or JPEG
and none of them accept WebP, so the PNG *is* the delivered file rather than a
source for one.

The site references it by jsDelivr URL like every other file here; there is no
copy in the site repository.

## history

How the app looked at each stage, for the devlog on the site. Unlike `screenshots/`
— which the app's own generator exports per module and always reflects the current
build — this is a frozen record: the directories are **eras**, not modules, and a
file is added or deleted, never moved.

```
history/<era>/jpg/<screen>.jpg      the phone capture as taken
history/<era>/webp/<screen>.webp    what the page shows
```

Eras, in the order they happened:

| era | when | what it is |
| --- | --- | --- |
| `predecessor` | 2025-12 – 2026-01 | the uni-app + Vue 3 HealthAssistant, before any repository existed |
| `first-flutter` | 2026-03 | the rewrite in Flutter, torn down and restarted more than once |
| `getx` | 2026-04 – 2026-05 | GetX state, cache, i18n, the AI 解读 panel and the OCR result list |

The date is not in the path or the filename because an era is already a date range;
`history/getx/home.webp` reads as "the home screen of the GetX era", which is the
only thing a reader asks of it. Screens that repeat across eras (`home`, `mine`)
collide in neither path nor meaning.

The sources are native phone JPEGs at 1080x2400, so they live under `jpg/` rather
than `png/` — same rule as `slide/` and `collage/`, the authored raster is the
source. `history` has its own `to-webp` profile (native 1080 width, quality 82)
because the text in a phone screenshot is the content, and the shared default
would stretch 1080 up to 1600 for nothing.

## Naming

- Lowercase, kebab-case, English. Chinese names exist in the source material but
  would need percent-encoding in a URL and break shell workflows.
- The directory expresses the level; the filename only names the thing. A
  module's own root screen is `index`; a diagram is `system-architecture`, not
  `architecture-system-architecture`.
- No numeric prefix for sort order. Slide order is the only place a number is
  the name, because a slide's position *is* its identity.
- Paths are permanent. Pages reference these URLs, so a file is added or deleted,
  never moved.

## Adding material

```
pnpm install                    # sharp, once
node tool/import-material.mjs   # copy from the source tree (one-off, idempotent)
node tool/to-webp.mjs           # derive webp/ from png/
```

`to-webp.mjs` mirrors every `png/` directory to its sibling `webp/`, at whatever
depth it sits, so a new theme or module needs no change to the script. It skips
files whose WebP is already newer than the PNG; `--overwrite` forces a pass and
`--dry-run` prints the plan.

Encoding is per kind, because the material is not uniform: diagrams are line art
and keep their pixels at quality 92, while screenshots and slides are capped in
width and encoded lower — the extra pixels are invisible at display size.
