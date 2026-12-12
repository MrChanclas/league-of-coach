import { AsyncLocalStorage } from 'node:async_hooks';
import { BadRequestException, Injectable } from '@nestjs/common';
import { sleep } from '../common/sleep';
import { DiscordService } from '../discord/discord.service';

export type RiotAccountDto = {
  puuid: string;
  gameName: string;
  tagLine: string;
};

export type RiotSummonerDto = {
  puuid: string;
  profileIconId: number;
  summonerLevel: number;
};

/** Most match ids Riot's by-puuid ids endpoint returns in one page. */
export const MATCH_IDS_MAX_COUNT = 100;

export type RiotLeagueEntryDto = {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
};

export type RiotLeagueListDto = {
  leagueId: string;
  tier: string;
  name: string;
  queue: string;
  entries: Array<{
    puuid: string;
    leaguePoints: number;
    wins: number;
    losses: number;
  }>;
};

export type RiotMatchParticipantDto = {
  puuid: string;
  participantId: number;
  championName: string;
  championId: number;
  teamPosition: string;
  teamId: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  totalMinionsKilled: number;
  neutralMinionsKilled: number;
  goldEarned: number;
  visionScore: number;
  totalDamageDealtToChampions: number;
  summoner1Id: number;
  summoner1Casts: number;
  summoner2Id: number;
  summoner2Casts: number;
  challenges?: {
    killParticipation?: number;
    teamDamagePercentage?: number;
    soloKills?: number;
    turretTakedowns?: number;
    maxLevelLeadLaneOpponent?: number;
    maxCsAdvantageOnLaneOpponent?: number;
    dragonTakedowns?: number;
    baronTakedowns?: number;
    riftHeraldTakedowns?: number;
    controlWardsPlaced?: number;
  };
  item0: number;
  item1: number;
  item2: number;
  item3: number;
  item4: number;
  item5: number;
  item6: number;
};

export type RiotMatchDto = {
  metadata: {
    matchId: string;
    participants: string[];
  };
  info: {
    gameCreation: number;
    gameDuration: number;
    gameMode: string;
    gameVersion: string;
    queueId: number;
    participants: RiotMatchParticipantDto[];
    teams: Array<{
      teamId: number;
      objectives: {
        dragon: { kills: number };
        baron: { kills: number };
        riftHerald: { kills: number };
      };
    }>;
  };
};

export type RiotMatchTimelineDto = {
  info: {
    frames: Array<{
      timestamp: number;
      participantFrames: Record<
        string,
        { participantId: number; position: { x: number; y: number } }
      >;
      events: Array<{
        type: string;
        timestamp: number;
        victimId?: number;
        killerId?: number;
        position?: { x: number; y: number };
      }>;
    }>;
  };
};

const REGIONAL_HOSTS: Record<string, string> = {
  AMERICAS: 'https://americas.api.riotgames.com',
  EUROPE: 'https://europe.api.riotgames.com',
  ASIA: 'https://asia.api.riotgames.com',
  SEA: 'https://sea.api.riotgames.com',
};

const REGION_BY_SERVER: Record<string, keyof typeof REGIONAL_HOSTS> = {
  BR: 'AMERICAS',
  EUN: 'EUROPE',
  EUW: 'EUROPE',
  JP: 'ASIA',
  KR: 'ASIA',
  LA1: 'AMERICAS',
  LA2: 'AMERICAS',
  LAS: 'AMERICAS',
  LATAM: 'AMERICAS',
  NA: 'AMERICAS',
  OCE: 'SEA',
  OC: 'SEA',
  PH: 'SEA',
  SG: 'SEA',
  TH: 'SEA',
  TR: 'EUROPE',
  TW: 'SEA',
  VN: 'SEA',
  RU: 'EUROPE',
  SEA: 'SEA',
};

const PLATFORM_HOSTS: Record<string, string> = {
  BR: 'https://br1.api.riotgames.com',
  EUN: 'https://eun1.api.riotgames.com',
  EUW: 'https://euw1.api.riotgames.com',
  JP: 'https://jp1.api.riotgames.com',
  KR: 'https://kr.api.riotgames.com',
  LA1: 'https://la1.api.riotgames.com',
  LA2: 'https://la2.api.riotgames.com',
  LAS: 'https://la2.api.riotgames.com',
  LATAM: 'https://la1.api.riotgames.com',
  NA: 'https://na1.api.riotgames.com',
  OCE: 'https://oc1.api.riotgames.com',
  OC: 'https://oc1.api.riotgames.com',
  PH: 'https://ph2.api.riotgames.com',
  SG: 'https://sg2.api.riotgames.com',
  TH: 'https://th2.api.riotgames.com',
  TR: 'https://tr1.api.riotgames.com',
  TW: 'https://tw2.api.riotgames.com',
  VN: 'https://vn2.api.riotgames.com',
  RU: 'https://ru.api.riotgames.com',
};

/**
 * Riot's puuids are tied to the API key that resolved them — rotating the
 * key (e.g. swapping a personal key for a registered app's key) leaves
 * every puuid stored before the rotation undecryptable on Riot's side.
 * Callers holding a stored puuid can use this to detect that specific
 * failure and re-resolve the account instead of surfacing a raw 400.
 */
