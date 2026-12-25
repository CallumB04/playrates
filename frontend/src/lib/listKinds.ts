import { LayoutGrid, ListOrdered, Rows3, type LucideIcon } from "lucide-react";
import type { ListKind } from "@playrates/shared";
import { formatCountOf } from "./format";

/** Each kind of list's icon, the same where it's chosen and where it's
 *  shown. */
export const LIST_KIND_ICONS: Record<ListKind, LucideIcon> = {
    list: LayoutGrid,
    ranked: ListOrdered,
    tier: Rows3,
};

const NAMES: Record<ListKind, string> = {
    list: "List",
    ranked: "Ranked list",
    tier: "Tier list",
};

/** What a list is and how long: "Tier list of 18 games". */
export const listSummary = (list: {
    kind: ListKind;
    gameCount: number;
}): string => `${NAMES[list.kind]} of ${formatCountOf(list.gameCount, "game")}`;
