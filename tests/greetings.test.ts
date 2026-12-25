import { describe, it, expect } from 'vitest'
import { getRandomGreeting, GREETING_COUNT } from '~/lib/greetings'

const WITH_NAME = [
  'Salut Wyliam, prêt à attaquer ?',
  'Quoi de neuf, Wyliam ?',
  'Bonjour Wyliam, on avance sur quoi aujourd’hui ?',
  'Content de te revoir, Wyliam.',
  'Une idée en tête, Wyliam ?',
  'À toi de jouer, Wyliam.',
]

const WITHOUT_NAME = [
  'Salut, prêt à attaquer ?',
  'Quoi de neuf ?',
  'Bonjour, on avance sur quoi aujourd’hui ?',
  'Content de te revoir.',
  'Une idée en tête ?',
  'À toi de jouer.',
]

describe('getRandomGreeting', () => {
  it('exposes one template per curated greeting', () => {
    expect(GREETING_COUNT).toBe(6)
  })

  it('renders every template with the display name', () => {
    WITH_NAME.forEach((expected, index) => {
      expect(getRandomGreeting('Wyliam', index)).toBe(expected)
    })
  })

  it('is deterministic for a given index', () => {
    expect(getRandomGreeting('Wyliam', 2)).toBe(getRandomGreeting('Wyliam', 2))
  })

  it('wraps out-of-range indexes', () => {
    expect(getRandomGreeting('Wyliam', GREETING_COUNT)).toBe(WITH_NAME[0])
    expect(getRandomGreeting('Wyliam', -1)).toBe(WITH_NAME[GREETING_COUNT - 1])
  })

  it('omits the name cleanly when empty or whitespace', () => {
    WITHOUT_NAME.forEach((expected, index) => {
      expect(getRandomGreeting('', index)).toBe(expected)
      expect(getRandomGreeting('   ', index)).toBe(expected)
    })
  })

  it('trims surrounding whitespace from the name', () => {
    expect(getRandomGreeting('  Wyliam  ', 0)).toBe('Salut Wyliam, prêt à attaquer ?')
  })

  it('picks a valid greeting when no index is given', () => {
    for (let i = 0; i < 20; i++) {
      expect(WITH_NAME).toContain(getRandomGreeting('Wyliam'))
      expect(WITHOUT_NAME).toContain(getRandomGreeting(''))
    }
  })
})
