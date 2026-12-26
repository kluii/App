/**
 * Deterministic local avatar generation with minidenticons.
 *
 * Avatars are generated locally as SVG from a stable seed (the user id),
 * so no external service or network call is involved.
 */

import { minidenticon } from 'minidenticons'

/** Saturation and lightness keep identicons vivid but consistent. */
const SATURATION = 65
const LIGHTNESS = 50

/**
 * Generate a deterministic SVG identicon for a seed (usually the user id).
 * The same seed always renders the same avatar.
 */
export function generateAvatarSvg(seed: string): string {
  return minidenticon(seed, SATURATION, LIGHTNESS)
}
