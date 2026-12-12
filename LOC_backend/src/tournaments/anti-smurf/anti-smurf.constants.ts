// Every threshold of the anti-smurf engine, kept here so tuning one is a
// one-line change.

// Level 50 or under (level 0 means Riot never told us, so it doesn't count).
export const SMURF_MAX_LEVEL = 50;

// Solo/Duo winrate this season, only once the sample says something.
export const SMURF_MIN_WINRATE = 0.65;
export const SMURF_MIN_GAMES = 20;

// A break this long without Solo/Duo games.
export const SMURF_INACTIVITY_DAYS = 90;

// Level alone is a mild hint; winrate weighs the most.
export const SMURF_WEIGHTS = { level: 1, inactivity: 2, winrate: 3 } as const;

// From this score on it's a warning for the creator; below it, a mild notice.
export const SMURF_WARNING_SCORE = 2;

// Data refreshed from Riot at entry is reused for this long, so a team
// signing up in a row doesn't spend the key twice on the same account.
export const ENTRY_CHECK_MAX_AGE_MS = 60 * 60 * 1000;
