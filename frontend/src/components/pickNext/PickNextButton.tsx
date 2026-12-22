import { lazy, Suspense, useState, type ReactNode } from "react";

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
            {children(() => setOpen(true))}
            <Suspense fallback={null}>
                {open && <PickNextPopup onClose={() => setOpen(false)} />}
            </Suspense>
        </>
    );
};

export default PickNextButton;
