import type {
  EligibilityContext,
  EligibilityFinding,
  EligibilityRule,
  LinkedAccount,
} from '../eligibility/eligibility-rule';
import {
  SMURF_INACTIVITY_DAYS,
  SMURF_MAX_LEVEL,
  SMURF_MIN_GAMES,
  SMURF_MIN_WINRATE,
  SMURF_WARNING_SCORE,
  SMURF_WEIGHTS,
} from './anti-smurf.constants';

/** One sign of a smurf: what it weighs and, when present, how to describe it. */
export type SmurfSignal = {
  weight: number;
  detect(account: LinkedAccount): string | null;
};

const INACTIVITY_MONTHS = Math.round(SMURF_INACTIVITY_DAYS / 30);

export const LOW_LEVEL: SmurfSignal = {
  weight: SMURF_WEIGHTS.level,
  detect: ({ summonerLevel }) =>
    summonerLevel > 0 && summonerLevel <= SMURF_MAX_LEVEL
      ? `nivel ${summonerLevel}`
      : null,
};

export const RANKED_INACTIVITY: SmurfSignal = {
  weight: SMURF_WEIGHTS.inactivity,
  detect: ({ rankedInactivity }) => {
    if (rankedInactivity === 'current') {
      return `sin Solo/Duo en los últimos ${INACTIVITY_MONTHS} meses`;
    }
    if (rankedInactivity === 'returned') {
      return `volvió tras ${INACTIVITY_MONTHS} meses o más sin Solo/Duo`;
    }
    return null;
  },
};

export const HIGH_WINRATE: SmurfSignal = {
  weight: SMURF_WEIGHTS.winrate,
  detect: ({ soloWins, soloLosses }) => {
    const games = soloWins + soloLosses;
    if (games < SMURF_MIN_GAMES) return null;
    const winrate = soloWins / games;
    return winrate >= SMURF_MIN_WINRATE
      ? `${Math.round(winrate * 100)}% de winrate en ${games} partidas`
      : null;
  },
};

/**
 * The anti-smurf engine. Each signal adds its weight; the total decides how
 * loud the notice to the creator is. It never keeps anyone out: a false
 * positive would shut out an honest player with no way to appeal, so the
 * creator makes the call when approving the team.
 */
export class AntiSmurfRule implements EligibilityRule {
  constructor(
    private readonly signals: SmurfSignal[] = [
      LOW_LEVEL,
      RANKED_INACTIVITY,
      HIGH_WINRATE,
    ],
  ) {}

  evaluate({ account }: EligibilityContext): EligibilityFinding | null {
    const found = this.signals.flatMap((signal) => {
      const reason = signal.detect(account);
      return reason ? [{ weight: signal.weight, reason }] : [];
    });
    if (found.length === 0) return null;

    const score = found.reduce((total, signal) => total + signal.weight, 0);
    const maxScore = this.signals.reduce((total, s) => total + s.weight, 0);
    const detail = `${found.map((signal) => signal.reason).join(', ')} (puntaje ${score}/${maxScore})`;

    if (found.length === this.signals.length) {
      return {
        verdict: 'suspect',
        reason: `Revisión recomendada: ${detail}. Revisa la cuenta antes de aprobar`,
      };
    }
    if (score >= SMURF_WARNING_SCORE) {
      return { verdict: 'review', reason: `Revisión sugerida: ${detail}` };
    }
    return { verdict: 'notice', reason: `Dato a considerar: ${detail}` };
  }
}
