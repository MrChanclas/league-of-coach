import { EligibilityService, worstVerdict } from './eligibility.service';
import type { EligibilityContext, LinkedAccount } from './eligibility-rule';
import { RankCapRule } from './rank-cap.rule';

const account = (overrides: Partial<LinkedAccount> = {}): LinkedAccount => ({
  id: 'a1',
  summoner: 'Main',
  tag: 'LAS',
  server: 'LAS',
  summonerLevel: 200,
  soloTier: 'PLATINUM',
  soloDivision: 'II',
  soloLp: 40,
  soloWins: 90,
  soloLosses: 85,
  rankedInactivity: 'none',
  ...overrides,
});

const context = (
  linkedAccounts: LinkedAccount[],
  rankCap: string | null = 'PLATINUM',
): EligibilityContext => ({
  tournament: { server: 'LAS', rankCap },
  account: linkedAccounts[0],
  linkedAccounts,
});

describe('RankCapRule', () => {
  const rule = new RankCapRule();

  it('lets in a player at the cap', () => {
    expect(rule.evaluate(context([account()]))).toBeNull();
  });

  it('ignores the rank without a cap', () => {
    expect(
      rule.evaluate(context([account({ soloTier: 'CHALLENGER' })], null)),
    ).toBeNull();
  });

  it('fails a player whose other linked account is above the cap', () => {
    const finding = rule.evaluate(
      context([
        account(),
        account({
          id: 'a2',
          summoner: 'Alt',
          soloTier: 'EMERALD',
          soloDivision: 'III',
        }),
      ]),
    );
    expect(finding).toEqual({
      verdict: 'fail',
      reason: 'Otra cuenta vinculada está en Esmeralda III',
    });
  });

  it('asks for a review when no account is ranked', () => {
    expect(
      rule.evaluate(context([account({ soloTier: 'Unranked' })]))?.verdict,
    ).toBe('review');
  });
});

describe('EligibilityService', () => {
  it('keeps the worst verdict and every reason', () => {
    const service = new EligibilityService([
      { evaluate: () => ({ verdict: 'review', reason: 'pocas partidas' }) },
      { evaluate: () => null },
      { evaluate: () => ({ verdict: 'fail', reason: 'sobre el tope' }) },
    ]);
    expect(service.evaluate(context([account()]))).toEqual({
      verdict: 'fail',
      reasons: ['pocas partidas', 'sobre el tope'],
    });
  });

  it('is ok when no rule objects', () => {
    expect(worstVerdict([])).toBe('ok');
  });
});
