/**
 * Deterministic colorful ASCII art generators for the Klui Hub featured
 * app banner. Four presets: aurora waves, a sakura garden, topographic
 * ridgelines, and layered ocean swells with a rising sun.
 *
 * Pure functions — same preset and seed always render the same art.
 */

export interface AsciiRun {
  text: string
  /** CSS color, or 'transparent' for empty sky cells. */
  color: string
}

export type AsciiPresetId = 'aurora' | 'garden' | 'topo' | 'ocean'

export interface AsciiPreset {
  id: AsciiPresetId
  label: string
  /** CSS background for the sky behind the ASCII art. */
  sky: string
}

export const ASCII_PRESETS: AsciiPreset[] = [
  {
    id: 'aurora',
    label: 'Aurore',
    sky: 'linear-gradient(180deg, #14122e 0%, #1b2a6b 48%, #0f3d2e 100%)',
  },
  {
    id: 'garden',
    label: 'Jardin',
    sky: 'linear-gradient(165deg, #0a1a4f 0%, #10275e 55%, #0b1c3f 100%)',
  },
  {
    id: 'topo',
    label: 'Topo',
    sky: 'linear-gradient(180deg, #191a38 0%, #3b2a4d 38%, #8a4b32 72%, #d98a5f 100%)',
  },
  {
    id: 'ocean',
    label: 'Océan',
    sky: 'linear-gradient(180deg, #04122b 0%, #072a4d 45%, #0a4a6e 100%)',
  },
]

interface Cell {
  ch: string
  color: string
}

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

function emptyGrid(cols: number, rows: number): (Cell | null)[][] {
  return Array.from({ length: rows }, () => Array<Cell | null>(cols).fill(null))
}

/** Run-length encode a cell grid into same-color runs per row. */
function encode(cells: (Cell | null)[][]): AsciiRun[][] {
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

// ---------------------------------------------------------------------------
// Aurore — layered aurora waves over a starfield
// ---------------------------------------------------------------------------

const RAMP = '·:-=+*#%@'
const STAR_CHARS = '·+·*'
const STAR_COLORS = ['#8b8cc9', '#a5b4fc', '#c7d2fe', '#e0e7ff']
const AURORA_COLORS = ['#34d399', '#4ade80', '#a3e635', '#2dd4bf', '#6ee7b7']
const WARM_COLORS = ['#fb7185', '#fda4af', '#fbbf24', '#f59e0b']

interface Wave {
  base: number
  amp: number
  freq: number
  phase: number
  thickness: number
}

const WAVES: Wave[] = [
  { base: 0.38, amp: 0.14, freq: 0.052, phase: 0.0, thickness: 3.0 },
  { base: 0.6, amp: 0.11, freq: 0.078, phase: 2.1, thickness: 2.5 },
  { base: 0.8, amp: 0.08, freq: 0.105, phase: 4.4, thickness: 2.1 },
]

export function generateAuroraAscii(
  cols: number,
  rows: number,
  seed: number,
): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)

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

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Jardin — branches sweeping from top-left, sakura blossoms bottom-right
// ---------------------------------------------------------------------------

const LEAF_COLORS = ['#34d399', '#4ade80', '#a3e635', '#22c55e', '#84cc16', '#6ee7b7']
const BLOSSOM_COLORS = ['#f9a8d4', '#fb7185', '#fda4af', '#fbcfe8', '#f472b6']
const BRANCH_COLORS = ['#92400e', '#78350f', '#a16207']

function generateGardenAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  const put = (x: number, y: number, ch: string, color: string) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (xi >= 0 && xi < cols && yi >= 0 && yi < rows) cells[yi][xi] = { ch, color }
  }

  // Diagonal branches sweeping from top-left down to bottom-right.
  const branches = [
    { y0: -3, k: 0.3, wob: 1.6, freq: 0.08, phase: 0.5 },
    { y0: 0, k: 0.17, wob: 1.1, freq: 0.12, phase: 2.4 },
    { y0: -7, k: 0.4, wob: 2.0, freq: 0.06, phase: 4.1 },
  ]
  branches.forEach((b, bi) => {
    const s = seed + bi * 41
    const yAt = (x: number) =>
      b.y0 + b.k * x + b.wob * Math.sin(x * b.freq + b.phase + seed * 0.3)
    for (let x = 0; x < cols; x++) {
      const y = yAt(x)
      if (y < -1 || y > rows) continue
      const dy = yAt(x + 1) - y
      const ch = dy > 0.15 ? '\\' : '-'
      put(x, y, ch, pick(BRANCH_COLORS, hash2(x, 0, s)))
      if (x < cols * 0.2 && y + 1 < rows) put(x, y + 1, ch, pick(BRANCH_COLORS, hash2(x, 1, s)))
      // Leaf clusters along the branch.
      if (x % 6 === 0) {
        const side = hash2(x, 3, s) > 0.5 ? -1 : 1
        const cy = y + side * (1 + hash2(x, 5, s))
        const r = 1.5 + hash2(x, 7, s) * 1.3
        for (let dx = -3; dx <= 3; dx++) {
          for (let dy2 = -2; dy2 <= 2; dy2++) {
            const d = Math.sqrt(dx * dx + dy2 * dy2 * 2.2)
            if (d > r) continue
            if (hash2(x + dx, Math.round(cy) + dy2, s + 13) > 0.85 - d * 0.2) continue
            put(
              x + dx,
              cy + dy2,
              pick(['%', '@', '*'], hash2(x + dx, dy2, s + 29)),
              pick(LEAF_COLORS, hash2(x + dx, dy2, s + 47)),
            )
          }
        }
      }
    }
  })

  // Sakura blossom masses bottom-right, near the branch ends.
  const clusters = [
    { cx: cols * 0.74, cy: rows * 0.72, r: 7 },
    { cx: cols * 0.9, cy: rows * 0.5, r: 5.5 },
    { cx: cols * 0.63, cy: rows * 0.94, r: 6 },
    { cx: cols * 0.85, cy: rows * 0.86, r: 5 },
    { cx: cols * 0.96, cy: rows * 0.3, r: 4 },
  ]
  clusters.forEach((c, ci) => {
    const s = seed + 300 + ci * 17
    for (let dx = -11; dx <= 11; dx++) {
      for (let dy = -6; dy <= 6; dy++) {
        const d = Math.sqrt(dx * dx + dy * dy * 2.4)
        if (d > c.r) continue
        if (hash2(Math.round(c.cx) + dx, Math.round(c.cy) + dy, s) > 0.96 - d * 0.09) continue
        put(
          c.cx + dx,
          c.cy + dy,
          pick(['*', ',', "'", '.', '*'], hash2(dx, dy, s + 5)),
          pick(BLOSSOM_COLORS, hash2(dx, dy, s + 11)),
        )
      }
    }
  })

  // Falling petals.
  for (let i = 0; i < cols * rows * 0.015; i++) {
    const x = Math.floor(hash2(i, 1, seed + 501) * cols)
    const y = Math.floor(rows * 0.3 + hash2(i, 2, seed + 502) * rows * 0.65)
    if (x < cols * 0.4) continue
    if (!cells[y][x]) {
      put(x, y, pick([',', "'", '.'], hash2(i, 3, seed + 503)), pick(BLOSSOM_COLORS, hash2(i, 4, seed + 504)))
    }
  }

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Topo — contour ridgelines in a warm sunset palette
// ---------------------------------------------------------------------------

const TOPO_COLORS = ['#4c4a7d', '#6b4a6b', '#8a4b32', '#c96f4a', '#d97706', '#fbbf24', '#fdba74', '#ffedd5']

function generateTopoAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  const peaks = [
    { cx: cols * 0.3, cy: rows * 0.38, h: 1.0, r: rows * 0.55 },
    { cx: cols * 0.68, cy: rows * 0.62, h: 0.75, r: rows * 0.45 },
    { cx: cols * 0.85, cy: rows * 0.25, h: 0.55, r: rows * 0.35 },
  ]
  const field = (x: number, y: number) => {
    let e = 0
    for (const p of peaks) {
      const dx = (x - p.cx) / 1.7 // char aspect: x cells are narrower
      const dy = y - p.cy
      e += p.h * Math.exp(-(dx * dx + dy * dy) / (p.r * p.r))
    }
    e += 0.1 * Math.sin(x * 0.21 + seed) * Math.cos(y * 0.53 + seed * 0.7)
    e += 0.05 * Math.sin(x * 0.07 - y * 0.31 + seed * 1.3)
    return e
  }
  const LEVELS = 9
  const bandChar = ['~', '~', '-', '-', '_', '/', '\\', '░', '▒', '▓']
  const band = (e: number) => Math.max(0, Math.min(LEVELS - 1, Math.floor(e * LEVELS)))

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const b = band(field(x, y))
      const bR = band(field(x + 1, y))
      const bD = band(field(x, y + 1))
      const color = TOPO_COLORS[Math.min(TOPO_COLORS.length - 1, b)]
      if (b !== bR || b !== bD) {
        cells[y][x] = { ch: bandChar[b], color }
      } else if (b >= 7 && hash2(x, y, seed + 61) < (b === 8 ? 0.5 : 0.3)) {
        // Sparse fill gives the high peaks body.
        cells[y][x] = { ch: bandChar[b], color }
      }
    }
  }

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Océan — layered swells and a rising sun
// ---------------------------------------------------------------------------

