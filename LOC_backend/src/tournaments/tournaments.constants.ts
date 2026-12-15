// Only these servers for now (see the project notes on tournaments).
export const TOURNAMENT_SERVERS = ['LAS', 'LAN'] as const;
export type TournamentServer = (typeof TOURNAMENT_SERVERS)[number];

// Capped at 16: every new player costs Riot API budget (see riot-api.service.ts).
export const TEAM_SIZE_OPTIONS = [8, 16] as const;

// 'open': listed, anyone eligible signs up. 'invite': only with the private link.
export const ENTRY_MODES = ['open', 'invite'] as const;

// Games per series (best of N).
export const SERIES_OPTIONS = [1, 3, 5] as const;

// Five starters plus one optional substitute.
// Riot's Tournaments API policy: at least 20 players (4 teams of 5).
export const MIN_BRACKET_TEAMS = 4;

export const TEAM_MIN_PLAYERS = 5;
export const TEAM_MAX_PLAYERS = 6;

// Official Spanish (LAS/LAN) tier names, for the reasons shown to creators.
export const TIER_LABELS_ES: Record<string, string> = {
  IRON: 'Hierro',
  BRONZE: 'Bronce',
  SILVER: 'Plata',
  GOLD: 'Oro',
  PLATINUM: 'Platino',
  EMERALD: 'Esmeralda',
  DIAMOND: 'Diamante',
  MASTER: 'Maestro',
  GRANDMASTER: 'Gran Maestro',
  CHALLENGER: 'Retador',
};
