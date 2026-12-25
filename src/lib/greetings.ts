/**
 * Random greeting helper for the Klui Hub hero.
 *
 * Pure functions — no React, fully unit-testable. The caller picks the
 * index once on mount so the greeting never flickers on re-renders.
 */

interface GreetingTemplate {
  withName: (name: string) => string
  /** Used when the display name is empty or whitespace. */
  withoutName: string
}

const TEMPLATES: GreetingTemplate[] = [
  {
    withName: (name) => `Salut ${name}, prêt à attaquer ?`,
    withoutName: 'Salut, prêt à attaquer ?',
  },
  {
    withName: (name) => `Quoi de neuf, ${name} ?`,
    withoutName: 'Quoi de neuf ?',
  },
  {
    withName: (name) => `Bonjour ${name}, on avance sur quoi aujourd’hui ?`,
    withoutName: 'Bonjour, on avance sur quoi aujourd’hui ?',
  },
  {
    withName: (name) => `Content de te revoir, ${name}.`,
    withoutName: 'Content de te revoir.',
  },
  {
    withName: (name) => `Une idée en tête, ${name} ?`,
    withoutName: 'Une idée en tête ?',
  },
  {
    withName: (name) => `À toi de jouer, ${name}.`,
    withoutName: 'À toi de jouer.',
  },
]

/** Number of available greeting templates. */
export const GREETING_COUNT = TEMPLATES.length

/**
 * Build a greeting for the given display name.
 *
 * @param displayName Raw display name. Trimmed; empty or whitespace
 *   omits the name cleanly from the greeting.
 * @param randomIndex Template index. Defaults to a random pick.
 *   Out-of-range values wrap around, so any integer is safe.
 */
export function getRandomGreeting(
  displayName: string,
  randomIndex?: number,
): string {
  const index =
    randomIndex === undefined
      ? Math.floor(Math.random() * GREETING_COUNT)
      : ((randomIndex % GREETING_COUNT) + GREETING_COUNT) % GREETING_COUNT
  const template = TEMPLATES[index]
  const name = displayName.trim()
  return name ? template.withName(name) : template.withoutName
}
