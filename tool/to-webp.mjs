// Derives the WebP rendition of the material set from the PNG sources.
//
//     <kind>/png/<path>.png  ->  <kind>/webp/<path>.webp
//
// The two directories differ only in the first segment, which is what makes
// "the PNG is the source, the WebP is what pages use" a property of the tree
// rather than a convention someone has to remember.
//
// ## Two profiles
//
// Diagrams are line art over large flat areas: text and thin strokes degrade
// fast, and ringing around Chinese glyphs is very visible, so they keep their
// pixels and a high quality. Captures get a width cap and lower quality — the
// extra pixels are invisible at display size and cost real bytes.
//
// ## Usage
//
//     pnpm add -D sharp          # once, in this repository
//     node tool/to-webp.mjs [--overwrite] [--dry-run]
//
// `sharp` is the only dependency and it is resolved from this repository.

import { readdirSync, statSync, existsSync, mkdirSync, writeFileSync, statSync as stat } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, basename, join, relative, sep } from 'node:path'

const ROOT = 'luminous'

/** Line art keeps every pixel and a high quality; captures are capped. */
const PROFILES = {
  diagram: { maxWidth: 4000, quality: 92, note: 'line art' },
  screenshots: { maxWidth: 1000, quality: 80, note: 'ui' },
  slide: { maxWidth: 1920, quality: 86, note: 'slide' },
  collage: { maxWidth: 1600, quality: 84, note: 'collage' },
  ops: { maxWidth: 1600, quality: 84, note: 'ops capture' },
  manual: { maxWidth: 1600, quality: 84, note: 'manual figure' },
  // Devlog screen recordings of past builds: 1080x2400 phone captures, kept at
  // native width because the text is the content and readers zoom in to read it.
  history: { maxWidth: 1080, quality: 82, note: 'devlog capture' },
}

const DEFAULT_PROFILE = { maxWidth: 1600, quality: 84, note: 'default' }

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else yield path
  }
}

function profileFor(kind) {
  return PROFILES[kind] ?? DEFAULT_PROFILE
}

async function main() {
  const overwrite = process.argv.includes('--overwrite')
  const dryRun = process.argv.includes('--dry-run')

  // Every source-form directory, wherever it sits. Its sibling `webp/` is the
  // target, so the tree keeps whatever depth it already has: `collage/png`
  // mirrors to `collage/webp`, and `diagram/data/png` mirrors to
  // `diagram/data/webp`. Hard-coding `<kind>/png` would silently skip the
  // themed subtrees.
  //
  // `jpg` is a source form too: the slide deck is natively JPEG, so that is what
  // `slide/jpg/` holds. The rule is "the authored raster is the source", not
  // "the source must be PNG".
  const SOURCE_DIRS = new Set(['png', 'jpg'])
  const pngDirs = []
  for (const kindEntry of readdirSync(ROOT, { withFileTypes: true })) {
    if (!kindEntry.isDirectory()) continue
    for (const dir of walkDirectories(join(ROOT, kindEntry.name))) {
      if (SOURCE_DIRS.has(basename(dir))) pngDirs.push({ kind: kindEntry.name, dir })
    }
  }

  const jobs = []
  let skipped = 0

  for (const { kind, dir } of pngDirs) {
    // The `webp/` sibling of this `png/` directory, at the same depth.
    const webpRoot = join(dirname(dir), 'webp')
    for (const file of walk(dir)) {
      const ext = extname(file).toLowerCase()
      if (ext !== '.png' && ext !== '.jpg' && ext !== '.jpeg') continue
      const rel = relative(dir, file)
      const target = join(webpRoot, rel.replace(/\.(png|jpe?g)$/i, '.webp'))
      if (!overwrite && existsSync(target) && stat(target).mtimeMs > stat(file).mtimeMs) {
        skipped += 1
        continue
      }
      jobs.push({ src: file, dst: target, ...profileFor(kind) })
    }
  }

  if (jobs.length === 0) {
    console.log(`nothing to do: ${skipped} already up to date`)
    return
  }

  if (dryRun) {
    for (const job of jobs) console.log(`${job.src} -> ${job.dst}`)
    console.log(`${jobs.length} to convert, ${skipped} up to date`)
    return
  }

  const require = createRequire(import.meta.url)
  const sharp = require('sharp')

  let before = 0
  let after = 0
  let ok = 0
  let failed = 0

  for (const job of jobs) {
    try {
      mkdirSync(dirname(job.dst), { recursive: true })
      const buf = await sharp(job.src)
        .resize({ width: job.maxWidth, withoutEnlargement: true })
        .webp({ quality: job.quality, effort: 6 })
        .toBuffer()
      writeFileSync(job.dst, buf)
      before += stat(job.src).size
      after += buf.length
      ok += 1
    } catch (error) {
      failed += 1
      if (failed <= 5) {
        console.error(`FAIL ${basename(job.src)}: ${String(error).slice(0, 120)}`)
      }
    }
  }

  const mb = (n) => (n / 1048576).toFixed(1)
  console.log(`${ok} converted, ${failed} failed: ${mb(before)} MB -> ${mb(after)} MB`)
  if (skipped > 0) console.log(`${skipped} up to date`)
}

function* walkDirectories(dir) {
  yield dir
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) yield* walkDirectories(join(dir, entry.name))
  }
}

await main()
