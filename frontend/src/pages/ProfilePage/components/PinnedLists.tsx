import { useState } from "react";
import type { GameListSummary } from "@playrates/shared";
import ListCard from "../../../components/lists/ListCard";
import { useEditParam } from "../lib/useEditParam";
import { usePins } from "../lib/usePinReviews";
import { usePinnableLists } from "../lib/usePinnedLists";
import ChoosePins from "./ChoosePins";
import { ChooseButton, PinPrompt } from "./PinPrompt";
import Section from "./Section";
import { cn } from "../../../lib/cn";
import { plural } from "../../../lib/format";

interface PinnedListsProps {
    username: string;
    lists: GameListSummary[];
    isOwner: boolean;
}

/** The lists a member pinned to the top of their profile. With none yet,
 *  its owner has the way to choose. */
const PinnedLists = ({ username, lists, isOwner }: PinnedListsProps) => {
    const [asked, doneAsking] = useEditParam("pinned_lists");
    const [choosing, setChoosing] = useState(false);
    const chooser = isOwner && (choosing || asked) && (
        <ChooseLists
            username={username}
            onClose={() => {
                setChoosing(false);
                doneAsking();
            }}
        />
    );
    if (lists.length === 0)
        return (
            isOwner && (
                <PinPrompt onClick={() => setChoosing(true)} popup={chooser}>
                    Pin a list
                </PinPrompt>
            )
        );
    return (
        <Section
            title={`Pinned ${plural(lists.length, "list")}`}
            trailing={
                isOwner && <ChooseButton onClick={() => setChoosing(true)} />
            }
        >
            <div
                className={cn(
                    "grid gap-4",
                    lists.length > 1 && "@min-[36rem]:grid-cols-2",
                    // An odd one out leads, the width of the rest.
                    lists.length % 2 === 1 &&
                        lists.length > 1 &&
                        "@min-[36rem]:*:first:col-span-2",
                    lists.length === 3 &&
                        "@min-[60rem]:grid-cols-3 @min-[60rem]:*:first:col-span-1!"
                )}
            >
                {lists.map((list) => (
                    <ListCard key={list.id} list={list} />
                ))}
            </div>
            {chooser}
        </Section>
    );
};

const ChooseLists = ({
    username,
    onClose,
}: {
    username: string;
    onClose: () => void;
}) => {
    const { slots, pinned, save, saving } = usePins("pinnedLists");
    const { lists, isLoading } = usePinnableLists(username);
    return (
        <ChoosePins
            title="Pinned lists"
            slots={slots}
            slotItem="slot_pinned_list"
            pinned={pinned}
            choices={lists.map((list) => ({
                id: list.id,
                title: list.name,
                detail: `${list.gameCount} ${plural(list.gameCount, "game")}`,
            }))}
            loading={isLoading}
            saving={saving}
            onSave={(picked) => save(picked, onClose)}
            onClose={onClose}
        />
    );
};

export default PinnedLists;
