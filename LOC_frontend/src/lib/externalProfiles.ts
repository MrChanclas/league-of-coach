// OP.GG and League of Graphs already cover full match history, so LoC links
// out instead of repeating it. Both use the server name in lowercase as the
// region (las, lan, na, euw…).
type RiotIdentity = { summoner: string; tag: string; server: string }

const riotIdPath = ({ summoner, tag }: RiotIdentity) => encodeURIComponent(`${summoner}-${tag}`)

export function opggProfileUrl(account: RiotIdentity) {
  return `https://www.op.gg/summoners/${account.server.toLowerCase()}/${riotIdPath(account)}`
}

export function leagueOfGraphsProfileUrl(account: RiotIdentity) {
  return `https://www.leagueofgraphs.com/summoner/${account.server.toLowerCase()}/${riotIdPath(account)}`
}

/** "LA2_1534412345" → League of Graphs' page for that game. */
export function leagueOfGraphsMatchUrl(server: string, matchId: string) {
  const gameId = matchId.split('_').pop() ?? matchId
  return `https://www.leagueofgraphs.com/match/${server.toLowerCase()}/${gameId}`
}