const OCEAN_DEEP = ['#1e3a8a', '#1e40af', '#2563eb']
const OCEAN_MID = ['#0ea5e9', '#38bdf8', '#3b82f6']
const OCEAN_CREST = ['#22d3ee', '#2dd4bf', '#67e8f9', '#a5f3fc']
const FOAM_COLORS = ['#ecfeff', '#fef3c7', '#ccfbf1']
const SUN_COLORS = ['#fb7185', '#f59e0b', '#fbbf24', '#fdba74', '#f97316']

function generateOceanAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  const put = (x: number, y: number, ch: string, color: string) => {
    const xi = Math.round(x)
    const yi = Math.round(y)
    if (xi >= 0 && xi < cols && yi >= 0 && yi < rows) cells[yi][xi] = { ch, color }
  }

  // Rising sun disc, upper-right, with retro slits on the lower half.
  const sx = cols * 0.7
  const sy = rows * 0.24
  const rx = 7.5
  const ry = 3.8
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -10; dx <= 10; dx++) {
      const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
      if (d > 1) continue
      if (dy > 0 && dy % 2 === 0) continue
      const edge = d > 0.72
      put(
        sx + dx,
        sy + dy,
        edge ? '·' : pick(['@', '%', '#', '*'], hash2(dx, dy, seed + 91)),
        pick(SUN_COLORS, hash2(dx, dy, seed + 93)),
      )
    }
  }

  // Layered wave bands: clean continuous curves with a deterministic body row.
  const bands = [
    { base: 0.42, amp: 0.05, freq: 0.09, phase: 0.0, palette: OCEAN_DEEP, body: false },
    { base: 0.58, amp: 0.06, freq: 0.12, phase: 1.7, palette: OCEAN_DEEP, body: true },
    { base: 0.74, amp: 0.07, freq: 0.15, phase: 3.1, palette: OCEAN_MID, body: true },
    { base: 0.9, amp: 0.05, freq: 0.18, phase: 4.6, palette: OCEAN_MID, body: true },
  ]
  bands.forEach((b, bi) => {
    const s = seed + bi * 23
    for (let x = 0; x < cols; x++) {
      const t = x * b.freq + b.phase + seed * 0.4
      const y = (b.base + b.amp * Math.sin(t)) * rows
      const crest = Math.sin(t)
      const ch = crest > 0.8 ? '^' : crest > 0.3 ? '≈' : '~'
      const color =
        crest > 0.6
          ? pick(OCEAN_CREST, hash2(x, bi, s + 11))
          : pick(b.palette, hash2(x, bi, s + 13))
      put(x, y, ch, color)
      if (b.body) put(x, y + 1, crest > 0.3 ? '~' : '-', pick(OCEAN_DEEP, hash2(x, bi, s + 21)))
      if (crest > 0.92 && hash2(x, bi, s + 23) < 0.4) {
        put(x, y - 1, '·', pick(FOAM_COLORS, hash2(x, bi, s + 25)))
      }
    }
  })

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Dispatcher
// ---------------------------------------------------------------------------

export function generateAsciiArt(
  preset: AsciiPresetId,
  cols: number,
  rows: number,
  seed: number,
): AsciiRun[][] {
  switch (preset) {
    case 'garden':
      return generateGardenAscii(cols, rows, seed)
    case 'topo':
      return generateTopoAscii(cols, rows, seed)
    case 'ocean':
      return generateOceanAscii(cols, rows, seed)
    case 'aurora':
    default:
      return generateAuroraAscii(cols, rows, seed)
  }
}
