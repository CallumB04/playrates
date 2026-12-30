import type {
  EventRow,
  EventsRepository,
} from "../../src/modules/events/events.repository.js";
import type {
  AwardCategoryRow,
  AwardNomineeRow,
  AwardsRepository,
} from "../../src/modules/events/awards/awards.repository.js";
import type {
  RevealRow,
  ShowcaseRepository,
} from "../../src/modules/events/showcase/showcase.repository.js";
import type {
  GiveawayEntryRow,
  GiveawayExclusionRow,
  GiveawayRepository,
  GiveawayRow,
  GiveawayWinnerRow,
} from "../../src/modules/events/giveaway/giveaway.repository.js";
import type { InMemoryState } from "./inMemoryRepos.js";

export interface AwardPickState {
  user_id: string;
  category_id: number;
  nominee_id: number;
}

/** What award_scores does: winners called by everyone who picked. */
const awardScores = (state: InMemoryState, eventId: number) => {
  const categories = new Set(
    state.awardCategories
      .filter((c) => c.event_id === eventId)
      .map((c) => c.id),
  );
  const won = (id: number) =>
    state.awardNominees.find((n) => n.id === id)?.won ?? false;
  const scores = new Map<string, number>();
  for (const p of state.awardPicks) {
    if (!categories.has(p.category_id)) continue;
    scores.set(
      p.user_id,
      (scores.get(p.user_id) ?? 0) + (won(p.nominee_id) ? 1 : 0),
    );
  }
  return [...scores]
    .filter(([id]) => state.profiles.some((p) => p.id === id))
    .map(([user_id, called]) => ({ user_id, called }));
};

/** A unique or foreign key refusing, as Postgres says it. */
const pgError = (code: string) => Object.assign(new Error(code), { code });

let nextId = 1000;

export const createInMemoryEvents = (
  state: InMemoryState,
): EventsRepository => ({
  async list(publishedOnly) {
    return state.events
      .filter((e) => !publishedOnly || e.published_at !== null)
      .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  },
  async findBySlug(slug) {
    return state.events.find((e) => e.slug === slug) ?? null;
  },
  async findById(id) {
    return state.events.find((e) => e.id === id) ?? null;
  },
  async findByIds(ids) {
    return state.events.filter((e) => ids.includes(e.id));
  },
  async insert(event) {
    if (state.events.some((e) => e.slug === event.slug)) {
      throw pgError("23505");
    }
    const row: EventRow = {
      id: nextId++,
      published_at: null,
      created_at: "2026-11-01T00:00:00.000Z",
      updated_at: "2026-11-01T00:00:00.000Z",
      ...event,
    };
    state.events.push(row);
    return row;
  },
  async update(id, patch) {
    const row = state.events.find((e) => e.id === id);
    if (!row) return null;
    Object.assign(row, patch);
    return row;
  },
});

/**
 * An awards night's tables over plain arrays, with their keys reimplemented
 * (a category needs its night, a game once per category, a pick only of its
 * own category's nominees) so the service is tested against what the
 * database refuses.
 */
