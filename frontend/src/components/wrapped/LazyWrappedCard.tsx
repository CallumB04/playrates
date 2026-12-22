import { lazy, Suspense, type ComponentProps } from "react";
import { wrappedYearAt } from "@playrates/shared";

const WrappedCard = lazy(() => import("./WrappedCard"));

/** The card fetched only while a Wrapped is offered: for eleven months of
 *  the year, home and profiles load nothing for it. */
const LazyWrappedCard = (props: ComponentProps<typeof WrappedCard>) =>
    wrappedYearAt(new Date()) === null ? null : (
        <Suspense fallback={null}>
            <WrappedCard {...props} />
        </Suspense>
    );

export default LazyWrappedCard;
