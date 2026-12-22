import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
    THREAD_TOPICS,
    TOPIC_WORDS,
    ThreadTitleSchema,
    isEmptyDoc,
    isThreadTopic,
    newThreadTrail,
    type RichTextDoc,
    type ThreadTopic,
} from "@playrates/shared";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useNotify } from "../../contexts/NotificationContext";
import { useCommunityMutations } from "../../hooks/queries/useCommunity";
import { useGame } from "../../hooks/queries/useGames";
import { usePageMeta } from "../../hooks/usePageMeta";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import { buttonClass } from "../../components/ui/buttonClass";
import { cardClass } from "../../components/ui/cardClass";
import EmptyPlate from "../../components/ui/EmptyPlate";
import Field from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { TextSkeleton } from "../../components/ui/Skeleton";
import GamePicker, {
    type PickedGame,
} from "../../components/community/GamePicker";
import RichTextEditor from "../../components/community/LazyRichTextEditor";
import {
    clearThreadDraft,
    hasContent,
    readThreadDraft,
    writeThreadDraft,
} from "../../lib/drafts";
import { categoryPath, threadPath } from "../../components/community/paths";
import SubmitHint from "../../components/community/SubmitHint";
import HouseRules from "../../components/community/HouseRules";
import { topicCover } from "../../components/community/subjectArt";
import { cn } from "../../lib/cn";
import SegmentedChoice from "../../components/ui/SegmentedChoice";

type SubjectKind = "game" | "topic";

const KINDS: { value: SubjectKind; label: string }[] = [
    { value: "game", label: "A game" },
    { value: "topic", label: "A topic" },
];

const TITLE_MAX = 120;

/**
 * Starting a thread. A page rather than a sheet: the editor wants the room,
 * and on a phone a sheet would leave it a strip above the keyboard.
 */