export const createInMemoryAwards = (
  state: InMemoryState,
): AwardsRepository => {
  const byPosition = <T extends { position: number; id: number }>(rows: T[]) =>
    [...rows].sort((a, b) => a.position - b.position || a.id - b.id);

  return {
    async shows(eventIds) {
      return state.awardShows.filter((s) => eventIds.includes(s.event_id));
    },
    async saveShow(show) {
      state.awardShows = [
        ...state.awardShows.filter((s) => s.event_id !== show.event_id),
        { ...show },
      ];
    },

    async listCategories(eventIds) {
      return byPosition(
        state.awardCategories.filter((c) => eventIds.includes(c.event_id)),
      );
    },
    async findCategory(id) {
      return state.awardCategories.find((c) => c.id === id) ?? null;
    },
    async findCategories(ids) {
      return state.awardCategories.filter((c) => ids.includes(c.id));
    },
    async insertCategory(category) {
      if (!state.awardShows.some((s) => s.event_id === category.event_id)) {
        throw pgError("23503");
      }
      if (
        state.awardCategories.some(
          (c) => c.event_id === category.event_id && c.slug === category.slug,
        )
      ) {
        throw pgError("23505");
      }
      const row: AwardCategoryRow = { id: nextId++, ...category };
      state.awardCategories.push(row);
      return row;
    },
    async updateCategory(id, patch) {
      const row = state.awardCategories.find((c) => c.id === id);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    },
    async deleteCategory(id) {
      const gone = new Set(
        state.awardNominees
          .filter((n) => n.category_id === id)
          .map((n) => n.id),
      );
      state.awardCategories = state.awardCategories.filter((c) => c.id !== id);
      state.awardNominees = state.awardNominees.filter((n) => !gone.has(n.id));
      state.awardPicks = state.awardPicks.filter((p) => p.category_id !== id);
    },

    async listNominees(categoryIds) {
      return byPosition(
        state.awardNominees.filter((n) => categoryIds.includes(n.category_id)),
      );
    },
    async findNominee(id) {
      return state.awardNominees.find((n) => n.id === id) ?? null;
    },
    async insertNominee(nominee) {
      if (
        nominee.game_id !== null &&
        state.awardNominees.some(
          (n) =>
            n.category_id === nominee.category_id &&
            n.game_id === nominee.game_id,
        )
      ) {
        throw pgError("23505");
      }
      const row: AwardNomineeRow = {
        id: nextId++,
        won: false,
        image_url: null,
        ...nominee,
      };
      state.awardNominees.push(row);
      return row;
    },
    async updateNominee(id, patch) {
      const row = state.awardNominees.find((n) => n.id === id);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    },
    async deleteNominee(id) {
      state.awardNominees = state.awardNominees.filter((n) => n.id !== id);
      state.awardPicks = state.awardPicks.filter((p) => p.nominee_id !== id);
    },
    async nomineesForGame(gameId) {
      return state.awardNominees.filter((n) => n.game_id === gameId);
    },

    async pickCounts(eventId) {
      const categories = new Set(
        state.awardCategories
          .filter((c) => c.event_id === eventId)
          .map((c) => c.id),
      );
      const counts = new Map<number, number>();
      for (const pick of state.awardPicks) {
        if (!categories.has(pick.category_id)) continue;
        counts.set(pick.nominee_id, (counts.get(pick.nominee_id) ?? 0) + 1);
      }
      return [...counts].map(([nominee_id, picks]) => ({ nominee_id, picks }));
    },
    async picks(userId, categoryIds) {
      return state.awardPicks
        .filter(
          (p) => p.user_id === userId && categoryIds.includes(p.category_id),
        )
        .map(({ category_id, nominee_id }) => ({ category_id, nominee_id }));
    },
    async setPick(userId, categoryId, nomineeId) {
      const nominee = state.awardNominees.find((n) => n.id === nomineeId);
      if (!nominee || nominee.category_id !== categoryId) {
        throw pgError("23503");
      }
      state.awardPicks = [
        ...state.awardPicks.filter(
          (p) => !(p.user_id === userId && p.category_id === categoryId),
        ),
        { user_id: userId, category_id: categoryId, nominee_id: nomineeId },
      ];
    },
    async clearPick(userId, categoryId) {
      state.awardPicks = state.awardPicks.filter(
        (p) => !(p.user_id === userId && p.category_id === categoryId),
      );
    },
    /** What award_leaderboard does: the top scores, how many reached
     *  each, and a few of them in name order. */
    async leaderboard(eventId, tiers, perTier) {
      const scores = awardScores(state, eventId);
      const name = (id: string) =>
        state.profiles.find((p) => p.id === id)?.username ?? "";
      const top = [...new Set(scores.map((s) => s.called))]
        .sort((a, b) => b - a)
        .slice(0, tiers);
      return top.flatMap((called) => {
        const here = scores
          .filter((s) => s.called === called)
          .sort((a, b) => name(a.user_id).localeCompare(name(b.user_id)));
        return here.slice(0, perTier).map((s) => ({
          called,
          players: here.length,
          voters: scores.length,
          user_id: s.user_id,
        }));
      });
    },
    /** What award_standing does. */
    async standing(eventId, userId) {
      const scores = awardScores(state, eventId);
      const mine = scores.find((s) => s.user_id === userId);
      if (!mine) return null;
      return {
        called: mine.called,
        rank: scores.filter((s) => s.called > mine.called).length + 1,
        voters: scores.length,
      };
    },
  };
};

