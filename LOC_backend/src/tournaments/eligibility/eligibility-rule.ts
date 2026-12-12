/**
 * A tournament's entry check, one rule per criterion. Rules only read data
 * Riot shows publicly for the accounts the player linked themselves; they
 * never guess at hidden MMR or at accounts the player didn't link.
 *
 * To add a criterion (the smurf checks, for one), write a class that
 * implements EligibilityRule and add it to ELIGIBILITY_RULES in
 * tournaments.module.ts: nothing else changes.
 */

// 'review' leaves the call to the creator; 'fail' means the player is out.
export type EligibilityVerdict = 'ok' | 'review' | 'fail';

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
