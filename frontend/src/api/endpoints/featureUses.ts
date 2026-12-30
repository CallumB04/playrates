import type { FeatureUse } from "@playrates/shared";
import { api } from "../client";

export const sendFeatureUse = async (use: FeatureUse): Promise<void> => {
    await api.post("/me/uses", use);
};
