import { useEffect, useId, useRef, useState } from "react";
import { Camera, Check } from "lucide-react";
import {
    AVATAR_SOURCE_TYPES,
    igdbSized,
    type OnboardingBackground,
} from "@playrates/shared";
import Button from "../../../components/ui/Button";
import Skeleton from "../../../components/ui/Skeleton";
import { useNotify } from "../../../contexts/NotificationContext";
import { useUpdateAvatar } from "../../../hooks/queries/useProfiles";
import { compressAvatar } from "../../../lib/avatarImage";
import { saveErrorMessage } from "../../../lib/saveErrors";
import { keepChoices, readChoices } from "../../../lib/welcomeChoices";
import ProfilePreview, { Avatar, ShelfRow } from "../components/ProfilePreview";
import { Go, Split, Step, Title } from "../components/Step";
import { useJourney } from "../lib/journeyContext";
import { preload } from "../lib/pictures";
import { useBackgrounds, useProfileShelf } from "../lib/useWelcomeLook";

const OFFERED = 6;

/** A picture and a background, on the profile they're for. */
const LookStep = () => {
    const { user, preview, next } = useJourney();
    const { data: offered, isPending } = useBackgrounds();
    const { games } = useProfileShelf();
    const notify = useNotify();
    const picture = useUpdateAvatar();
    const field = useRef<HTMLInputElement>(null);
    const headingId = useId();
    const [shownPicture, setShownPicture] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(
        () => readChoices(user.id).background?.url ?? null
    );
    /* The first is on already: a profile with one looks better than one
       without, and it's theirs to change. Not over one they already have. */
    const chosen: OnboardingBackground | null =
        offered?.find((b) => b.url === (url ?? user.background?.url)) ??
        (user.background ? null : (offered?.[0] ?? null));
    const ground = chosen?.url ?? user.background?.url ?? null;

    useEffect(() => {
        preload(
            (offered ?? []).map((b) => b.url),
            "1080p"
        );
    }, [offered]);
    useEffect(
        () => () => {
            if (shownPicture) URL.revokeObjectURL(shownPicture);
        },
        [shownPicture]
    );

    const choosePicture = async (file: File | undefined) => {
        if (!file) return;
        try {
            const image = await compressAvatar(file);
            setShownPicture(URL.createObjectURL(image));
            if (!preview) await picture.mutateAsync(image);
        } catch (error) {
            setShownPicture(null);
            notify(
                saveErrorMessage(
                    error,
                    error instanceof Error && !("status" in error)
                        ? error.message
                        : "That picture didn’t save. Try again."
                ),
                "error"
            );
        }
    };

    const go = (
        <Go
            onClick={() => {
                if (chosen && !preview) {
                    keepChoices(user.id, {
                        background: { gameId: chosen.gameId, url: chosen.url },
                    });
                }
                next();
            }}
        >
            Continue
        </Go>
    );
    const camera = (
        <button
            type="button"
            aria-label={
                user.avatarUrl || shownPicture
                    ? "Change your picture"
                    : "Add a picture"
            }
            onClick={() => field.current?.click()}
            className="absolute right-0 bottom-0 grid size-9 cursor-pointer place-items-center rounded-full border-3 border-surface bg-action text-action-ink before:absolute before:-inset-1.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
            <Camera size={17} aria-hidden />
        </button>
    );
    const backgrounds = (isPending || !!offered?.length) && (
        <div role="group" aria-labelledby={headingId}>
            <h2
                id={headingId}
                className="mb-3 font-display text-section font-semibold lg:font-sans lg:text-body"
            >
                Pick your background
            </h2>
            <div className="grid grid-cols-3 gap-3.5 lg:grid-cols-2">
                {isPending
                    ? Array.from({ length: OFFERED }, (_, i) => (
                          <Skeleton
                              key={i}
                              className="aspect-video rounded-md"
                          />
                      ))
                    : offered?.map((b, i) => {
                          const on = b.url === chosen?.url;
                          return (
                              <button
                                  key={b.url}
                                  type="button"
                                  aria-pressed={on}
                                  aria-label={`${b.title}, picture ${i + 1}`}
                                  onClick={() => setUrl(b.url)}
                                  className="relative aspect-video cursor-pointer overflow-hidden rounded-md transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.97]"
                              >
                                  <img
                                      src={igdbSized(
                                          b.thumbUrl,
                                          "screenshot_big"
                                      )}
                                      alt=""
                                      className="size-full object-cover"
                                  />
                                  {on && (
                                      <span className="absolute inset-0 rounded-md ring-3 ring-brand ring-inset">
                                          <span className="wlc-pop absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-brand text-content-on-solid">
                                              <Check
                                                  size={14}
                                                  strokeWidth={3}
                                                  aria-hidden
                                              />
                                          </span>
                                      </span>
                                  )}
                              </button>
                          );
                      })}
            </div>
        </div>
    );

    return (
        <Step
            foot={go}
            ground={
                /* On a phone the page is the profile, its background behind
                   the bar at the top. */
                <div
                    aria-hidden
                    className="absolute inset-x-0 top-0 -z-10 h-[calc(33dvh+env(safe-area-inset-top))] overflow-hidden bg-brand lg:hidden"
                >
                    {ground && (
                        <img
                            key={ground}
                            src={igdbSized(ground, "1080p")}
                            alt=""
                            className="wlc-ground size-full object-cover"
                        />
                    )}
                    <span className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/60 to-transparent" />
                </div>
            }
        >
            <input
                ref={field}
                type="file"
                accept={AVATAR_SOURCE_TYPES.join(",")}
                aria-label="Your picture"
                tabIndex={-1}
                onChange={(event) => {
                    void choosePicture(event.target.files?.[0]);
                    event.target.value = "";
                }}
                className="sr-only"
            />
            <Split
                action={go}
                scroll
                side={
                    <>
                        <div className="flex flex-1 flex-col pt-[calc(33dvh-6.75rem)] lg:hidden">
                            <Title className="sr-only">Make it yours</Title>
                            <div className="flex items-end gap-4">
                                <Avatar file={shownPicture}>{camera}</Avatar>
                                <p className="min-w-0 truncate pb-2 font-display text-section leading-tight font-semibold">
                                    {user.username}
                                </p>
                            </div>
                            <ShelfRow games={games} className="mt-5 mb-6" />
                            <div className="mt-auto pb-2">{backgrounds}</div>
                        </div>
                        <div className="hidden flex-col gap-7 lg:flex">
                            <h1 className="font-display text-title leading-[1.1] font-semibold tracking-tight">
                                Make it yours
                            </h1>
                            <div className="flex items-center gap-5">
                                <Avatar file={shownPicture}>{camera}</Avatar>
                                <Button
                                    variant="secondary"
                                    size="lg"
                                    onClick={() => field.current?.click()}
                                    disabled={picture.isPending}
                                >
                                    {picture.isPending
                                        ? "Saving…"
                                        : user.avatarUrl || shownPicture
                                          ? "Change picture"
                                          : "Add a picture"}
                                </Button>
                            </div>
                            {backgrounds}
                        </div>
                    </>
                }
            >
                <ProfilePreview background={ground} avatar={shownPicture} />
            </Split>
        </Step>
    );
};

export default LookStep;
