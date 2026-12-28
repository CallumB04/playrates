import type { ReactNode } from "react";
import { Pin } from "lucide-react";
import Button from "../../../components/ui/Button";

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
        <button
            type="button"
            onClick={onClick}
            className="flex min-h-16 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border border-dashed border-strong text-body-sm text-content-secondary transition-colors hover:border-brand hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
            <Pin size={15} aria-hidden />
            {children}
        </button>
        {popup}
    </div>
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
