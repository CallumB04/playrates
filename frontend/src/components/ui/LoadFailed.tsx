import Button from "./Button";
import EmptyPlate from "./EmptyPlate";

interface LoadFailedProps {
    /** What didn’t load, as a sentence: "This event didn’t load". */
    title: string;
    onRetry: () => void;
    /** While it’s being asked for again. */
    retrying?: boolean;
}

/** A blip, said as one: never the empty state, which would tell someone
 *  their games are gone. Only for when there’s nothing already loaded. */
const LoadFailed = ({ title, onRetry, retrying = false }: LoadFailedProps) => (
    <div role="alert">
        <EmptyPlate
            title={title}
            body="Something went wrong on our side. Try again in a moment."
            action={
                <Button
                    variant="secondary"
                    onClick={onRetry}
                    disabled={retrying}
                >
                    Try again
                </Button>
            }
        />
    </div>
);

export default LoadFailed;
