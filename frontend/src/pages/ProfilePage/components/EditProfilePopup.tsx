import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import {
    BirthDateSchema,
    type AboutField,
    type Profile,
    type ProfileAccent,
    type ProfileSection,
    type StyleInput,
} from "@playrates/shared";
import {
    useRemoveAvatar,
    useUpdateAvatar,
    useUpdateProfile,
} from "../../../hooks/queries/useProfiles";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import { useProgress, useSetStyle } from "../../../hooks/queries/useProgress";
import LookFields, { type LookChoice } from "./LookFields";
import { memberMessage } from "../../../lib/errorMessage";
import Popup from "../../../components/ui/Popup";
import DiscardPopup from "../../../components/ui/DiscardPopup";
import { useDiscardGuard } from "../../../components/ui/useDiscardGuard";
import Button from "../../../components/ui/Button";
import Field from "../../../components/ui/Field";
import { Input, Textarea } from "../../../components/ui/Input";
import { ABOUT_ROWS, aboutError, latestBirthDate } from "../lib/about";
import AboutFieldInput from "./AboutFieldInput";
import AvatarField, {
    type AvatarChoice,
} from "../../../components/AvatarField";
import AccentPicker from "../../../components/ui/AccentPicker";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { cn } from "../../../lib/cn";
import { willShowPicture } from "../../../components/avatarChoice";

type View = "profile" | "about" | "socials" | "look";

type AboutValues = Record<AboutField, string>;

interface EditProfilePopupProps {
    closePopup: () => void;
    user: Profile;
}

const BIO_LIMIT = 160;

/* A heading, not a <label>: the picture and the colour are each a group of
   controls carrying their own accessible name, and a label pointing at a
   group would have nothing to attach to. */
const Group = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex flex-col">
        <span className="mb-2 text-label-sm text-content-muted">{label}</span>
        {children}
    </div>
);

/** A part of the Socials tab, shut until it's wanted, saying how many are
 *  filled. One holding a mistake stays open, so it can be seen. */
const Fold = ({
    label,
    filled,
    defaultOpen,
    flagged,
    children,
}: {
    label: string;
    filled: number;
    defaultOpen: boolean;
    flagged: boolean;
    children: ReactNode;
}) => {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <details
            open={open || flagged}
            onToggle={(e) => setOpen(e.currentTarget.open)}
            className="group rounded-md border border-subtle"
        >
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 text-body-sm font-medium text-content [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{label}</span>
                {filled > 0 && (
                    <span className="text-label text-content-muted">
                        {filled} added
                    </span>
                )}
                <ChevronDown
                    size={16}
                    aria-hidden
                    className="text-content-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
            </summary>
            <div className="flex flex-col gap-3 border-t border-subtle p-3">
                {children}
            </div>
        </details>
    );
};

const Panel = ({
    id,
    shown,
    children,
}: {
    id: string;
    shown: boolean;
    children: ReactNode;
}) => (
    <div
        id={id}
        role="tabpanel"
        aria-labelledby={`${id}-tab`}
        className={cn(
            "col-start-1 row-start-1 flex flex-col gap-4",
            !shown && "invisible"
        )}
    >
        {children}
    </div>
);

const PrivacyNote = () => (
    <p className="text-label-sm text-content-muted">
        You choose who sees each of these, beside it on your profile or in{" "}
        <Link
            to="/settings?section=privacy"
            className="text-content underline hover:text-brand-text"
        >
            Settings
        </Link>
        .
    </p>
);

/**
 * The profile editor, in four views so none of them scrolls: the picture
 * and bio, who you are, where else to find you, and how you look. One Save
 * covers all four. The username only changes capitalisation here — a real rename has
 * to check availability, so it lives in Settings.
 */