/** A showcase's tables over plain arrays, with its keys reimplemented. */
export const createInMemoryShowcase = (
  state: InMemoryState,
): ShowcaseRepository => ({
  async showcases(eventIds) {
    return state.showcaseEvents.filter((id) => eventIds.includes(id));
  },
  async saveShowcase(eventId) {
    if (!state.showcaseEvents.includes(eventId)) {
      state.showcaseEvents.push(eventId);
    }
  },
  async reveals(eventIds) {
    return state.showcaseReveals
      .filter((r) => eventIds.includes(r.event_id))
      .sort((a, b) => a.position - b.position || a.id - b.id);
  },
  async findReveal(id) {
    return state.showcaseReveals.find((r) => r.id === id) ?? null;
  },
  async insertReveal(reveal) {
    if (!state.showcaseEvents.includes(reveal.event_id)) {
      throw pgError("23503");
    }
    const row: RevealRow = { id: nextId++, ...reveal };
    state.showcaseReveals.push(row);
    return row;
  },
  async setRevealPosition(id, position) {
    const row = state.showcaseReveals.find((r) => r.id === id);
    if (row) row.position = position;
  },
  async deleteReveal(id) {
    state.showcaseReveals = state.showcaseReveals.filter((r) => r.id !== id);
    state.showcaseHype = state.showcaseHype.filter((h) => h.reveal_id !== id);
  },
  async revealsForGame(gameId) {
    return state.showcaseReveals.filter((r) => r.game_id === gameId);
  },
  async hypeCounts(eventId) {
    const own = new Set(
      state.showcaseReveals
        .filter((r) => r.event_id === eventId)
        .map((r) => r.id),
    );
    const counts = new Map<number, number>();
    for (const h of state.showcaseHype) {
      if (own.has(h.reveal_id)) {
        counts.set(h.reveal_id, (counts.get(h.reveal_id) ?? 0) + 1);
      }
    }
    return [...counts].map(([reveal_id, hype]) => ({ reveal_id, hype }));
  },
  async hypeOf(userId, revealIds) {
    return state.showcaseHype
      .filter((h) => h.user_id === userId && revealIds.includes(h.reveal_id))
      .map((h) => h.reveal_id);
  },
  async hype(userId, revealId) {
    if (
      !state.showcaseHype.some(
        (h) => h.user_id === userId && h.reveal_id === revealId,
      )
    ) {
      state.showcaseHype.push({ user_id: userId, reveal_id: revealId });
    }
  },
  async unhype(userId, revealId) {
    state.showcaseHype = state.showcaseHype.filter(
      (h) => !(h.user_id === userId && h.reveal_id === revealId),
    );
  },
});

export interface GiveawayState {
  giveaways: GiveawayRow[];
  exclusions: (GiveawayExclusionRow & { event_id: number })[];
  winners: GiveawayWinnerRow[];
  sends: { event_id: number; stage: string; sent_at: string }[];
}

/**
 * A giveaway's tables and functions over plain arrays. Everyone here has a
 * confirmed email. The draw takes the most tickets rather than a random one,
 * so a test knows who it will be; the database's own is tested in pgTAP.
 */
