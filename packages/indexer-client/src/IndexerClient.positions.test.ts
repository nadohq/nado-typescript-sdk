import { describe, expect, it, jest } from '@jest/globals';
import { toBigNumber } from '@nadohq/shared';
import { IndexerClient } from './IndexerClient';
import { IndexerPosition } from './types';

const SUBACCOUNT = {
  subaccountOwner: '0x1ccefc7ac266858840ffb0a206c1f1da30fe98fd',
  subaccountName: 'default',
};

function closedPosition(closeId: string, productId: number): IndexerPosition {
  return {
    productId,
    openId: toBigNumber(closeId).minus(10).toFixed(),
    closeId,
  } as unknown as IndexerPosition;
}

// Newest close first, as the archive returns them with `order_by_close_id`. A tx can close
// several positions at once (ex. a spread liquidation), so some share a `closeId`.
const POSITIONS = [
  closedPosition('110', 2),
  closedPosition('109', 4),
  closedPosition('109', 8),
  closedPosition('108', 2),
  closedPosition('107', 4),
  closedPosition('106', 2),
  closedPosition('106', 4),
  closedPosition('106', 8),
  closedPosition('105', 8),
];

/**
 * Stubs `getPositions` with the archive's semantics: `startCursor` is an inclusive max `closeId`,
 * `limit` is clamped to 500, and once `limit` positions are collected, the rest of the last
 * position's `closeId` group is appended.
 */
function createClient(positions: IndexerPosition[] = POSITIONS) {
  const client = new IndexerClient({ url: 'http://localhost' });
  jest.spyOn(client, 'getPositions').mockImplementation((params) => {
    const remaining = positions.filter(
      (position) =>
        params.startCursor == null ||
        toBigNumber(position.closeId).lte(params.startCursor),
    );
    let end = Math.min(params.limit ?? 100, 500, remaining.length);
    while (
      end > 0 &&
      end < remaining.length &&
      remaining[end].closeId === remaining[end - 1].closeId
    ) {
      end++;
    }
    return Promise.resolve({ positions: remaining.slice(0, end), events: [] });
  });
  return client;
}

function getPositionsCalls(client: IndexerClient) {
  return jest
    .spyOn(client, 'getPositions')
    .mock.calls.map(([params]) => params);
}

function positionKey(position: IndexerPosition) {
  return `${position.closeId}:${position.productId}`;
}

async function paginateAll(client: IndexerClient, limit: number) {
  const pages: string[][] = [];
  let startCursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit,
      startCursor,
    });
    pages.push(response.positions.map(positionKey));
    if (!response.meta.hasMore) {
      return pages;
    }
    startCursor = response.meta.nextCursor;
  }
  throw Error(`Pagination did not finish, stuck at cursor ${startCursor}`);
}

const ALL_POSITIONS = POSITIONS.map(positionKey);

