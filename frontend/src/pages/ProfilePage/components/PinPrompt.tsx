import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Grid3x3, Pin } from "lucide-react";
import Button from "../../../components/ui/Button";
import { gaming25Path } from "../../../lib/profilePaths";

const PROMPT =
    "flex min-h-16 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border border-dashed border-strong text-body-sm text-content-secondary transition-colors hover:border-brand hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** An empty place for a pin, on your own profile: one press to fill it. */
export const PinPrompt = ({
    onClick,
    popup,
    children,
}: {
    onClick: () => void;
    popup: ReactNode;
    children: string;
}) => (
    <div>
        <button type="button" onClick={onClick} className={PROMPT}>
            <Pin size={15} aria-hidden />
            {children}
        </button>
        {popup}
    </div>
);

/** One's own Gaming 25, not begun. */
export const Gaming25Prompt = ({ username }: { username: string }) => (
    <Link to={gaming25Path(username)} className={PROMPT}>
        <Grid3x3 size={16} aria-hidden />
        <span>
            <span className="font-medium text-content">
                Make your Gaming 25
            </span>
            <span className="block">Your best game in 25 categories</span>
        </span>
    </Link>
);

export const ChooseButton = ({ onClick }: { onClick: () => void }) => (
    <Button
        variant="ghost"
        size="sm"
        onClick={onClick}
        className="max-sm:min-h-11"
    >
        Choose
    </Button>
);