const EditProfilePopup: React.FC<EditProfilePopupProps> = ({
    closePopup,
    user,
}) => {
    const notify = useNotify();
    const [view, setView] = useState<View>("profile");
    const ids = useId();
    const panelId = (of: View) => `${ids}-${of}`;
    const updateProfile = useUpdateProfile();
    const updateAvatar = useUpdateAvatar();
    const removeAvatar = useRemoveAvatar();
    const setStyle = useSetStyle();
    const { data: progress } = useProgress();
    const wornLook: LookChoice | null = progress
        ? {
              frame: progress.look.frameChoice,
              cardTheme: progress.look.cardTheme,
              nameFont: progress.look.nameFont,
              nameColour: progress.look.nameColour,
          }
        : null;
    // Null until changed, so progress arriving late fills it in.
    const [look, setLook] = useState<LookChoice | null>(null);
    const shownLook = look ?? wornLook;
    const lookChanges = (
        shownLook && wornLook
            ? Object.fromEntries(
                  (Object.keys(shownLook) as (keyof LookChoice)[])
                      .filter((k) => shownLook[k] !== wornLook[k])
                      .map((k) => [k, shownLook[k]])
              )
            : {}
    ) as Partial<LookChoice>;
    const lookDirty = Object.keys(lookChanges).length > 0;
    const [order, setOrder] = useState<ProfileSection[]>(user.sectionOrder);
    const orderDirty = order.join() !== user.sectionOrder.join();

    const [bio, setBio] = useState(user.bio);
    const [username, setUsername] = useState(user.username);
    const [avatar, setAvatar] = useState<AvatarChoice>({ kind: "unchanged" });
    const [accent, setAccent] = useState<ProfileAccent>(user.accent);
    const [pictureError, setPictureError] = useState<string | null>(null);
    const initialAbout = Object.fromEntries(
        ABOUT_ROWS.map(({ field }) => [field, user.about[field] ?? ""])
    ) as AboutValues;
    const [about, setAbout] = useState<AboutValues>(initialAbout);
    const aboutErrors = Object.fromEntries(
        ABOUT_ROWS.map(({ field }) => [field, aboutError(field, about[field])])
    ) as Record<AboutField, string | undefined>;
    // Only ever your own profile here, so the birthday is in the session.
    const { user: me } = useAuth();
    const initialBirthDate = me?.birthDate ?? "";
    const [birthDate, setBirthDate] = useState(initialBirthDate);
    const birthDateError =
        birthDate === ""
            ? undefined
            : BirthDateSchema.safeParse(birthDate).error?.issues[0]?.message;
    const birthDateDirty = birthDate !== initialBirthDate;
    const aboutInvalid =
        Object.values(aboutErrors).some(Boolean) || !!birthDateError;
    const invalidIn = (of: View) =>
        (of === "about" && !!birthDateError) ||
        ABOUT_ROWS.some(
            ({ field, group }) => group === of && aboutErrors[field]
        );
    const changedAbout = Object.fromEntries(
        ABOUT_ROWS.filter(
            ({ field }) => about[field].trim() !== initialAbout[field]
        ).map(({ field }) => [field, about[field].trim()])
    );

    const inputsFor = (of: View, half = false) =>
        ABOUT_ROWS.filter((row) => row.group === of && !!row.half === half).map(
            (row) => (
                <AboutFieldInput
                    key={row.field}
                    row={row}
                    value={about[row.field]}
                    onChange={(value) =>
                        setAbout({ ...about, [row.field]: value })
                    }
                    error={aboutErrors[row.field]}
                />
            )
        );

    const rowsOf = (of: View, half: boolean) =>
        ABOUT_ROWS.filter((row) => row.group === of && !!row.half === half);
    const filledIn = (of: View, half = false) =>
        rowsOf(of, half).filter((row) => about[row.field].trim() !== "").length;
    const flaggedIn = (of: View, half = false) =>
        rowsOf(of, half).some((row) => !!aboutErrors[row.field]);

    const sameLetters = username.toLowerCase() === user.username.toLowerCase();
    const fieldsDirty =
        bio !== user.bio ||
        username !== user.username ||
        accent !== user.accent ||
        orderDirty ||
        birthDateDirty ||
        Object.keys(changedAbout).length > 0;
    const dirty = fieldsDirty || lookDirty || avatar.kind !== "unchanged";
    const saving =
        updateProfile.isPending ||
        setStyle.isPending ||
        updateAvatar.isPending ||
        removeAvatar.isPending;

    const save = async () => {
        if (!sameLetters) return;
        setPictureError(null);
        /* The words first. A picture the server turns away should not take
           the bio and colour down with it; once they are saved the form
           holds only the picture, so Save again retries just that. */
        try {
            // the mutation seeds the profile caches, so the page updates straight away
            if (fieldsDirty) {
                await updateProfile.mutateAsync({
                    username,
                    bio,
                    accent,
                    ...(orderDirty ? { sectionOrder: order } : {}),
                    ...changedAbout,
                    ...(birthDateDirty
                        ? { birthDate: birthDate || null }
                        : {}),
                });
            }
            if (lookDirty) {
                const { frame, ...rest } = lookChanges;
                await setStyle.mutateAsync({
                    ...rest,
                    ...(frame !== undefined
                        ? { frame: frame as StyleInput["frame"] }
                        : {}),
                });
            }
        } catch (error) {
            notify(
                memberMessage(error, "Couldn’t update your profile"),
                "error"
            );
            return;
        }
        try {
            if (avatar.kind === "picked") {
                await updateAvatar.mutateAsync(avatar.image);
            } else if (avatar.kind === "removed") {
                await removeAvatar.mutateAsync();
            }
        } catch (error) {
            setPictureError(memberMessage(error, "Your picture didn’t save."));
            notify(
                fieldsDirty
                    ? "Saved, apart from the picture"
                    : "Your picture didn’t save",
                "error"
            );
            return;
        }
        notify("Profile updated", "success");
        closePopup();
    };

    const guard = useDiscardGuard(dirty, closePopup);

    return (
        <Popup
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId="edit-profile-title"
            width="w-full sm:max-w-[520px]"
            long
            title="Edit profile"
            footer={
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        variant="secondary"
                        className="w-full sm:w-auto"
                        onClick={guard.requestClose}
                    >
                        Cancel
                    </Button>
                    <Button
                        className="w-full sm:w-auto"
                        onClick={() => void save()}
                        disabled={!dirty || !sameLetters || aboutInvalid || saving}
                    >
                        {saving ? "Saving…" : "Save changes"}
                    </Button>
                </div>
            }
        >
            <SegmentedChoice
                label="Edit profile views"
                segments={[
                    { value: "profile", label: "Profile" },
                    {
                        value: "about",
                        label: "About",
                        flagged: invalidIn("about") || !sameLetters,
                    },
                    {
                        value: "socials",
                        label: "Socials",
                        flagged: invalidIn("socials"),
                    },
                    { value: "look", label: "Look" },
                ]}
                value={view}
                onChange={setView}
                panelId={panelId}
                fill
            />

            {/* Stacked in one cell, so the popup is as tall as its tallest
                view and doesn't jump between them. The hidden ones keep
                their place, and their state. */}
            <div className="mt-4 grid">
                <Panel id={panelId("profile")} shown={view === "profile"}>
                    <Group label="Profile picture">
                        <AvatarField
                            username={user.username}
                            accent={accent}
                            current={user.avatarUrl}
                            choice={avatar}
                            onChange={(choice) => {
                                setPictureError(null);
                                setAvatar(choice);
                            }}
                            disabled={saving}
                            saveError={pictureError}
                        />
                        {/* The colour fills the initial in place of a picture,
                            so it is offered only while there is none. */}
                        {!willShowPicture(user.avatarUrl, avatar) && (
                            <div className="mt-4">
                                <p className="mb-2 text-label text-content-muted">
                                    Or a colour behind your initial
                                </p>
                                <AccentPicker
                                    label="Colour behind your initial"
                                    value={accent}
                                    onChange={setAccent}
                                    disabled={saving}
                                />
                            </div>
                        )}
                    </Group>
                    <Field
                        label="Bio"
                        help={`${bio.length} of ${BIO_LIMIT} characters`}
                    >
                        {(a11y) => (
                            <Textarea
                                rows={3}
                                value={bio}
                                maxLength={BIO_LIMIT}
                                placeholder="A line or two about you and what you play"
                                onChange={(e) => setBio(e.target.value)}
                                {...a11y}
                            />
                        )}
                    </Field>
                </Panel>
                <Panel id={panelId("about")} shown={view === "about"}>
                    <div className="grid grid-cols-2 gap-3">
                        {inputsFor("about", true)}
                    </div>
                    {inputsFor("about")}
                    <Field
                        label="Date of birth"
                        help="Only your age shows, never the date."
                        error={birthDateError}
                    >
                        {(a11y) => (
                            <Input
                                type="date"
                                value={birthDate}
                                max={latestBirthDate()}
                                onChange={(e) => setBirthDate(e.target.value)}
                                {...a11y}
                            />
                        )}
                    </Field>
                    <Field
                        label="Username capitalisation"
                        help={
                            <>
                                Rename in{" "}
                                <Link
                                    to="/settings"
                                    className="text-content underline hover:text-brand-text"
                                >
                                    Settings
                                </Link>
                                .
                            </>
                        }
                        error={
                            sameLetters
                                ? undefined
                                : `Keep the same letters as ${user.username}.`
                        }
                    >
                        {(a11y) => (
                            <Input
                                value={username}
                                maxLength={user.username.length}
                                onChange={(e) => setUsername(e.target.value)}
                                {...a11y}
                            />
                        )}
                    </Field>
                    <PrivacyNote />
                </Panel>
                {/* Folded in two: open together, the links and IDs made the
                    popup taller than most screens. */}
                <Panel id={panelId("socials")} shown={view === "socials"}>
                    <Fold
                        label="Social links"
                        filled={filledIn("socials")}
                        flagged={flaggedIn("socials")}
                        defaultOpen={false}
                    >
                        {inputsFor("socials")}
                    </Fold>
                    <Fold
                        label="Gamer IDs"
                        filled={filledIn("socials", true)}
                        flagged={flaggedIn("socials", true)}
                        defaultOpen={false}
                    >
                        <p className="text-label-sm text-content-muted">
                            For friends to add you. Nobody else sees them unless
                            you change that in Settings.
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {inputsFor("socials", true)}
                        </div>
                    </Fold>
                    <PrivacyNote />
                </Panel>
                <Panel id={panelId("look")} shown={view === "look"}>
                    {progress && shownLook ? (
                        <LookFields
                            username={user.username}
                            avatarUrl={user.avatarUrl}
                            accent={accent}
                            level={progress.level.level}
                            choice={shownLook}
                            onChange={setLook}
                            owned={progress.look}
                            order={order}
                            onOrder={setOrder}
                        />
                    ) : null}
                </Panel>
            </div>
            <DiscardPopup guard={guard} />
        </Popup>
    );
};

export default EditProfilePopup;
