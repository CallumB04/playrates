import { useState } from "react";
import type { AdminRange } from "@playrates/shared";

let last: AdminRange = "30d";

/** The period the figures cover, kept from one admin page to the next so
 *  they agree. */
export const useAdminRange = () => {
    const [range, setRange] = useState(last);
    return [
        range,
        (next: AdminRange) => {
            last = next;
            setRange(next);
        },
    ] as const;
};
