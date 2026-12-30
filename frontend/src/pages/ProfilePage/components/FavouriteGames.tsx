import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { MAX_FAVOURITE_GAMES, type FavouriteGame } from "@playrates/shared";
import { queryKeys } from "../../../api";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import { useSetFavourites } from "../../../hooks/queries/useFavourites";
import { useLovedGames } from "../../../hooks/queries/useSuggestions";
import { useNotify } from "../../../contexts/NotificationContext";
import CoverRow, { type CoverGame } from "./CoverRow";
import Section from "./Section";
import SuggestedGames from "./SuggestedGames";

interface FavouriteGamesProps {
    username: string;
    favourites: CoverGame[];
    /** What they're playing, then what they played last: shown until they've
     *  chosen any favourites. */
    playing: CoverGame[];
    recent: CoverGame[];
    /** Set on your own profile, to open the editor. */
    onEdit?: () => void;
}

/** The ones they've rated 8 or more, to make favourites of. */
const Offer = ({ username, taken }: { username: string; taken: number[] }) => {
    const loved = useLovedGames();
    const notify = useNotify();
    const client = useQueryClient();
    const { mutateAsync: save } = useSetFavourites();
    // Settled once, so one just added doesn't move the rest along.
    const [atFirst] = useState(taken);
    /* The whole list is what's saved, so two quick taps go one after the
       other, or the second would leave out the first. */
    const saving = useRef<Promise<unknown>>(Promise.resolve());
    const add = (id: number) => {
        const next = saving.current.then(() => {
            const now = client.getQueryData<FavouriteGame[]>(
                queryKeys.favourites.byUsername(username)
            );
            return save([...(now ?? []).map((game) => game.id), id]);
        });
        saving.current = next.catch(() => undefined);
        return next.catch((error: unknown) => {
            notify("Couldn’t save your favourites", "error");
            throw error;
        });
    };
    const games = loved.filter((game) => !atFirst.includes(game.id));
    if (games.length === 0) return null;
    return (
        <SuggestedGames
            className="mt-5"
            title="Choose your favourites"
            games={games}
            label={(title) => `Add ${title} to your favourites`}
            onPick={(game) => add(game.id)}
        />
    );
};

/** The top of a profile: up to six favourites in the order their owner put
 *  them; until there are some, what they're playing and what they played
 *  last. */
const FavouriteGames = ({
    username,
    favourites,
    playing,
    recent,
    onEdit,
}: FavouriteGamesProps) => {
    const none = favourites.length === 0;
    // They stay once offered, so a second can be added after the first.
    const [offered, setOffered] = useState(false);
    useEffect(() => {
        if (onEdit && none) setOffered(true);
    }, [onEdit, none]);

    const rows = (
        none
            ? [
                  { title: "Currently playing", games: playing },
                  { title: "Recently played", games: recent },
              ]
            : [{ title: "Favourite games", games: favourites }]
    ).filter(({ games }) => games.length > 0);
    if (rows.length === 0 && !onEdit) return null;
    if (rows.length === 0)
        return (
            <EmptyPlate
                title="Start with a game you’ve played"
                action={
                    <Link
                        to="/library"
                        className={buttonClass("primary", "w-full", "touch")}
                    >
                        Browse the library
                    </Link>
                }
            />
        );

    return (
        <div id="favourites" className="flex scroll-mt-24 flex-col gap-8">
            {rows.map(({ title, games }, i) => (
                <Section
                    key={title}
                    title={title}
                    trailing={
                        onEdit &&
                        i === 0 && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onEdit}
                                className="max-sm:min-h-11"
                            >
                                {!none && <Pencil size={14} aria-hidden />}
                                {none ? "Choose favourites" : "Edit"}
                            </Button>
                        )
                    }
                >
                    <CoverRow games={games} priority={i === 0} />
                    {onEdit &&
                        i === rows.length - 1 &&
                        (none || offered) &&
                        favourites.length < MAX_FAVOURITE_GAMES && (
                            <Offer
                                username={username}
                                taken={favourites.map((game) => game.id)}
                            />
                        )}
                </Section>
            ))}
        </div>
    );
};

export default FavouriteGames;
