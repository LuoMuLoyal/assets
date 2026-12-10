// Builds the history collages: one row of phone screenshots per era.
//
//     luminous/history/jpg/<era>/<screen>.jpg   the individual capture
//     luminous/history/collage/png/<name>.png   the strip, transparent gaps
//
// ## Why strips, not a grid
//
// These captures are 1080x2400 portrait. Four of them stacked as Markdown images
// take roughly six thousand pixels of vertical space in a post, which is more
// scrolling than reading. Side by side, the same four occupy the height of one
// phone. Nothing is lost: the collage answers "what did it look like", and a
// reader who wants the pixels back opens the full-size file.
//
// ## Why PNG, not JPEG
//
// The gaps between screens are transparent so the strip sits on the post
// background in both the light and the dark theme. JPEG cannot carry alpha.
// `to-webp.mjs` derives the delivered `.webp` from here like every other kind.
//
// ## Usage
//
//     node tool/build-history-collage.mjs [--dry-run]
//
// `sharp` is resolved from this repository.

import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const ROOT = 'luminous/history'
const OUT = join(ROOT, 'collage', 'png')

/** Width of one screen in the strip. Four of them land just under 1080px. */
const CELL = 250
/** Transparent gutter between screens. */
const GAP = 12

/**
 * Each entry names the strip and the screens it holds, in order. The screens
 * come from different eras on purpose — the point of a strip is a comparison.
 * Names carry no number: the order is the array, not the filename.
 */
const STRIPS = [
  {
    name: 'predecessor',
    from: 'predecessor',
    screens: ['home', 'medicine', 'safety', 'mine'],
  },
  {
    name: 'first-flutter',
    from: 'first-flutter',
    screens: ['home', 'mine', 'medicines', 'checkin'],
  },
  {
    name: 'getx-overview',
    from: 'getx',
    screens: ['home', 'checkin-records', 'album-sync', 'safety-advice'],
  },
  {
    name: 'getx-daily',
    from: 'getx',
    screens: ['themes', 'manual-search', 'medicine-detail', 'recognition-result'],
  },
]

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const require = createRequire(import.meta.url)
  const sharp = require('sharp')

  mkdirSync(OUT, { recursive: true })

  let written = 0
  for (const strip of STRIPS) {
    const paths = strip.screens.map((screen) => join(ROOT, 'jpg', strip.from, `${screen}.jpg`))
    for (const path of paths) {
      if (!existsSync(path)) throw new Error(`missing screenshot: ${path}`)
    }

    const cells = await Promise.all(
      paths.map((path) =>
        sharp(path)
          .resize({ width: CELL, withoutEnlargement: true })
          .toBuffer()
          .then(async (buf) => {
            const meta = await sharp(buf).metadata()
            return { buf, width: meta.width ?? CELL, height: meta.height ?? CELL }
          }),
      ),
    )

    // Every screen is the same aspect; size the canvas from the tallest cell so
    // a stray different capture cannot silently clip.
    const height = Math.max(...cells.map((cell) => cell.height))
    const width = cells.length * CELL + (cells.length - 1) * GAP

    const composite = cells.map((cell, index) => ({
      input: cell.buf,
      left: index * (CELL + GAP),
      top: Math.round((height - cell.height) / 2),
    }))

    const outFile = join(OUT, `${strip.name}.png`)
    if (dryRun) {
      console.log(`${outFile}  ${width}x${height}  <- ${strip.screens.join(', ')}`)
      continue
    }

    await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite(composite)
      .png({ compressionLevel: 9 })
      .toFile(outFile)

    const kb = Math.round(statSync(outFile).size / 1024)
    console.log(`${outFile}  ${width}x${height}  ${kb}KB`)
    written += 1
  }

  console.log(`${written} strip(s) written, ${readdirSync(OUT).length} file(s) in ${OUT}`)
}

await main()
