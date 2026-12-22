import type { ComponentProps } from "react";
import { Dices } from "lucide-react";
import ArtBand from "../game/ArtBand";
import Button from "../ui/Button";
import PickNextButton from "./PickNextButton";

/** The picker as the thing to do next, with nothing on the go, over the
 *  art of the games it picks from. */
const PickNextBand = (
    props: Omit<ComponentProps<typeof ArtBand>, "action">
) => (
    <ArtBand
        {...props}
        action={
            <PickNextButton>
                {(open) => (
                    <Button onClick={open} className="w-full sm:w-auto">
                        <Dices size={16} aria-hidden />
                        Pick my next game
                    </Button>
                )}
            </PickNextButton>
        }
    />
);

export default PickNextBand;
