import { useState } from "react";
import { Check, Globe, Lock, Users } from "lucide-react";
import {
    ageOn,
    type ProfileVisibility,
    type UpdateProfileInput,
} from "@playrates/shared";
import Field from "../../../components/ui/Field";
import { Input } from "../../../components/ui/Input";
import Toggle from "../../../components/ui/Toggle";
import { cn } from "../../../lib/cn";
import { todayIsoDate } from "../../../lib/format";
import { keepChoices, readChoices } from "../../../lib/welcomeChoices";
import ProfilePreview from "../components/ProfilePreview";
import { Go, Split, Step, Title } from "../components/Step";
import { useJourney } from "../lib/journeyContext";

const WHO = [
    {
        value: "everyone",
        name: "Everyone",
        line: "Anyone can see your profile and games, on PlayRates and in search engines.",
        Icon: Globe,
    },
    {
        value: "friends",
        name: "Friends",
        line: "People can find you, but only your friends can see your games.",
        Icon: Users,
    },
    {
        value: "private",
        name: "Only me",
        line: "People can find you, but nobody else can see your games.",
        Icon: Lock,
    },
] as const satisfies { value: ProfileVisibility; [key: string]: unknown }[];

const ADULT = 18;

/**
 * Who sees their profile. Everyone is chosen already for somebody we know is
 * an adult. A member can be 13, so for anybody else nothing is, and they
 * can't finish without choosing. Kept on the device as they leave; the finish sends it.
 */
const VisibilityStep = () => {
    const { user, preview, next } = useJourney();
    const kept = readChoices(user.id);
    const [who, setWho] = useState<ProfileVisibility | null>(
        () =>
            kept.profile?.profileVisibility ??
            (user.birthDate && ageOn(user.birthDate, todayIsoDate()) >= ADULT
                ? "everyone"
                : null)
    );
    const [firstName, setFirstName] = useState(
        kept.profile?.firstName ?? user.firstName ?? ""
    );
    // A real name is theirs to give out, so it starts hidden.
    const [showName, setShowName] = useState(
        kept.profile?.aboutVisibility?.firstName === "everyone"
    );

    const finish = () => {
        if (!who) return;
        const name = firstName.trim();
        const profile: UpdateProfileInput = {
            profileVisibility: who,
            ...(name || user.firstName
                ? {
                      firstName: name || null,
                      aboutVisibility: {
                          firstName: showName ? "everyone" : "private",
                      },
                  }
                : {}),
        };
        if (!preview) keepChoices(user.id, { profile });
        next();
    };

    const go = (
        <Go onClick={finish} disabled={!who}>
            Finish
        </Go>
    );
    return (
        <Step foot={go}>
            <Split
                action={go}
                scroll
                side={
                    <div className="flex flex-col gap-6">
                        <Title className="pt-1 group-data-keyboard/frame:max-lg:sr-only">
                            Who can see your profile?
                        </Title>
                        <div
                            role="radiogroup"
                            aria-label="Who can see your profile?"
                            className="flex flex-col gap-3"
                        >
                            {WHO.map(({ value, name, line, Icon }) => {
                                const on = value === who;
                                return (
                                    <label
                                        key={value}
                                        className={cn(
                                            "flex min-h-18 cursor-pointer items-center gap-4 rounded-lg border px-4 py-3 text-left transition-colors duration-150",
                                            "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                                            on
                                                ? "border-brand bg-brand-subtle ring-1 ring-brand"
                                                : "border-subtle bg-surface-raised hover:border-strong"
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="who"
                                            value={value}
                                            checked={on}
                                            onChange={() => setWho(value)}
                                            className="sr-only"
                                        />
                                        <Icon
                                            size={24}
                                            aria-hidden
                                            className={cn(
                                                "shrink-0",
                                                on
                                                    ? "text-brand-text"
                                                    : "text-content-muted"
                                            )}
                                        />
                                        <span className="flex-1">
                                            <span className="block text-name font-semibold">
                                                {name}
                                            </span>
                                            <span className="block text-body-sm text-content-secondary">
                                                {line}
                                            </span>
                                        </span>
                                        {on && (
                                            <span className="light wlc-pop grid size-6 shrink-0 place-items-center rounded-full bg-brand text-white">
                                                <Check
                                                    size={14}
                                                    strokeWidth={3}
                                                    aria-hidden
                                                />
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                        <Field label="First name (optional)">
                            {(a11y) => (
                                <Input
                                    {...a11y}
                                    value={firstName}
                                    onChange={(e) =>
                                        setFirstName(e.target.value)
                                    }
                                    maxLength={40}
                                    autoComplete="given-name"
                                    enterKeyHint="done"
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter")
                                            e.currentTarget.blur();
                                    }}
                                    className="min-h-12"
                                />
                            )}
                        </Field>
                        <Toggle
                            checked={showName}
                            onChange={setShowName}
                            label="Show my first name to others"
                            className="self-start"
                        />
                    </div>
                }
            >
                <ProfilePreview
                    background={
                        kept.background?.url ?? user.background?.url ?? null
                    }
                />
            </Split>
        </Step>
    );
};

export default VisibilityStep;
