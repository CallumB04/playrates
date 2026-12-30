import type { FeatureUse } from "@playrates/shared";
import { sendFeatureUse } from "../api/endpoints/featureUses";

/** Notes that part of the site was used, for the admin's totals. Quietly:
 *  it must never get in the way of the thing itself. */
export const recordUse = (use: FeatureUse) => {
    sendFeatureUse(use).catch(() => {});
};
