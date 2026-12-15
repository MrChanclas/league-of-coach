import type {
  EligibilityContext,
  LinkedAccount,
} from '../eligibility/eligibility-rule';
import { AntiSmurfRule } from './anti-smurf.rule';

// An honest account: high level, ordinary winrate, plays every month.
const account = (overrides: Partial<LinkedAccount> = {}): LinkedAccount => ({
  id: 'a1',
  summoner: 'Main',
  tag: 'LAS',
  server: 'LAS',
  summonerLevel: 200,
  soloTier: 'GOLD',
  soloDivision: 'II',
  soloLp: 40,
  soloWins: 52,
  soloLosses: 48,
  rankedInactivity: 'none',
  ...overrides,
});

const evaluate = (overrides: Partial<LinkedAccount>) => {
  const linked = account(overrides);
  const context: EligibilityContext = {
    tournament: { server: 'LAS', rankCap: 'PLATINUM' },
    account: linked,
    linkedAccounts: [linked],
  };
  return new AntiSmurfRule().evaluate(context);
};

describe('AntiSmurfRule', () => {
  it('says nothing about an honest account', () => {
    expect(evaluate({})).toBeNull();
  });

  it('gives a low level alone only a mild notice', () => {
    expect(evaluate({ summonerLevel: 38 })).toEqual({
      verdict: 'notice',
      reason: 'Dato a considerar: nivel 38 (puntaje 1/6)',
    });
  });

  it('warns on a high winrate', () => {
    expect(evaluate({ soloWins: 32, soloLosses: 13 })).toEqual({
      verdict: 'review',
      reason: 'Revisión sugerida: 71% de winrate en 45 partidas (puntaje 3/6)',
    });
  });

  it('ignores a high winrate over too few games', () => {
    expect(evaluate({ soloWins: 9, soloLosses: 1 })).toBeNull();
  });

  it('flags all three signals as a likely smurf', () => {
    expect(
      evaluate({
        summonerLevel: 41,
        soloWins: 30,
        soloLosses: 10,
        rankedInactivity: 'returned',
      }),
    ).toEqual({
      verdict: 'suspect',
      reason:
        'Revisión recomendada: nivel 41, volvió tras 3 meses o más sin Solo/Duo, 75% de winrate en 40 partidas (puntaje 6/6). Revisa la cuenta antes de aprobar',
    });
  });

  it('does not count a level Riot never reported', () => {
    expect(evaluate({ summonerLevel: 0 })).toBeNull();
  });
});
