import { describe, expect, it } from 'vitest'
import { leagueOfGraphsMatchUrl, opggProfileUrl } from './externalProfiles'

describe('external profile links', () => {
  it('builds an OP.GG profile URL from the Riot ID', () => {
    expect(opggProfileUrl({ summoner: 'Mi Cuenta', tag: 'LAS', server: 'LAS' })).toBe(
      'https://www.op.gg/summoners/las/Mi%20Cuenta-LAS',
    )
  })

  it("uses the game number from Riot's match id", () => {
    expect(leagueOfGraphsMatchUrl('LAS', 'LA2_1534412345')).toBe(
      'https://www.leagueofgraphs.com/match/las/1534412345',
    )
  })
})
