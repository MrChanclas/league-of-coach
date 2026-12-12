export type TournamentServer = 'LAS' | 'LAN'
export type TournamentStatus = 'open' | 'in_progress' | 'finished'
export type TeamStatus = 'pending' | 'approved' | 'rejected'
// Only 'fail' keeps a player out; the rest are notices for the creator.
export type EligibilityVerdict = 'ok' | 'notice' | 'review' | 'suspect' | 'fail'
// 'open': listed, anyone eligible signs up. 'invite': only with the private link.
export type EntryMode = 'open' | 'invite'

type TournamentBase = {
  slug: string
  name: string
  server: TournamentServer
  // Highest tier allowed (Riot's English key); null = sin tope.
  rankCap: string | null
  maxTeams: number
  registrationClosesAt: string
  startsAt: string
}

// Games per series (best of N): the final can have its own length.
type Series = { bestOf: number; finalBestOf: number }

export type OpenTournament = TournamentBase & {
  creatorName: string
  teamCount: number
}

export type CreatedTournament = TournamentBase &
  Series & {
    id: string
    rules: string
    status: TournamentStatus
    entryMode: EntryMode
    // The private link's code, only for invite-only tournaments.
    accessCode: string | null
    teamCounts: Record<TeamStatus, number>
  }

export type MyTeam = {
  memberId: string
  id: string
  name: string
  status: TeamStatus
  reviewNote: string | null
  isCaptain: boolean
  inviteCode: string | null
  tournament: { slug: string; name: string; server: TournamentServer; startsAt: string; status: TournamentStatus }
  members: { id: string; riotId: string; isCaptain: boolean; isMe: boolean }[]
}

export type MyFreeAgentEntry = {
  id: string
  roles: string[]
  riotId: string
  tournament: { slug: string; name: string; server: TournamentServer; startsAt: string; status: TournamentStatus }
}

export type MyTournaments = {
  isCreator: boolean
  created: CreatedTournament[]
  teams: MyTeam[]
  freeAgent: MyFreeAgentEntry[]
}

export type BracketMatch = {
  id: string
  round: number
  position: number
  teamAId: string | null
  teamBId: string | null
  winnerId: string | null
  // Games won in the series, once the creator records the result.
  scoreA: number | null
  scoreB: number | null
}

export type PublicTeam = {
  id: string
  name: string
  status: TeamStatus
  playerCount: number
  captainRiotId: string | null
}

export type PublicTournament = TournamentBase &
  Series & {
    id: string
    rules: string
    status: TournamentStatus
    entryMode: EntryMode
    // Whether this visitor may sign up: always in open tournaments, with the private link in the rest.
    canRegister: boolean
    creatorName: string
    teams: PublicTeam[]
    matches: BracketMatch[]
  }

export type TeamInvite = {
  id: string
  name: string
  status: TeamStatus
  playerCount: number
  tournament: { slug: string; name: string; server: TournamentServer; rankCap: string | null }
}

type PlayerCheck = {
  riotId: string
  soloTier: string
  soloDivision: string
  summonerLevel: number
  soloGames: number
  soloWinrate: number | null
  eligibility: { verdict: EligibilityVerdict; reasons: string[] }
}

export type ReviewPlayer = PlayerCheck & { id: string; isCaptain: boolean }

export type ReviewFreeAgent = PlayerCheck & { id: string; roles: string[]; discord: string | null }

export type ReviewTeam = {
  id: string
  name: string
  status: TeamStatus
  reviewNote: string | null
  captainDiscord: string | null
  verdict: EligibilityVerdict
  players: ReviewPlayer[]
}

export type TournamentReview = {
  tournament: Omit<CreatedTournament, 'teamCounts'>
  freeAgents: ReviewFreeAgent[]
  teams: ReviewTeam[]
}

export type CreateTournamentInput = {
  name: string
  server: TournamentServer
  rankCap: string | null
  maxTeams: number
  registrationClosesAt: string
  startsAt: string
  rules: string
  entryMode: EntryMode
  bestOf: number
  finalBestOf: number
}

export type ReviewDecision = 'approve' | 'reject' | 'changes'

export type Standing = {
  activePoints: number
  banned: boolean
  bannedUntil: string | null
  strikes: { id: string; severity: string; points: number; reason: string; createdAt: string; expiresAt: string }[]
}
