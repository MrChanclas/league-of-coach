import { beforeEach, describe, expect, it, vi } from 'vitest'
import { formatSeries, rememberReturnPath, roundLabel, seriesOutcomes, takeReturnPath } from './tournaments'

describe('roundLabel', () => {
  it('names the last rounds', () => {
    expect(roundLabel(4, 4)).toBe('Final')
    expect(roundLabel(3, 4)).toBe('Semifinal')
    expect(roundLabel(2, 4)).toBe('Cuartos')
    expect(roundLabel(1, 4)).toBe('Ronda 1')
  })
})

describe('series', () => {
  it('lists every score that ends the series', () => {
    expect(seriesOutcomes(1)).toEqual([[1, 0], [0, 1]])
    expect(seriesOutcomes(3)).toEqual([[2, 0], [2, 1], [0, 2], [1, 2]])
  })

  it('mentions the final only when it plays differently', () => {
    expect(formatSeries(1, 3)).toBe('Bo1 · final Bo3')
    expect(formatSeries(3, 3)).toBe('Bo3')
  })
})

describe('return path', () => {
  // Tests run in Node, which has no sessionStorage.
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    })
  })

  it('returns the remembered path once', () => {
    rememberReturnPath('/t/copa?equipo=abc')
    expect(takeReturnPath()).toBe('/t/copa?equipo=abc')
    expect(takeReturnPath()).toBeNull()
  })

  it('ignores anything that would leave the site', () => {
    rememberReturnPath('//evil.example')
    expect(takeReturnPath()).toBeNull()
  })
})
