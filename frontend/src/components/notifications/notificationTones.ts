/** The solid colour of a notification's mark, and the ink that reads on it.
 *  Complete class strings, because Tailwind emits what it finds literally. */
export type NotificationTone =
    | "purple"
    | "red"
    | "orange"
    | "blue"
    | "amber"
    | "gold"
    | "green"
    | "teal"
    | "pink"
    | "neutral";

export const NOTIFICATION_TONES: Record<NotificationTone, string> = {
    purple: "bg-[#7c3aed] text-white",
    red: "bg-[#e11d48] text-white",
    orange: "bg-[#ea580c] text-white",
    blue: "bg-[#2563eb] text-white",
    amber: "bg-[#b45309] text-white",
    gold: "bg-[#ffc933] text-[#1e1433]",
    green: "bg-[#047857] text-white",
    teal: "bg-[#0e7490] text-white",
    pink: "bg-[#db2777] text-white",
    neutral: "bg-surface-active text-content-secondary",
};