export const createInMemoryGiveaway = (
  state: InMemoryState,
): GiveawayRepository => {
  const own = state.giveaway;
  const isOut = (eventId: number, userId: string, prize: string) =>
    own.exclusions.some(
      (x) =>
        x.event_id === eventId && x.user_id === userId && x.prize === prize,
    );
  const entriesOf = (eventId: number): GiveawayEntryRow[] => {
    const event = state.events.find((e) => e.id === eventId)!;
    return state.profiles.map((p) => {
      const brought = state.profiles.filter(
        (f) =>
          f.referred_by === p.id &&
          Date.parse(f.created_at) >= Date.parse(event.starts_at),
      );
      return {
        user_id: p.id,
        tickets: 1 + brought.length,
        friends: brought.length,
        last_friend_at:
          brought
            .map((f) => f.created_at)
            .sort()
            .at(-1) ?? null,
        excluded: isOut(eventId, p.id, "draw"),
        off_board: isOut(eventId, p.id, "invites"),
      };
    });
  };
  const boardOf = (eventId: number) =>
    entriesOf(eventId)
      .filter((e) => e.friends > 0 && !e.off_board)
      .sort(
        (a, b) =>
          b.friends - a.friends ||
          Date.parse(a.last_friend_at!) - Date.parse(b.last_friend_at!),
      )
      .map((e, i, all) => ({
        user_id: e.user_id,
        friends: e.friends,
        tickets: e.tickets,
        rank: all.findIndex((x) => x.friends === e.friends) + 1,
        place: i + 1,
      }));
  const totalsOf = (eventId: number) => {
    const open = entriesOf(eventId).filter((e) => !e.excluded);
    return {
      entrants: open.length,
      tickets: open.reduce((sum, e) => sum + e.tickets, 0),
    };
  };
  const pick = (eventId: number, prize: GiveawayWinnerRow["prize"]) => {
    const had = own.winners
      .filter((w) => w.event_id === eventId && w.prize === prize)
      .map((w) => w.user_id);
    const from =
      prize === "invites"
        ? boardOf(eventId)
        : entriesOf(eventId)
            .filter((e) => !e.excluded)
            .sort((a, b) => b.tickets - a.tickets);
    const winner = from.find((e) => !had.includes(e.user_id));
    if (!winner) return;
    const { entrants, tickets } = totalsOf(eventId);
    own.winners.push({
      id: nextId++,
      event_id: eventId,
      prize,
      user_id: winner.user_id,
      tickets: winner.tickets,
      friends: winner.friends,
      entrants,
      total_tickets: tickets,
      named: true,
      drawn_at: new Date().toISOString(),
      replaced_at: null,
    });
  };

  return {
    async giveaways(eventIds) {
      return own.giveaways.filter((g) => eventIds.includes(g.event_id));
    },
    async save(giveaway) {
      own.giveaways = [
        ...own.giveaways.filter((g) => g.event_id !== giveaway.event_id),
        { ...giveaway },
      ];
    },
    async entries(eventId) {
      return entriesOf(eventId);
    },
    async totals(eventId) {
      return totalsOf(eventId);
    },
    async board(eventId, limit) {
      return boardOf(eventId).slice(0, limit);
    },
    async standing(eventId, userId) {
      const entry = entriesOf(eventId).find((e) => e.user_id === userId);
      if (!entry) return null;
      const place = boardOf(eventId).find((b) => b.user_id === userId);
      return {
        tickets: entry.tickets,
        friends: entry.friends,
        rank: place?.rank ?? null,
        place: place?.place ?? null,
        excluded: entry.excluded,
      };
    },
    async excluded(eventId) {
      return own.exclusions.filter((x) => x.event_id === eventId);
    },
    async exclude(eventId, userIds, prizes) {
      own.exclusions = [
        ...own.exclusions.filter(
          (x) => x.event_id !== eventId || !userIds.includes(x.user_id),
        ),
        ...userIds.flatMap((user_id) =>
          prizes.map((prize) => ({ event_id: eventId, user_id, prize })),
        ),
      ];
    },
    async winners(eventIds) {
      return own.winners
        .filter((w) => eventIds.includes(w.event_id))
        .sort((a, b) => b.id - a.id);
    },
    async draw(eventId) {
      const event = state.events.find((e) => e.id === eventId);
      if (!event?.ends_at || Date.parse(event.ends_at) > Date.now()) {
        return false;
      }
      if (own.winners.some((w) => w.event_id === eventId)) return false;
      pick(eventId, "draw");
      pick(eventId, "invites");
      if (boardOf(eventId).filter((b) => b.rank === 1).length > 1) {
        pick(eventId, "invites");
      }
      return own.winners.some((w) => w.event_id === eventId);
    },
    async redraw(eventId, winnerId) {
      const holder = own.winners.find(
        (w) => w.event_id === eventId && w.id === winnerId && !w.replaced_at,
      );
      if (!holder) throw pgError("P0001");
      holder.replaced_at = new Date().toISOString();
      pick(eventId, holder.prize);
    },
    async setNamed(id, named) {
      const winner = own.winners.find((w) => w.id === id);
      if (winner) winner.named = named;
    },
    async sends(eventId) {
      return own.sends.filter((s) => s.event_id === eventId);
    },
    async claimSend(eventId, stage) {
      if (own.sends.some((s) => s.event_id === eventId && s.stage === stage)) {
        return false;
      }
      own.sends.push({
        event_id: eventId,
        stage,
        sent_at: new Date().toISOString(),
      });
      return true;
    },
    async releaseSend(eventId, stage) {
      own.sends = own.sends.filter(
        (s) => s.event_id !== eventId || s.stage !== stage,
      );
    },
  };
};
