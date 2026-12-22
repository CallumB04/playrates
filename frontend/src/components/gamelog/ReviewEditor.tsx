import { lazy, Suspense, type ComponentProps } from "react";

/* Its own lazy wrapper rather than the community's: sharing that one split
   it into a chunk of its own, a name the first load has to carry. */
const RichTextEditor = lazy(() => import("../community/RichTextEditor"));

type Props = Omit<ComponentProps<typeof RichTextEditor>, "pictures">;

/** The review field: the community's editor, words only. Holds its
 *  height while the editor loads, so nothing below it moves. */
const ReviewEditor = (props: Props) => (
    <Suspense
        fallback={
            <div
                aria-hidden
                className="overflow-hidden rounded-sm border border-subtle bg-surface-field"
            >
                <div className="h-9 border-b border-subtle bg-surface-sunken/40" />
                <div
                    className={
                        props.tall
                            ? "min-h-[45dvh] sm:min-h-[55dvh]"
                            : "min-h-32"
                    }
                />
            </div>
        }
    >
        <RichTextEditor {...props} pictures={false} />
    </Suspense>
);

export default ReviewEditor;
