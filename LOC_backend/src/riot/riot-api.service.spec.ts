import { DiscordService } from '../discord/discord.service';
import {
  BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES,
  rateLimitWaitMs,
  RiotApiService,
} from './riot-api.service';

const NOW = 1_000_000;
// `count` requests spread evenly over the `spanMs` before NOW, oldest first.
const spread = (count: number, spanMs: number) =>
  Array.from(
    { length: count },
    (_, i) => NOW - spanMs + Math.floor((i * spanMs) / count),
  );

describe('rateLimitWaitMs', () => {
  it('lets a request through while both windows have room', () => {
    expect(rateLimitWaitMs(spread(50, 100_000), NOW, 95)).toBe(0);
  });

  it('waits for the oldest request of the last second to age out', () => {
    const burst = Array.from({ length: 18 }, (_, i) => NOW - 600 + i);
    expect(rateLimitWaitMs(burst, NOW, 95)).toBe(400);
  });

  it('waits until one more request fits under the two-minute cap', () => {
    const recent = spread(95, 100_000);
    expect(rateLimitWaitMs(recent, NOW, 95)).toBe(120_000 - (NOW - recent[0]));
  });

  it('holds background work at its lower cap while a user still fits', () => {
    const recent = spread(70, 100_000);
    const gate = recent[70 - BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES];

    expect(rateLimitWaitMs(recent, NOW, 95)).toBe(0);
    expect(
      rateLimitWaitMs(recent, NOW, BACKGROUND_MAX_REQUESTS_PER_TWO_MINUTES),
    ).toBe(120_000 - (NOW - gate));
  });
});

describe('RiotApiService.runInBackground', () => {
  it('applies the background cap to calls made anywhere inside it', async () => {
    const service = new RiotApiService({} as DiscordService);
    const now = Date.now();
    // 70 requests in the last minute: room for a user, none for background.
    (service as unknown as { requestTimestamps: number[] }).requestTimestamps =
      Array.from({ length: 70 }, (_, i) => now - 60_000 + i);
    process.env.RIOT_API_KEY = 'RGAPI-test';
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(() => Promise.resolve(new Response('["LA2_1"]')));
    jest.useFakeTimers({ now, doNotFake: ['nextTick', 'queueMicrotask'] });

    try {
      await service.getMatchIdsByPuuid('LAS', 'puuid-me');
      expect(fetchMock).toHaveBeenCalledTimes(1);

      let backgroundDone = false;
      const background = service
        .runInBackground(() => service.getMatchIdsByPuuid('LAS', 'puuid-me'))
        .then(() => (backgroundDone = true));
      await jest.advanceTimersByTimeAsync(1_000);
      expect(backgroundDone).toBe(false);

      // Once enough of those requests are two minutes old, it goes through.
      await jest.advanceTimersByTimeAsync(60_000);
      await background;
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
      fetchMock.mockRestore();
      delete process.env.RIOT_API_KEY;
    }
  });
});
