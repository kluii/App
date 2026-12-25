/**
 * Deterministic colorful ASCII art generator for the Klui Hub featured
 * app banner. Layered aurora waves over a starfield: deep indigo sky,
 * emerald/lime canopy, warm coral/amber crest highlights.
 *
 * Pure functions — same seed always renders the same art.
 */

export interface AsciiRun {
  text: string
  /** CSS color, or 'transparent' for empty sky cells. */
  color: string
}

interface Cell {
  ch: string
  color: string
}

/** Density ramp, low → high. */
const RAMP = '·:-=+*#%@'

const STAR_CHARS = '·+·*'
const STAR_COLORS = ['#8b8cc9', '#a5b4fc', '#c7d2fe', '#e0e7ff']

const AURORA_COLORS = ['#34d399', '#4ade80', '#a3e635', '#2dd4bf', '#6ee7b7']

const WARM_COLORS = ['#fb7185', '#fda4af', '#fbbf24', '#f59e0b']

interface Wave {
  /** Center line, as a fraction of rows. */
  base: number
  /** Amplitude, as a fraction of rows. */
  amp: number
  freq: number
  phase: number
  /** Vertical half-thickness in rows. */
  thickness: number
}

const WAVES: Wave[] = [
  { base: 0.38, amp: 0.14, freq: 0.052, phase: 0.0, thickness: 3.0 },
  { base: 0.6, amp: 0.11, freq: 0.078, phase: 2.1, thickness: 2.5 },
  { base: 0.8, amp: 0.08, freq: 0.105, phase: 4.4, thickness: 2.1 },
]

/** Deterministic hash → [0, 1). */
function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function pick<T>(list: T[], h: number): T {
  return list[Math.min(list.length - 1, Math.floor(h * list.length))]
}

/**
 * Render `cols` × `rows` of colored ASCII art, run-length encoded per row
 * into same-color runs. Spaces are preserved inside runs (no glyph).
 */
export function generateAuroraAscii(
  cols: number,
  rows: number,
  seed: number,
): AsciiRun[][] {
  const cells: (Cell | null)[][] = Array.from({ length: rows }, () =>
    Array<Cell | null>(cols).fill(null),
  )

  // Starfield in the upper sky.
  for (let y = 0; y < Math.floor(rows * 0.55); y++) {
    for (let x = 0; x < cols; x++) {
      if (hash2(x, y, seed + 101) < 0.045) {
        cells[y][x] = {
          ch: pick(STAR_CHARS.split(''), hash2(x, y, seed + 202)),
          color: pick(STAR_COLORS, hash2(x, y, seed + 303)),
        }
      }
    }
  }

  // Aurora waves, drawn back to front.
  WAVES.forEach((wave, w) => {
    for (let x = 0; x < cols; x++) {
      const t = x * wave.freq + wave.phase + seed * 0.9
      const cy = (wave.base + wave.amp * Math.sin(t)) * rows
      const slope = Math.cos(t)
      const yStart = Math.max(0, Math.floor(cy - wave.thickness))
      const yEnd = Math.min(rows - 1, Math.ceil(cy + wave.thickness))
      for (let y = yStart; y <= yEnd; y++) {
        const d = Math.abs(y - cy)
        if (d > wave.thickness) continue
        const density = 1 - d / wave.thickness
        // Feather only the outer band; cores stay solid.
        if (density < 0.35 && hash2(x, y, seed + 707 + w * 13) > density / 0.35) continue
        const h = hash2(x, y, seed + w * 17)
        const rampIdx = Math.min(RAMP.length - 1, Math.floor(density * RAMP.length))

        // Warm highlight sprinkled on the crests.
        if (Math.sin(t) > 0.55 && density > 0.3 && h < 0.35) {
          cells[y][x] = {
            ch: RAMP[Math.min(RAMP.length - 1, rampIdx + 2)],
            color: pick(WARM_COLORS, hash2(x, y, seed + 404)),
          }
          continue
        }

        // Steep slopes read as topological slashes.
        let ch = RAMP[rampIdx]
        if (density > 0.2 && density < 0.55 && Math.abs(slope) > 0.55) {
          ch = slope > 0 ? '/' : '\\'
        }

        cells[y][x] = {
          ch,
          color: pick(AURORA_COLORS, hash2(x, y, seed + w * 31 + 505)),
        }
      }
    }
  })

  // Run-length encode each row by color.
  return cells.map((row) => {
    const runs: AsciiRun[] = []
    for (const cell of row) {
      const ch = cell ? cell.ch : ' '
      const color = cell ? cell.color : 'transparent'
      const last = runs[runs.length - 1]
      if (last && last.color === color) {
        last.text += ch
      } else {
        runs.push({ text: ch, color })
      }
    }
    return runs
  })
}
