import type { AccountPurpose } from './dashboard'

export type StrikeSeverity = 'leve' | 'moderado' | 'grave'

export type AdminAccountSummary = {
  id: string
  summoner: string
  tag: string
  server: string
  soloTier: string
  soloDivision: string
  soloLp: number
}

export type AdminStanding = {
  activePoints: number
  banned: boolean
  bannedUntil: string | null
}

export type AdminOverview = {
  users: number
  accounts: number
  creators: number
  openTournaments: number
  usersWithStrikes: number
  bannedUsers: number
}

export type AdminUser = AdminStanding & {
  id: string
  name: string
  email: string
  role: AdminUserRole
  // Null until they answer "¿Para qué vienes?".
  accountPurpose: AccountPurpose | null
  discordUsername: string | null
  createdAt: string
  // Set when the admin approves them to open tournaments.
  creatorApprovedAt: string | null
  accounts: AdminAccountSummary[]
}

export type AdminUserRole = 'user' | 'admin'

export type AdminUserUpdate = Partial<{ name: string; role: AdminUserRole; accountPurpose: AccountPurpose }>

export type AdminStrike = {
  id: string
  severity: StrikeSeverity
  points: number
  reason: string
  createdAt: string
  expiresAt: string
  revokedAt: string | null
  reportId: string | null
  // Computed by the backend: neither revoked nor expired.
  active: boolean
}

export type AdminLoginResponse = {
  token: string
  expiresAt: string
}
