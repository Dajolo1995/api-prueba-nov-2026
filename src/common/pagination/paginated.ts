import type { PaginationQueryDto } from './pagination-query.dto';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Response shape of every list endpoint. */
export type Paginated<T> = { data: T[]; meta: PaginationMeta };

/** skip/take for a page, ready to spread into a Prisma findMany. */
export const pageWindow = ({
  page,
  limit,
}: PaginationQueryDto): { skip: number; take: number } => ({
  skip: (page - 1) * limit,
  take: limit,
});

/** Builds a Paginated<R> from the [rows, total] pair of a findMany + count transaction. */
export const toPaginated = <E, R>(
  [rows, total]: [E[], number],
  { page, limit }: PaginationQueryDto,
  map: (row: E) => R,
): Paginated<R> => ({
  data: rows.map(map),
  meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
});
