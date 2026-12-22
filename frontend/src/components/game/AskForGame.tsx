import { lazy, Suspense, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { cn } from "../../lib/cn";

// Loaded when asked for: most searches find what they're after.
const AskForGamePopup = lazy(() => import("./AskForGamePopup"));

/** Where a search comes up short: a way to ask for the game. */
const AskForGame = ({
    term,
    className,
}: {
    term: string;
    className?: string;
}) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const [open, setOpen] = useState(false);
    return (
        <span className={cn("text-body-sm text-content-secondary", className)}>
            Can’t find it?{" "}
            <button
                type="button"
                onClick={() => (user ? setOpen(true) : openSignup())}
                className="relative cursor-pointer font-medium text-brand-text before:absolute before:-inset-3 before:content-[''] hover:underline sm:before:hidden"
            >
                Ask for it
            </button>
            {open && (
                <Suspense fallback={null}>
                    <AskForGamePopup
                        initialTitle={term}
                        onClose={() => setOpen(false)}
                    />
                </Suspense>
            )}
        </span>
    );
};

export default AskForGame;
