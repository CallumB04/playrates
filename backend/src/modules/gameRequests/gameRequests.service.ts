import type {
  AdminGameRequest,
  AdminGameRequestsQuery,
  CreateGameRequestInput,
  GameRequest,
  Paginated,
  ResolveGameRequestInput,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { GameRequestRow } from "../../types/database.types.js";
import {
  foldTitle,
  type GameRequestsRepository,
} from "./gameRequests.repository.js";

const toGameRequest = (row: GameRequestRow): GameRequest => ({
  id: row.id,
  title: row.title,
  note: row.note,
  status: row.status,
  createdAt: row.created_at,
});

export const createGameRequestsService = (repo: GameRequestsRepository) => ({
  async create(
    userId: string,
    input: CreateGameRequestInput,
  ): Promise<GameRequest> {
    return toGameRequest(
      await repo.create({
        userId,
        title: input.title,
        note: input.note || null,
      }),
    );
  },

  /** The queue, with how many people want each game, so the most wanted
   *  can go first. */
  async list({
    status,
    ...pagination
  }: AdminGameRequestsQuery): Promise<Paginated<AdminGameRequest>> {
    const { from, to } = toRange(pagination);
    const [{ rows, total }, counts] = await Promise.all([
      repo.list(status, from, to),
      repo.openTitleCounts(),
    ]);
    return paginate(
      rows.map((row) => ({
        ...toGameRequest(row),
        requester: row.requester,
        askedCount:
          row.status === "open" ? (counts.get(foldTitle(row.title)) ?? 1) : 1,
        resolvedAt: row.resolved_at,
      })),
      pagination,
      total,
    );
  },

  async resolve(
    id: number,
    { status }: ResolveGameRequestInput,
  ): Promise<GameRequest> {
    const row = await repo.resolve(id, status);
    if (!row) throw AppError.notFound("Request");
    return toGameRequest(row);
  },
});

export type GameRequestsService = ReturnType<typeof createGameRequestsService>;
