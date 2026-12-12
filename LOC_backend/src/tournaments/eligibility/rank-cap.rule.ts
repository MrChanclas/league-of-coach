import { rankValue, TIER_ORDER } from '../../common/rank-order';
import { TIER_LABELS_ES } from '../tournaments.constants';
import type {
  EligibilityContext,
  EligibilityFinding,
  EligibilityRule,
  LinkedAccount,
} from './eligibility-rule';

const APEX_TIERS = new Set(['MASTER', 'GRANDMASTER', 'CHALLENGER']);

function tierIndex(tier: string) {
  return TIER_ORDER.indexOf(tier.toUpperCase() as (typeof TIER_ORDER)[number]);
}

function rankLabel(account: LinkedAccount) {
  const tier = account.soloTier.toUpperCase();
  const label = TIER_LABELS_ES[tier] ?? account.soloTier;
  return APEX_TIERS.has(tier) ? label : `${label} ${account.soloDivision}`;
}

/**
 * No linked account may be above the cap in Solo/Duo: with several, the
 * highest one counts, whatever the server.
 */
export class RankCapRule implements EligibilityRule {
  evaluate({
    tournament,
    account,
    linkedAccounts,
  }: EligibilityContext): EligibilityFinding | null {
    if (!tournament.rankCap) return null;
    const cap = tierIndex(tournament.rankCap);

    const highest = [...linkedAccounts].sort(
      (a, b) =>
        rankValue(b.soloTier, b.soloDivision) -
        rankValue(a.soloTier, a.soloDivision),
    )[0];
    if (!highest || tierIndex(highest.soloTier) < 0) {
      return {
        verdict: 'review',
        reason:
          'Ninguna cuenta vinculada tiene rango en Solo/Duo esta temporada',
      };
    }
    if (tierIndex(highest.soloTier) <= cap) return null;

    return {
      verdict: 'fail',
      reason:
        highest.id === account.id
          ? `La cuenta está en ${rankLabel(highest)}, por encima del tope`
          : // Not the other account's Riot ID: the creator only needs its rank.
            `Otra cuenta vinculada está en ${rankLabel(highest)}`,
    };
  }
}
