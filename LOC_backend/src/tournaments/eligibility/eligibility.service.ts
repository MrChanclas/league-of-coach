import { Inject, Injectable } from '@nestjs/common';
import {
  ELIGIBILITY_RULES,
  type EligibilityContext,
  type EligibilityRule,
  type EligibilityVerdict,
} from './eligibility-rule';

const SEVERITY: Record<EligibilityVerdict, number> = {
  ok: 0,
  notice: 1,
  review: 2,
  suspect: 3,
  fail: 4,
};

export function worstVerdict(verdicts: EligibilityVerdict[]) {
  return verdicts.reduce<EligibilityVerdict>(
    (worst, verdict) => (SEVERITY[verdict] > SEVERITY[worst] ? verdict : worst),
    'ok',
  );
}

/** Runs every registered rule on one player and keeps the worst verdict. */
@Injectable()
export class EligibilityService {
  constructor(
    @Inject(ELIGIBILITY_RULES) private readonly rules: EligibilityRule[],
  ) {}

  evaluate(context: EligibilityContext) {
    const findings = this.rules
      .map((rule) => rule.evaluate(context))
      .filter((finding) => finding !== null);
    return {
      verdict: worstVerdict(findings.map((finding) => finding.verdict)),
      reasons: findings.map((finding) => finding.reason),
    };
  }
}
