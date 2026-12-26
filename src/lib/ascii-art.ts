/**
 * Deterministic colorful ASCII art generators for the Klui Hub featured
 * app banner. Five presets: aurora waves, topographic ridgelines,
 * desert dunes, prismatic light beams, and nebula clouds.
 *
 * Pure functions — same preset and seed always render the same art.
 */

export interface AsciiRun {
  text: string
  /** CSS color, or 'transparent' for empty sky cells. */
  color: string
}

export type AsciiPresetId = 'aurora' | 'topo' | 'dunes' | 'prism' | 'nebula'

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
    id: 'topo',
    label: 'Topo',
    sky: 'linear-gradient(180deg, #191a38 0%, #3b2a4d 38%, #8a4b32 72%, #d98a5f 100%)',
  },
  {
    id: 'dunes',
    label: 'Dunes',
    sky: 'linear-gradient(180deg, #1a1b3a 0%, #2d2a55 40%, #7a4a3a 78%, #c98a4b 100%)',
  },
  {
    id: 'prism',
    label: 'Prisme',
    sky: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #0c1a2e 100%)',
  },
  {
    id: 'nebula',
    label: 'Nébuleuse',
    sky: 'linear-gradient(180deg, #050816 0%, #0b1030 55%, #131a3a 100%)',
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
// Dunes — wind-sculpted ridges with feathered shadow faces
// ---------------------------------------------------------------------------

const DUNE_RAMP = '·:-=+▒▓'
const DUNE_CREST = ['#fbbf24', '#f59e0b', '#fcd34d', '#e8c39e']
const DUNE_STARS = ['#8b8cc9', '#a5b4fc', '#c7d2fe']

const DUNE_LAYERS = [
  { base: 0.4, amp: 0.05, f: 0.085, p: 0.0, pal: ['#6b5b8a', '#7d6b9e', '#8d7bb0'], dark: '#4a3f63', crest: ['#e8c39e', '#d9a066'] },
  { base: 0.63, amp: 0.055, f: 0.07, p: 2.1, pal: ['#b97a45', '#c98a4b', '#a86b3c'], dark: '#8a5a30', crest: DUNE_CREST },
  { base: 0.86, amp: 0.045, f: 0.1, p: 4.0, pal: ['#8a4b2a', '#a05a30', '#73391f'], dark: '#4a2818', crest: DUNE_CREST },
]

function generateDunesAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  // Sparse stars in the twilight sky.
  for (let y = 0; y < Math.floor(rows * 0.38); y++) {
    for (let x = 0; x < cols; x++) {
      if (hash2(x, y, seed + 101) < 0.035) {
        cells[y][x] = {
          ch: pick(['·', '+', '·'], hash2(x, y, seed + 202)),
          color: pick(DUNE_STARS, hash2(x, y, seed + 303)),
        }
      }
    }
  }

  // Ridges computed back-to-front, clamped so layers never cross.
  let prevRidge: number[] = new Array(cols).fill(-Infinity)
  DUNE_LAYERS.forEach((L, li) => {
    const s = seed + li * 31
    const ridge: number[] = []
    for (let x = 0; x < cols; x++) {
      const t = x * L.f + L.p + seed * 0.5
      const own = (L.base + L.amp * Math.sin(t) + L.amp * 0.35 * Math.sin(2 * t + 1.2)) * rows
      ridge.push(Math.max(own, prevRidge[x] + 2))
    }
    for (let x = 0; x < cols; x++) {
      const yr = ridge[x]
      const slope = (ridge[Math.min(cols - 1, x + 1)] ?? yr) - yr
      const palColor = pick(L.pal, hash2(x, li, s + 3))
      const yEnd = Math.min(rows - 1, Math.ceil(yr + 11))
      for (let y = Math.max(0, Math.ceil(yr)); y <= yEnd; y++) {
        const depth = y - yr
        if (depth < 1) {
          // Sunlit crest line.
          cells[y][x] = {
            ch: slope > 0.15 ? '\\' : slope < -0.15 ? '/' : '▓',
            color: pick(L.crest, hash2(x, 0, s + 7)),
          }
          continue
        }
        // Shadow face fades out with depth.
        const dens = Math.exp(-depth / 2.4)
        if (hash2(x, y, s + 11) > dens * 1.3) continue
        const rampIdx = Math.min(DUNE_RAMP.length - 1, Math.floor(dens * DUNE_RAMP.length))
        cells[y][x] = { ch: DUNE_RAMP[rampIdx], color: depth > 5 ? L.dark : palColor }
      }
    }
    prevRidge = ridge
  })

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Prisme — diagonal light beams with diffraction streaks
// ---------------------------------------------------------------------------

const PRISM_DUST = ['#334155', '#475569', '#3b3f6b']

interface Beam {
  ox: number
  oy: number
  m: number
  hw: number
  ramp: string[]
}

function generatePrismAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  // Sparse dust motes on the midnight canvas.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (hash2(x, y, seed + 401) < 0.025) {
        cells[y][x] = { ch: '·', color: pick(PRISM_DUST, hash2(x, y, seed + 403)) }
      }
    }
  }

  const beams: Beam[] = [
    { ox: -10, oy: rows * 0.1, m: 0.42, hw: 4.0, ramp: ['#22d3ee', '#38bdf8', '#6366f1', '#fbbf24', '#fb7185'] },
    { ox: -10, oy: rows * 0.62, m: 0.42, hw: 3.0, ramp: ['#fb7185', '#fbbf24', '#22d3ee'] },
    { ox: cols * 0.3, oy: -8, m: 0.55, hw: 3.5, ramp: ['#fbbf24', '#fb923c', '#fb7185', '#c084fc'] },
    { ox: cols * 0.78, oy: -8, m: -0.38, hw: 2.8, ramp: ['#22d3ee', '#818cf8', '#fda4af'] },
  ]

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const hits: { t: number; beam: Beam }[] = []
      for (const b of beams) {
        const lineY = b.oy + b.m * (x - b.ox)
        const dist = Math.abs(y - lineY) / Math.sqrt(1 + b.m * b.m)
        if (dist <= b.hw) hits.push({ t: dist / b.hw, beam: b })
      }
      if (hits.length === 0) continue
      const s = seed + 500
      const h = hash2(x, y, s)
      // Interference only where inner cores cross.
      const cores = hits.filter((hit) => hit.t < 0.45)
      if (cores.length >= 2) {
        cells[y][x] = {
          ch: pick(['*', '+'], h),
          color: pick(['#e0f2fe', '#fef3c7', '#fce7f3'], hash2(x, y, s + 7)),
        }
        continue
      }
      const { t, beam } = hits[0]
      const rampIdx = Math.min(beam.ramp.length - 1, Math.floor(t * beam.ramp.length))
      if (t < 0.25) {
        cells[y][x] = {
          ch: pick(['#', '*', '+'], h),
          color: pick(['#e0f2fe', '#fef9c3', beam.ramp[rampIdx]], hash2(x, y, s + 13)),
        }
      } else if (t < 0.7) {
        cells[y][x] = { ch: beam.m > 0 ? '╲' : '╱', color: beam.ramp[rampIdx] }
      } else {
        cells[y][x] = { ch: ':', color: beam.ramp[rampIdx] }
      }
    }
  }

  return encode(cells)
}