const NewThreadPage = () => {
    usePageMeta({ title: "New thread", noindex: true });
    const navigate = useNavigate();
    const notify = useNotify();
    const { user, isLoading: authLoading } = useAuth();
    const { openSignup } = useAccountForm();
    const { createThread } = useCommunityMutations();

    const [params] = useSearchParams();
    const presetId = Number(params.get("game")) || undefined;
    const topicParam = params.get("topic");
    const presetTopic =
        !presetId && isThreadTopic(topicParam) ? topicParam : undefined;
    const { data: preset } = useGame(presetId);

    /* A thread left half-written is kept on this device and picked up here,
       unless this visit came from a different game's or topic's page:
       that's a fresh thread about that. */
    const [restored] = useState(() => {
        const draft = readThreadDraft();
        if (!draft || !hasContent(draft)) return null;
        if (
            presetId &&
            (draft.topic || (draft.game && draft.game.id !== presetId))
        )
            return null;
        if (
            presetTopic &&
            (draft.game || (draft.topic && draft.topic !== presetTopic))
        )
            return null;
        // One kept from when there was a topic there no longer is.
        return isThreadTopic(draft.topic) ? draft : { ...draft, topic: null };
    });
    const [kind, setKind] = useState<SubjectKind>(
        restored?.topic || (!restored?.game && presetTopic) ? "topic" : "game"
    );
    const [topic, setTopic] = useState<ThreadTopic | null>(
        restored?.topic ?? presetTopic ?? null
    );
    const [game, setGame] = useState<PickedGame | null>(restored?.game ?? null);
    const [touchedGame, setTouchedGame] = useState(!!restored?.game);
    const [title, setTitle] = useState(restored?.title ?? "");
    const [body, setBody] = useState<RichTextDoc | null>(
        restored?.body ?? null
    );
    const [editorKey, setEditorKey] = useState(0);

    useEffect(() => {
        const draft = {
            game: kind === "game" ? game : null,
            topic: kind === "topic" ? topic : null,
            title,
            body,
        };
        if (hasContent(draft)) writeThreadDraft(draft);
        else clearThreadDraft();
    }, [kind, game, topic, title, body]);

    const startOver = () => {
        clearThreadDraft();
        setGame(null);
        setTopic(null);
        setTouchedGame(true);
        setTitle("");
        setBody(null);
        // the editor holds its own document, so it starts again empty
        setEditorKey((key) => key + 1);
    };
    const [uploading, setUploading] = useState(false);
    const [attempted, setAttempted] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);

    // Arriving from a game's page fills the game in, unless it was changed.
    useEffect(() => {
        if (preset && !game && !touchedGame) {
            setGame({
                id: preset.id,
                title: preset.title,
                coverUrl: preset.coverUrl,
                releaseDate: preset.releaseDate,
            });
        }
    }, [preset, game, touchedGame]);

    if (authLoading) return <TextSkeleton lines={6} />;

    if (!user) {
        return (
            <EmptyPlate
                title="Join to start a thread"
                body="Join PlayRates to start a thread."
                action={<Button onClick={openSignup}>Join PlayRates</Button>}
            />
        );
    }

    const titleCheck = ThreadTitleSchema.safeParse(title);
    const errors = {
        game:
            kind === "topic"
                ? topic
                    ? undefined
                    : "Pick the topic this thread is about"
                : game
                  ? undefined
                  : "Pick the game this thread is about",
        title: titleCheck.success
            ? undefined
            : titleCheck.error.issues[0]?.message,
        body:
            body && !isEmptyDoc(body)
                ? undefined
                : "Say something to start it off",
    };
    const valid = !errors.game && !errors.title && !errors.body;

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setAttempted(true);
        if (!valid || !body || uploading) return;
        const subject =
            kind === "topic"
                ? topic && { kind: "topic" as const, topic }
                : game && { kind: "game" as const, gameId: game.id };
        if (!subject) return;

        try {
            const created = await createThread.mutateAsync({
                subject,
                title: title.trim(),
                body,
            });
            clearThreadDraft();
            navigate(threadPath(created.thread.id), { replace: true });
        } catch (error) {
            notify(
                error instanceof Error
                    ? error.message
                    : "That thread didn’t post",
                "error"
            );
        }
    };

    const backTo = presetId ? `/game/${presetId}` : categoryPath(presetTopic);

    return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
            <PageHeader
                title="Start a thread"
                // Its game's trail once the game is in, so the way back
                // doesn't change under a thumb.
                trail={
                    presetId
                        ? preset && newThreadTrail(preset)
                        : newThreadTrail(presetTopic)
                }
                actions={
                    restored && (
                        <p className="text-label text-content-muted">
                            Picked up where you left off.{" "}
                            <button
                                type="button"
                                onClick={startOver}
                                className="relative cursor-pointer text-brand-text before:absolute before:-inset-3 before:content-[''] hover:underline sm:before:hidden"
                            >
                                Start over
                            </button>
                        </p>
                    )
                }
            />

            <HouseRules />

            <form
                ref={formRef}
                onSubmit={(event) => void submit(event)}
                noValidate
                className={cardClass("flex flex-col gap-5")}
            >
                <div className="flex flex-col gap-3">
                    <SegmentedChoice
                        fill
                        segments={KINDS}
                        value={kind}
                        onChange={setKind}
                        label="What this thread is about"
                    />
                    {kind === "game" ? (
                        <Field
                            label="Game"
                            error={attempted ? errors.game : undefined}
                        >
                            {(a11y) => (
                                <GamePicker
                                    {...a11y}
                                    value={game}
                                    onChange={(next) => {
                                        setTouchedGame(true);
                                        setGame(next);
                                    }}
                                />
                            )}
                        </Field>
                    ) : (
                        <fieldset>
                            <legend className="mb-2 text-label-sm text-content-muted">
                                Topic
                            </legend>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {THREAD_TOPICS.map((value) => (
                                    <label
                                        key={value}
                                        className={cn(
                                            "flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border px-3 py-2 text-body-sm",
                                            topic === value
                                                ? "border-brand bg-surface-selected text-content"
                                                : "border-subtle text-content-secondary hover:border-strong"
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="topic"
                                            value={value}
                                            checked={topic === value}
                                            onChange={() => setTopic(value)}
                                            className="accent-brand"
                                        />
                                        <img
                                            src={topicCover(value, 0)}
                                            alt=""
                                            className="aspect-3/4 w-8 shrink-0 rounded-xs object-cover"
                                        />
                                        {TOPIC_WORDS[value].name}
                                    </label>
                                ))}
                            </div>
                            {attempted && errors.game && (
                                <p
                                    role="alert"
                                    className="mt-1.5 text-xs text-danger"
                                >
                                    {errors.game}
                                </p>
                            )}
                        </fieldset>
                    )}
                </div>

                <Field
                    label="Title"
                    help={`${title.trim().length}/${TITLE_MAX}`}
                    error={attempted ? errors.title : undefined}
                >
                    {(a11y) => (
                        <Input
                            {...a11y}
                            value={title}
                            maxLength={TITLE_MAX}
                            placeholder="What do you want to talk about?"
                            onChange={(event) => setTitle(event.target.value)}
                        />
                    )}
                </Field>

                <div className="flex flex-col">
                    <span className="mb-2 text-label-sm text-content-muted">
                        First message
                    </span>
                    <RichTextEditor
                        key={editorKey}
                        initial={editorKey === 0 ? restored?.body : null}
                        label="First message"
                        placeholder="Write your first message. Replies go under it."
                        onChange={setBody}
                        onUploadingChange={setUploading}
                        onSubmit={() => formRef.current?.requestSubmit()}
                        disabled={createThread.isPending}
                    />
                    {attempted && errors.body && (
                        <p role="alert" className="mt-1.5 text-xs text-danger">
                            {errors.body}
                        </p>
                    )}
                    <p className="mt-1.5 text-xs text-content-muted">
                        The first message can’t be edited once it’s posted.
                    </p>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-subtle pt-4 sm:flex-row sm:items-center sm:justify-end">
                    <SubmitHint verb="post" className="sm:mr-auto" />
                    <Link
                        to={backTo}
                        className={buttonClass("secondary", "w-full sm:w-auto")}
                    >
                        Cancel
                    </Link>
                    <Button
                        type="submit"
                        className="w-full sm:w-auto"
                        disabled={uploading || createThread.isPending}
                    >
                        {uploading
                            ? "Waiting for pictures…"
                            : createThread.isPending
                              ? "Posting…"
                              : "Post thread"}
                    </Button>
                </div>
            </form>
        </div>
    );
};

export default NewThreadPage;
