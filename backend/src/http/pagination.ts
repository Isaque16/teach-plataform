import { t } from 'elysia';
import { gt, lt, asc, desc, type AnyColumn } from 'drizzle-orm';

const cursorPaginationSchema = t.Object({
  limit: t.Numeric({ default: 10, minimum: 1, maximum: 100 }),
  cursor: t.Optional(t.Numeric())
});

const DEFAULT_LIMIT = 10;

function getCursorPagination<TCursor = number>(
  cursor: TCursor | undefined,
  cursorColumn: AnyColumn,
  limit: number = DEFAULT_LIMIT,
  order: 'asc' | 'desc' = 'asc'
) {
  return {
    limit: limit + 1,

    where: cursor
      ? (order === 'asc' ? gt(cursorColumn, cursor) : lt(cursorColumn, cursor))
      : undefined,

    orderBy: order === 'asc' ? [asc(cursorColumn)] : [desc(cursorColumn)],
  };
}

function buildCursorResponse<T>(
  data: T[],
  limit: number = DEFAULT_LIMIT,
  cursorKey: keyof T = 'id' as keyof T
): {
  data: T[];
  meta: {
    nextCursor: T[keyof T] | null;
    hasNextPage: boolean;
  };
} {
  const hasNextPage = data.length > limit;
  const edges = hasNextPage ? data.slice(0, -1) : data;

  const nextCursor = hasNextPage ? edges[edges.length - 1][cursorKey] : null;

  return {
    data,
    meta: {
      nextCursor,
      hasNextPage,
    },
  };
}

export { cursorPaginationSchema, getCursorPagination, buildCursorResponse }