describe('IndexerClient.getPaginatedSubaccountClosedPositions', () => {
  it.each([1, 2, 3, 4, 5, 9, 10])(
    'returns every closed position exactly once with limit %i',
    async (limit) => {
      const pages = await paginateAll(createClient(), limit);
      expect(pages.flat()).toEqual(ALL_POSITIONS);
      expect(pages.filter((page) => page.length === 0)).toEqual([]);
    },
  );

  it('does not split positions closed by one tx across pages', async () => {
    const client = createClient();
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 2,
    });

    expect(response.positions.map(positionKey)).toEqual([
      '110:2',
      '109:4',
      '109:8',
    ]);
    expect(response.meta).toEqual({ hasMore: true, nextCursor: '108' });
    // The fetch ends on the 109 group, so a second request checks for older positions
    expect(getPositionsCalls(client)).toHaveLength(2);
  });

  it('makes one request when a position after the cut is already fetched', async () => {
    const client = createClient();
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 1,
      startCursor: '108',
    });

    expect(response.positions.map(positionKey)).toEqual(['108:2']);
    expect(response.meta).toEqual({ hasMore: true, nextCursor: '107' });
    expect(getPositionsCalls(client)).toHaveLength(1);
  });

  it('returns a group larger than the limit whole', async () => {
    const response = await createClient().getPaginatedSubaccountClosedPositions(
      {
        ...SUBACCOUNT,
        limit: 1,
        startCursor: '106',
      },
    );

    expect(response.positions.map(positionKey)).toEqual([
      '106:2',
      '106:4',
      '106:8',
    ]);
    expect(response.meta).toEqual({ hasMore: true, nextCursor: '105' });
  });

  it('reports a next page when the cut extends a group to the end of the response', async () => {
    // Fetches 107, 106, 106; the server appends the last 106, so the cut takes every row
    const client = createClient();
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 2,
      startCursor: '107',
      productIds: [2, 4, 8],
    });

    expect(response.positions.map(positionKey)).toEqual([
      '107:4',
      '106:2',
      '106:4',
      '106:8',
    ]);
    expect(response.meta).toEqual({ hasMore: true, nextCursor: '105' });
    expect(getPositionsCalls(client)[1]).toEqual({
      subaccount: SUBACCOUNT,
      productIds: [2, 4, 8],
      open: false,
      orderByCloseId: true,
      startCursor: '105',
      limit: 1,
    });
  });

  it('passes the max timestamp to every request', async () => {
    const client = createClient();
    await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 2,
      maxTimestampInclusive: 1796860799,
    });

    expect(
      getPositionsCalls(client).map(
        ({ maxTimestampInclusive }) => maxTimestampInclusive,
      ),
    ).toEqual([1796860799, 1796860799]);
  });

  it('does not report a next page when the last group ends the history', async () => {
    const client = createClient([
      closedPosition('107', 4),
      closedPosition('106', 2),
      closedPosition('106', 4),
    ]);
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 2,
    });

    expect(response.positions.map(positionKey)).toEqual([
      '107:4',
      '106:2',
      '106:4',
    ]);
    expect(response.meta).toEqual({ hasMore: false, nextCursor: undefined });
    expect(getPositionsCalls(client)).toHaveLength(2);
  });

  it('reports a next page at the max limit when the server clamps the fetch', async () => {
    const positions = Array.from({ length: 501 }, (_, index) =>
      closedPosition(String(1000 - index), 2),
    );
    const client = createClient(positions);
    const response = await client.getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 500,
    });

    expect(response.positions).toHaveLength(500);
    expect(response.meta).toEqual({ hasMore: true, nextCursor: '500' });
    expect(getPositionsCalls(client).map(({ limit }) => limit)).toEqual([
      500, 1,
    ]);
  });

  it('propagates errors from the request for older positions', async () => {
    const client = createClient();
    jest
      .spyOn(client, 'getPositions')
      .mockResolvedValueOnce({
        positions: [
          closedPosition('107', 4),
          closedPosition('106', 2),
          closedPosition('106', 4),
        ],
        events: [],
      })
      .mockRejectedValueOnce(Error('Rate limited'));

    await expect(
      client.getPaginatedSubaccountClosedPositions({
        ...SUBACCOUNT,
        limit: 2,
      }),
    ).rejects.toThrow('Rate limited');
  });

  it('does not report a next page when the total is an exact multiple of the limit', async () => {
    const pages = await paginateAll(
      createClient([
        closedPosition('4', 2),
        closedPosition('3', 2),
        closedPosition('2', 2),
        closedPosition('1', 2),
      ]),
      2,
    );

    expect(pages).toEqual([
      ['4:2', '3:2'],
      ['2:2', '1:2'],
    ]);
  });

  it('returns no cursor for an empty response', async () => {
    const response = await createClient(
      [],
    ).getPaginatedSubaccountClosedPositions({
      ...SUBACCOUNT,
      limit: 2,
    });

    expect(response.positions).toEqual([]);
    expect(response.meta).toEqual({ hasMore: false, nextCursor: undefined });
  });
});