// ---------------------------------------------------------------------------
// Nébuleuse — multi-octave density clouds with star-forming cores
// ---------------------------------------------------------------------------

const NEB_LOW = ['#3730a3', '#4338ca', '#4f46e5', '#6d28d9']
const NEB_MID = ['#0d9488', '#14b8a6', '#2dd4bf', '#5eead4']
const NEB_CORE = ['#fb7185', '#f59e0b', '#fbbf24', '#fdba74']
const NEB_STARS = ['#e0e7ff', '#c7d2fe', '#fef3c7', '#a5b4fc']

function generateNebulaAscii(cols: number, rows: number, seed: number): AsciiRun[][] {
  const cells = emptyGrid(cols, rows)
  const blobs = [
    { cx: cols * 0.28, cy: rows * 0.38, r: rows * 0.34, w: 1.0 },
    { cx: cols * 0.6, cy: rows * 0.62, r: rows * 0.3, w: 0.85 },
    { cx: cols * 0.82, cy: rows * 0.26, r: rows * 0.24, w: 0.6 },
  ]
  // Anisotropic multi-octave turbulence: elongated horizontal filaments.
  const turb = (x: number, y: number) => {
    const wx = x * 0.5 // stretch x → horizontal streaks
    const t =
      0.5 +
      0.32 *
        Math.sin(wx * 0.11 + Math.sin(y * 0.3 + seed) * 1.8 + seed * 0.7) *
        Math.cos(y * 0.22 + Math.sin(wx * 0.07 + seed * 1.3) * 1.4) +
      0.16 * Math.sin(wx * 0.23 + y * 0.35 + seed * 2.1) +
      0.06 * Math.cos(wx * 0.41 - y * 0.55 + seed * 0.3)
    return Math.max(0, Math.min(1, t))
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let f = 0
      let core = 0
      for (const b of blobs) {
        const dx = (x - b.cx) / 1.7
        const dy = y - b.cy
        const g = Math.exp(-(dx * dx + dy * dy) / (b.r * b.r))
        f += b.w * g
        core = Math.max(core, g * b.w)
      }
      const d = f * (0.25 + 1.3 * turb(x, y) ** 2)
      const h = hash2(x, y, seed + 601)
      const hc = hash2(x >> 2, y >> 1, seed + 603) // coherent 4x2 color blocks
      if (d < 0.22) {
        // Twinkling starfield outside the clouds.
        if (h < 0.04) {
          cells[y][x] = {
            ch: pick(['·', '+', '*', '·'], hash2(x, y, seed + 605)),
            color: pick(NEB_STARS, hash2(x, y, seed + 607)),
          }
        }
        continue
      }
      let ch: string
      let color: string
      if (core > 0.5 && d > 0.55) {
        ch = h > 0.85 ? '▒' : '▓'
        color = pick(NEB_CORE, hc)
      } else if (d > 0.8) {
        ch = h > 0.85 ? '░' : '▒'
        color = pick(NEB_MID, hc)
      } else if (d > 0.55) {
        ch = h > 0.9 ? '+' : h > 0.5 ? '*' : '░'
        color = pick([...NEB_MID, ...NEB_LOW], hc)
      } else if (d > 0.35) {
        ch = h > 0.85 ? ':' : '+'
        color = pick(NEB_LOW, hc)
      } else {
        ch = h > 0.8 ? '.' : ':'
        color = pick(NEB_LOW, hc)
      }
      cells[y][x] = { ch, color }
    }
  }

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
    case 'topo':
      return generateTopoAscii(cols, rows, seed)
    case 'dunes':
      return generateDunesAscii(cols, rows, seed)
    case 'prism':
      return generatePrismAscii(cols, rows, seed)
    case 'nebula':
      return generateNebulaAscii(cols, rows, seed)
    case 'aurora':
    default:
      return generateAuroraAscii(cols, rows, seed)
  }
}
