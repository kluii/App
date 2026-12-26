/**
 * AsciiCanvas — HiDPI canvas renderer for generateAsciiArt output with
 * discreet character-level hover interaction.
 *
 * At rest it draws the exact base art (same monospace font, cell grid,
 * colors and glyphs as the previous <pre> layer). On hover, cells near
 * the cursor gain energy and shimmer up a density ramp, then decay
 * back to the base art. The rAF loop runs only while the pointer is
 * over the banner or while any cell still has energy — zero CPU at
 * rest. Respects prefers-reduced-motion.
 */

import { useEffect, useRef } from 'react'
import type { AsciiRun } from '~/lib/ascii-art'

/** Matches Tailwind's font-mono stack at text-[10px] leading-[10px]. */
const FONT =
  '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
const CELL_H = 10

/** Density ramp, low → high; excited glyphs step up this list. */
const DENSITY = [
  ' ',
  '·',
  "'",
  ',',
  '.',
  ':',
  '-',
  '~',
  '≈',
  '^',
  '/',
  '\\',
  '╱',
  '╲',
  '=',
  '+',
  '░',
  '*',
  '▒',
  '#',
  '%',
  '▓',
  '@',
  '✦',
]

/** Soft elliptical excitation radius, in cells. */
const RADIUS_X = 6
const RADIUS_Y = 3.5

/** Energy half-life in ms (~400ms fade). */
const HALF_LIFE_MS = 400

interface Engine {
  ctx: CanvasRenderingContext2D
  canvas: HTMLCanvasElement
  cols: number
  rows: number
  cellW: number
  cellH: number
  baseCh: string[]
  baseColor: string[]
  baseLevel: number[]
  energy: Float32Array
  active: Set<number>
  raf: number
  lastT: number
  hovering: boolean
  reduced: MediaQueryList
}

function hexToRgb(hex: string): [number, number, number] | null {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Lift a hex color toward white proportionally to energy. */
function liftColor(hex: string, e: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return hex
  const k = e * 0.5
  const mix = (c: number) => Math.round(c + (255 - c) * k)
  return `rgb(${mix(rgb[0])}, ${mix(rgb[1])}, ${mix(rgb[2])})`
}

/** Step a glyph up the density ramp proportionally to energy. */
function shimmerChar(base: string, level: number, e: number): string {
  if (base === ' ') return e > 0.55 ? ':' : '·'
  const shift = Math.round(e * 3)
  return DENSITY[Math.min(DENSITY.length - 1, level + shift)]
}

export function AsciiCanvas({ art }: { art: AsciiRun[][] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Decode runs into a per-cell base grid.
    const rows = art.length
    const cols = art[0]?.reduce((n, r) => n + r.text.length, 0) ?? 0
    if (cols === 0 || rows === 0) return
    const baseCh: string[] = []
    const baseColor: string[] = []
    for (const row of art) {
      for (const run of row) {
        for (const ch of run.text) {
          baseCh.push(ch)
          baseColor.push(run.color === 'transparent' ? '' : run.color)
        }
      }
    }
    const baseLevel = baseCh.map((ch) => {
      const i = DENSITY.indexOf(ch)
      return i === -1 ? 12 : i
    })

    // HiDPI-aware sizing; cell width measured from the exact font.
    ctx.font = FONT
    const cellW = ctx.measureText('M').width
    const cellH = CELL_H
    const cssW = cols * cellW
    const cssH = rows * cellH
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
    canvas.style.width = `${cssW}px`
    canvas.style.height = `${cssH}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = FONT
    ctx.textBaseline = 'middle'

    const eng: Engine = {
      ctx,
      canvas,
      cols,
      rows,
      cellW,
      cellH,
      baseCh,
      baseColor,
      baseLevel,
      energy: new Float32Array(cols * rows),
      active: new Set(),
      raf: 0,
      lastT: 0,
      hovering: false,
      reduced: window.matchMedia('(prefers-reduced-motion: reduce)'),
    }

    const cellX = (i: number) => (i % cols) * cellW
    const cellY = (i: number) => Math.floor(i / cols) * cellH

    const drawCell = (i: number) => {
      const e = eng.energy[i]
      const x = cellX(i)
      const y = cellY(i)
      ctx.clearRect(x, y, cellW, cellH)
      const base = baseCh[i]
      if (e > 0.05) {
        if (base === ' ') {
          // Empty cells near the cursor whisper a faint glyph.
          ctx.fillStyle = `rgba(203, 213, 225, ${0.12 + e * 0.3})`
          ctx.fillText(e > 0.55 ? ':' : '·', x, y + cellH / 2)
        } else {
          ctx.fillStyle = liftColor(baseColor[i], e)
          ctx.fillText(shimmerChar(base, baseLevel[i], e), x, y + cellH / 2)
        }
      } else if (base !== ' ') {
        ctx.fillStyle = baseColor[i]
        ctx.fillText(base, x, y + cellH / 2)
      }
    }

    const frame = (t: number) => {
      const dt = Math.min(100, t - eng.lastT)
      eng.lastT = t
      const decay = Math.pow(0.5, dt / HALF_LIFE_MS)
      for (const i of eng.active) {
        eng.energy[i] *= decay
        if (eng.energy[i] <= 0.01) {
          eng.energy[i] = 0
          eng.active.delete(i)
        }
        drawCell(i)
      }
      // Stop the loop once the trail has fully dissolved and the
      // pointer is gone — zero CPU at rest.
      if (eng.active.size === 0 && !eng.hovering) {
        eng.raf = 0
        return
      }
      eng.raf = requestAnimationFrame(frame)
    }

    const ensureLoop = () => {
      if (eng.raf === 0) {
        eng.lastT = performance.now()
        eng.raf = requestAnimationFrame(frame)
      }
    }

    const exciteAt = (clientX: number, clientY: number) => {
      if (eng.reduced.matches) return
      const rect = canvas.getBoundingClientRect()
      const col = Math.floor((clientX - rect.left) / cellW)
      const row = Math.floor((clientY - rect.top) / cellH)
      eng.hovering = true
      for (let dr = -4; dr <= 4; dr++) {
        for (let dc = -7; dc <= 7; dc++) {
          const c = col + dc
          const r = row + dr
          if (c < 0 || c >= cols || r < 0 || r >= rows) continue
          const dx = dc / RADIUS_X
          const dy = dr / RADIUS_Y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist >= 1) continue
          const f = 1 - dist
          const target = f * f * (3 - 2 * f) // smoothstep falloff
          const i = r * cols + c
          if (target > eng.energy[i]) {
            eng.energy[i] = target
            eng.active.add(i)
          }
        }
      }
      ensureLoop()
    }

    const onMove = (e: MouseEvent) => exciteAt(e.clientX, e.clientY)
    const onLeave = () => {
      eng.hovering = false
    }

    // Initial paint of the base art.
    for (let i = 0; i < cols * rows; i++) drawCell(i)

    // Listen on the banner host so overlays (scrim, foreground) don't
    // block the interaction — events bubble up to it.
    host.addEventListener('mousemove', onMove)
    host.addEventListener('mouseleave', onLeave)
    return () => {
      host.removeEventListener('mousemove', onMove)
      host.removeEventListener('mouseleave', onLeave)
      if (eng.raf !== 0) cancelAnimationFrame(eng.raf)
    }
  }, [art])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 select-none"
    />
  )
}