export function isStalePuuidError(error: unknown): boolean {
  if (!(error instanceof BadRequestException)) return false;
  const response = error.getResponse();
  if (typeof response !== 'object' || response === null) return false;
  const riot = (response as Record<string, unknown>).riot;
  return typeof riot === 'string' && riot.includes('Exception decrypting');
}

// How many times a 429 is waited out before giving up. Riot's own
// Retry-After drives the wait, so these retries cost nothing but time.
const RATE_LIMIT_RETRIES = 3;
// Fallback when a 429 arrives without a Retry-After header; Riot's
// shortest bucket is 2 minutes, so this always clears it.
const DEFAULT_RATE_LIMIT_WAIT_MS = 125_000;
const MAX_REQUESTS_PER_SECOND = 18;
const MAX_REQUESTS_PER_TWO_MINUTES = 95;
// Background work (the scheduled season backfill) stops short of the full
// budget, so a user's own sync - above all a new account's first one - always
// finds room right away instead of queueing behind somebody else's season.
export const BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES = 60;
const TWO_MINUTES_MS = 120_000;

/**
 * How long one more request has to wait so that, counting it, neither the
 * last second nor the last two minutes go over their caps. `timestamps` are
 * this process's earlier requests, oldest first.
 */
export function rateLimitWaitMs(
  timestamps: number[],
  now: number,
  twoMinuteCap: number,
): number {
  const waitFor = (windowMs: number, cap: number) => {
    const inWindow = timestamps.filter((t) => now - t < windowMs);
    if (inWindow.length < cap) return 0;
    // The request that has to age out of the window before one more fits.
    return windowMs - (now - inWindow[inWindow.length - cap]);
  };
  return Math.max(
    waitFor(1_000, MAX_REQUESTS_PER_SECOND),
    waitFor(TWO_MINUTES_MS, twoMinuteCap),
  );
}

const backgroundLane = new AsyncLocalStorage<true>();

/**
 * shortcut: the throttle counts this process's requests only, which covers
 * the key's whole budget because the backend runs as a single Cloud Run
 * instance (--max-instances=1 in deploy.yml). Move the count to a store all
 * instances share (Postgres or Redis) before letting it scale out.
 */
@Injectable()
export class RiotApiService {
  private requestTimestamps: number[] = [];

  /**
   * Runs `work` with the background budget: every Riot call made inside it,
   * however deep, is capped at BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES.
   */
  runInBackground<T>(work: () => Promise<T>): Promise<T> {
    return backgroundLane.run(true, work);
  }

  constructor(private readonly discord: DiscordService) {}

  private getApiKey(): string {
    const apiKey = process.env.RIOT_API_KEY?.trim();

    if (!apiKey || this.isPlaceholderValue(apiKey)) {
      this.discord.notifyIssueThrottled(
        'riot-missing-api-key',
        '⚠️ RIOT_API_KEY no está configurada o es un placeholder — ninguna llamada a Riot va a funcionar.',
      );
      throw new BadRequestException(
        'Falta una RIOT_API_KEY válida en el entorno. Copia tu API key real de Riot Developer y reemplaza el valor placeholder.',
      );
    }

    return apiKey;
  }

  private isPlaceholderValue(value: string) {
    const normalized = value.trim().toLowerCase();
    return (
      normalized.length === 0 ||
      normalized.includes('tu_riot') ||
      normalized.includes('your_riot') ||
      normalized.includes('placeholder') ||
      normalized.includes('example') ||
      normalized.includes('demo')
    );
  }

  getRegionalHost(server: string) {
    const normalized = server.trim().toUpperCase();
    const region = REGION_BY_SERVER[normalized] ?? 'AMERICAS';
    return REGIONAL_HOSTS[region];
  }

  getPlatformHost(server: string) {
    const normalized = server.trim().toUpperCase();
    return PLATFORM_HOSTS[normalized] ?? PLATFORM_HOSTS.LAS;
  }

  private async throttle(): Promise<void> {
    const twoMinuteCap = backgroundLane.getStore()
      ? BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES
      : MAX_REQUESTS_PER_TWO_MINUTES;

    for (;;) {
      const now = Date.now();
      this.requestTimestamps = this.requestTimestamps.filter(
        (timestamp) => now - timestamp < TWO_MINUTES_MS,
      );
      const waitMs = rateLimitWaitMs(this.requestTimestamps, now, twoMinuteCap);
      if (waitMs <= 0) {
        this.requestTimestamps.push(now);
        return;
      }
      await sleep(waitMs);
    }
  }

