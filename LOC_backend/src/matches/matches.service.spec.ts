import { Test } from '@nestjs/testing';
import { DiscordService } from '../discord/discord.service';
import { PrismaService } from '../prisma/prisma.service';
import { RankSnapshotsService } from '../rank-snapshots/rank-snapshots.service';
import { PuuidRefreshService } from '../riot/puuid-refresh.service';
import { RiotApiService } from '../riot/riot-api.service';
import { MatchIngestService } from './match-ingest.service';
import { MatchesService } from './matches.service';
import { PAGE_SIZE } from './sync-budgets';

jest.mock('../common/sleep', () => ({ sleep: () => Promise.resolve() }));

const page = (prefix: string) =>
  Array.from({ length: PAGE_SIZE }, (_, i) => `${prefix}_${i}`);

describe('MatchesService.syncAccount', () => {
  let service: MatchesService;

  const prismaMock = {
    lolAccount: { findUnique: jest.fn(), update: jest.fn() },
    matchParticipant: { count: jest.fn() },
  };
  const riotMock = { getMatchIdsByPuuid: jest.fn() };
  const ingestMock = {
    resolvePageIds: jest.fn(),
    storeNewMatches: jest.fn(),
    oldestGameCreation: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prismaMock.lolAccount.findUnique.mockResolvedValue({
      id: 'acc-1',
      server: 'LAS',
      puuid: 'puuid-me',
      summoner: 'Me',
      tag: 'LAS',
      seasonBackfillCursor: null,
      seasonBackfillDoneFor: null,
    });
    // Every page Riot returns is entirely new and stores cleanly, each one
    // reaching a day further back (still inside the season).
    let daysBack = 0;
    ingestMock.resolvePageIds.mockImplementation(
      (_id: string, _puuid: string, ids: string[]) =>
        Promise.resolve({ newIds: ids, relinked: 0 }),
    );
    ingestMock.storeNewMatches.mockImplementation(
      (_account: unknown, _puuid: string, ids: string[]) =>
        Promise.resolve({ synced: ids.length, failed: 0 }),
    );
    ingestMock.oldestGameCreation.mockImplementation(() => {
      daysBack += 1;
      return Promise.resolve(new Date(Date.now() - daysBack * 86_400_000));
    });

    const module = await Test.createTestingModule({
      providers: [
        MatchesService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: RiotApiService, useValue: riotMock },
        { provide: MatchIngestService, useValue: ingestMock },
        {
          provide: RankSnapshotsService,
          useValue: { refreshAccountRank: jest.fn() },
        },
        { provide: DiscordService, useValue: { notifySession: jest.fn() } },
        { provide: PuuidRefreshService, useValue: {} },
      ],
    }).compile();
    service = module.get(MatchesService);
  });

  it('stops a new account’s first sync at its newest games, with timelines', async () => {
    prismaMock.matchParticipant.count.mockResolvedValue(0);
    riotMock.getMatchIdsByPuuid.mockResolvedValue(page('LA2_new'));

    const result = await service.syncAccount('acc-1');

    // One list page, no backfill page: the season continues next call.
    expect(riotMock.getMatchIdsByPuuid).toHaveBeenCalledTimes(1);
    expect(ingestMock.storeNewMatches).toHaveBeenCalledTimes(1);
    expect(ingestMock.storeNewMatches).toHaveBeenCalledWith(
      expect.anything(),
      'puuid-me',
      page('LA2_new'),
      { withTimeline: true },
    );
    expect(result.synced).toBe(PAGE_SIZE);
    expect(result.seasonBackfill.done).toBe(false);
    // The cursor still moves to the oldest of those games, so the backfill
    // resumes right below them.
    expect(prismaMock.lolAccount.update).toHaveBeenCalledWith({
      where: { id: 'acc-1' },
      data: {
        seasonBackfillCursor: expect.any(Date) as Date,
        seasonBackfillDoneFor: null,
      },
    });
  });

  it('backfills older games without timelines once the account has history', async () => {
    prismaMock.matchParticipant.count.mockResolvedValue(PAGE_SIZE);
    prismaMock.lolAccount.findUnique.mockResolvedValue({
      id: 'acc-1',
      server: 'LAS',
      puuid: 'puuid-me',
      summoner: 'Me',
      tag: 'LAS',
      seasonBackfillCursor: new Date(Date.now() - 86_400_000),
      seasonBackfillDoneFor: null,
    });
    riotMock.getMatchIdsByPuuid
      // Top-up: the newest page is already stored, so it is caught up.
      .mockResolvedValueOnce(page('LA2_known'))
      .mockResolvedValueOnce(page('LA2_old'));
    ingestMock.resolvePageIds
      .mockResolvedValueOnce({ newIds: [], relinked: 0 })
      .mockImplementationOnce((_id: string, _puuid: string, ids: string[]) =>
        Promise.resolve({ newIds: ids, relinked: 0 }),
      );

    await service.syncAccount('acc-1');

    expect(ingestMock.storeNewMatches).toHaveBeenLastCalledWith(
      expect.anything(),
      'puuid-me',
      page('LA2_old'),
      { withTimeline: false },
    );
  });
});
