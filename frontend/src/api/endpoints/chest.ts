import type { DailyChest, OpenedChest } from "@playrates/shared";
import { api } from "../client";

/** Today's chest, in your own time zone. */
export const fetchChest = async (): Promise<DailyChest> => {
    const { data } = await api.get<DailyChest>("/me/chest");
    return data;
};

export const openChest = async (): Promise<OpenedChest> => {
    const { data } = await api.post<OpenedChest>("/me/chest/open");
    return data;
};