  private async request<T>(url: string, rateLimitAttempt = 1): Promise<T> {
    await this.throttle();

    const response = await fetch(url, {
      headers: {
        'X-Riot-Token': this.getApiKey(),
      },
    });

    if (!response.ok) {
      // Our own throttle only knows about requests this process made, so a
      // 429 still happens whenever something else is spending the same key's
      // budget (a one-off script, or the old revision still finishing its
      // requests during a deploy). Riot tells us exactly how long to wait in
      // Retry-After, so waiting it out is always better than failing the
      // call and leaving a match unsynced.
      if (response.status === 429 && rateLimitAttempt <= RATE_LIMIT_RETRIES) {
        const retryAfterSeconds = Number(response.headers.get('retry-after'));
        const waitMs = Number.isFinite(retryAfterSeconds)
          ? Math.max(1, retryAfterSeconds) * 1000
          : DEFAULT_RATE_LIMIT_WAIT_MS;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        return this.request<T>(url, rateLimitAttempt + 1);
      }

      const payload = await response.text();

      // 404 is routine (a summoner search that doesn't match anything) and
      // not worth a Discord ping; everything else signals a real problem
      // with the Riot integration itself (bad/expired key, rate limit, Riot
      // outage).
      if (response.status !== 404) {
        this.discord.notifyIssueThrottled(
          `riot-${response.status}`,
          `⚠️ Riot API respondió **${response.status}** en \`${url}\`: ${payload}`,
        );
      }

      throw new BadRequestException({
        message: 'No se pudo completar la solicitud a Riot.',
        status: response.status,
        riot: payload,
      });
    }

    const data: unknown = await response.json();
    return data as T;
  }

  async getAccountByRiotId(
    server: string,
    gameName: string,
    tagLine: string,
  ): Promise<RiotAccountDto> {
    const host = this.getRegionalHost(server);
    return this.request<RiotAccountDto>(
      `${host}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`,
    );
  }

  async getAccountByPuuid(
    server: string,
    puuid: string,
  ): Promise<RiotAccountDto> {
    const host = this.getRegionalHost(server);
    return this.request<RiotAccountDto>(
      `${host}/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`,
    );
  }

  async getSummonerByPuuid(
    server: string,
    puuid: string,
  ): Promise<RiotSummonerDto> {
    const host = this.getPlatformHost(server);
    return this.request<RiotSummonerDto>(
      `${host}/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`,
    );
  }

  async getLeagueEntriesByPuuid(
    server: string,
    puuid: string,
  ): Promise<RiotLeagueEntryDto[]> {
    const host = this.getPlatformHost(server);
    return this.request<RiotLeagueEntryDto[]>(
      `${host}/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`,
    );
  }

  /**
   * Grandmaster and Challenger have no fixed LP threshold — Riot cuts the
   * leaderboard at a dynamic rank (e.g. top 300), not a score — so the only
   * way to know the real, current promotion threshold is the lowest LP
   * actually on this leaderboard right now.
   */
  async getGrandmasterLeague(
    server: string,
    riotQueue: string,
  ): Promise<RiotLeagueListDto> {
    const host = this.getPlatformHost(server);
    return this.request<RiotLeagueListDto>(
      `${host}/lol/league/v4/grandmasterleagues/by-queue/${encodeURIComponent(riotQueue)}`,
    );
  }

  async getChallengerLeague(
    server: string,
    riotQueue: string,
  ): Promise<RiotLeagueListDto> {
    const host = this.getPlatformHost(server);
    return this.request<RiotLeagueListDto>(
      `${host}/lol/league/v4/challengerleagues/by-queue/${encodeURIComponent(riotQueue)}`,
    );
  }

  async getMatchIdsByPuuid(
    server: string,
    puuid: string,
    options: {
      start?: number;
      count?: number;
      queue?: number;
      type?: string;
      /** Epoch SECONDS (not ms), as Riot's match-ids endpoint expects. */
      startTime?: number;
      /** Epoch SECONDS (not ms). Used to page back through history by time
       * instead of by offset, so a backfill can resume exactly where the
       * previous one stopped. */
      endTime?: number;
    } = {},
  ): Promise<string[]> {
    const host = this.getRegionalHost(server);
    const params = new URLSearchParams();
    params.set('start', String(options.start ?? 0));
    params.set(
      'count',
      String(Math.min(options.count ?? 10, MATCH_IDS_MAX_COUNT)),
    );
    if (options.queue) {
      params.set('queue', String(options.queue));
    }
    if (options.type) {
      params.set('type', options.type);
    }
    if (options.startTime !== undefined) {
      params.set(
        'startTime',
        String(Math.max(0, Math.floor(options.startTime))),
      );
    }
    if (options.endTime !== undefined) {
      params.set('endTime', String(Math.max(0, Math.floor(options.endTime))));
    }

    return this.request<string[]>(
      `${host}/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?${params.toString()}`,
    );
  }

  async getMatchById(server: string, matchId: string): Promise<RiotMatchDto> {
    const host = this.getRegionalHost(server);
    return this.request<RiotMatchDto>(
      `${host}/lol/match/v5/matches/${encodeURIComponent(matchId)}`,
    );
  }

  async getMatchTimeline(
    server: string,
    matchId: string,
  ): Promise<RiotMatchTimelineDto> {
    const host = this.getRegionalHost(server);
    return this.request<RiotMatchTimelineDto>(
      `${host}/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`,
    );
  }
}
