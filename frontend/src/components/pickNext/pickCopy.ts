import type { PickSource } from "@playrates/shared";
import { formatCount, plural } from "../../lib/format";

export const gameCount = (n: number) =>
    `${formatCount(n)} ${plural(n, "game")}`;

/** "From your backlog", "From “Replays”", "From your backlog and “Replays”". */
export const sourceLine = (sources: PickSource[]): string => {
    const names = sources.map((s) =>
        s.kind === "backlog" ? "your backlog" : `“${s.name}”`
    );
    const joined =
        names.length > 1
            ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
            : (names[0] ?? "");
    return `From ${joined}`;
};

export const onPlayingMessage = (title: string) =>
    `${title} is on your Playing shelf. Have fun!`;
