import { useEffect, useState, type ReactNode } from "react";
import { useNavigationType } from "react-router-dom";

// The first page of a visit is a POP too, but nobody has come back to it.
let landed = false;

/**
 * Each page's arrival once it has loaded, in the shell's own column. Coming
 * back to a page plays nothing, its covers included (`stagger` looks for
 * data-still): it was already here.
 */
const PageIn = ({
    pinned,
    children,
}: {
    /** It holds something fixed to the screen, which a page that moves
     *  would carry along, so it only fades. */
    pinned: boolean;
    children: ReactNode;
}) => {
    const navigation = useNavigationType();
    // As it opened: a filter changed later isn't a new arrival.
    const [still] = useState(() => landed && navigation === "POP");
    useEffect(() => {
        landed = true;
    }, []);
    const motion = pinned ? "animate-page-in" : "animate-page-rise";
    return (
        <div
            data-still={still || undefined}
            className={`flex flex-col gap-6 ${still ? "" : motion}`}
        >
            {children}
        </div>
    );
};

export default PageIn;
