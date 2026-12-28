import type { InputHTMLAttributes } from "react";

/** The ask for the emails of someone's first two weeks, unticked, wherever
 *  NewsOptIn is. They're for members who ticked here and nobody else. */
const TipsOptIn = (
    props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">
) => (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-body-sm text-content-secondary">
        <input
            type="checkbox"
            className="mt-0.5 size-4.5 shrink-0 accent-brand"
            {...props}
        />
        <span>Email me a few tips in my first two weeks. Four at most.</span>
    </label>
);

export default TipsOptIn;
