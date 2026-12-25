import { lazy, Suspense, useState, type ReactNode } from "react";

import { recordUse } from "../../lib/featureUse";

const PickNextPopup = lazy(() => import("./PickNextPopup"));

/** Opens the picker from whatever control is passed in. */
const PickNextButton = ({
    children,
}: {
    children: (open: () => void) => ReactNode;
}) => {
    const [open, setOpen] = useState(false);
    return (
        <>
            {children(() => {
                setOpen(true);
                recordUse({ feature: "pick" });
            })}
            <Suspense fallback={null}>
                {open && <PickNextPopup onClose={() => setOpen(false)} />}
            </Suspense>
        </>
    );
};

export default PickNextButton;
