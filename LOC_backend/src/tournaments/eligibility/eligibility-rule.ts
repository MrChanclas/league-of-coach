/**
 * A tournament's entry check, one rule per criterion. Rules only read data
 * Riot shows publicly for the accounts the player linked themselves; they
 * never guess at hidden MMR or at accounts the player didn't link.
 *
 * To add a criterion, write a class that implements EligibilityRule and add
 * it to ELIGIBILITY_RULES in tournaments.module.ts: nothing else changes.
 */

// From mildest to worst. Only 'fail' keeps a player out; the rest are
// notices for the creator, who decides when approving the team.
export type EligibilityVerdict =
  'ok' | 'notice' | 'review' | 'suspect' | 'fail';

export type EligibilityFinding = {
  verdict: Exclude<EligibilityVerdict, 'ok'>;
  reason: string;
};

export type LinkedAccount = {
  id: string;
  summoner: string;
  tag: string;
  server: string;
  summonerLevel: number;
  soloTier: string;
  soloDivision: string;
  soloLp: number;
  soloWins: number;
  soloLosses: number;
  rankedInactivity: string | null;
};

export type EligibilityContext = {
  tournament: { server: string; rankCap: string | null };
  // The account the player entered the tournament with.
  account: LinkedAccount;
  // Every account the player linked, the entered one included.
  linkedAccounts: LinkedAccount[];
};

export interface EligibilityRule {
  evaluate(context: EligibilityContext): EligibilityFinding | null;
}

export const ELIGIBILITY_RULES = Symbol('ELIGIBILITY_RULES');
