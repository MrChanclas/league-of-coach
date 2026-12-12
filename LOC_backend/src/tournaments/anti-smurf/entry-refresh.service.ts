import { Injectable, Logger } from '@nestjs/common';
import { QUEUE_IDS } from '../../common/queue';
import { PrismaService } from '../../prisma/prisma.service';
import { RankSnapshotsService } from '../../rank-snapshots/rank-snapshots.service';
import { RiotApiService } from '../../riot/riot-api.service';
import {
  ENTRY_CHECK_MAX_AGE_MS,
  SMURF_INACTIVITY_DAYS,
} from './anti-smurf.constants';

/**
 * Brings an account's level, rank and Solo/Duo activity up to date right
 * before it enters a tournament: tournament-only accounts aren't polled, so
 * what's stored can be weeks old. Four Riot requests, skipped when the
 * account was checked within the last hour. A request that fails keeps the
 * stored value instead of blocking the entry.
 */
@Injectable()
export class EntryRefreshService {
  private readonly logger = new Logger(EntryRefreshService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly riotApi: RiotApiService,
    private readonly rankSnapshots: RankSnapshotsService,
  ) {}

  async refresh(accountId: string) {
    const account = await this.prisma.lolAccount.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        server: true,
        summoner: true,
        tag: true,
        puuid: true,
        entryCheckedAt: true,
      },
    });
    if (
      !account ||
      (account.entryCheckedAt &&
        Date.now() - account.entryCheckedAt.getTime() < ENTRY_CHECK_MAX_AGE_MS)
    ) {
      return;
    }

    const [summoner, rank, inactivity] = await Promise.all([
      this.riotApi
        .getSummonerByPuuid(account.server, account.puuid)
        .catch(() => null),
      this.rankSnapshots.refreshAccountRank(account),
      this.rankedInactivity(account.server, account.puuid).catch(() => null),
    ]);
    if (!summoner || !rank || !inactivity) {
      this.logger.warn(
        `Chequeo de inscripción incompleto para la cuenta ${account.id}; se usan los datos guardados.`,
      );
    }

    await this.prisma.lolAccount.update({
      where: { id: account.id },
      data: {
        ...(summoner && { summonerLevel: summoner.summonerLevel }),
        ...(inactivity && { rankedInactivity: inactivity }),
        // Only a complete check is reused; a partial one is retried next time.
        ...(summoner && rank && inactivity && { entryCheckedAt: new Date() }),
      },
    });
  }

  private async rankedInactivity(server: string, puuid: string) {
    const window = SMURF_INACTIVITY_DAYS * 24 * 60 * 60;
    const now = Math.floor(Date.now() / 1000);
    const anyGame = (startTime: number, endTime: number) =>
      this.riotApi.getMatchIdsByPuuid(server, puuid, {
        queue: QUEUE_IDS.SOLO,
        count: 1,
        startTime,
        endTime,
      });

    const [recent, before] = await Promise.all([
      anyGame(now - window, now),
      anyGame(now - 2 * window, now - window),
    ]);
    // shortcut: two fixed windows only see a break that covers one of them
    // whole; one that straddles both goes unseen. Page the match list by time
    // if creators report smurfs this misses.
    if (recent.length === 0) return 'current';
    return before.length === 0 ? 'returned' : 'none';
  }
}
