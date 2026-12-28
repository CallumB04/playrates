import { useState, type FormEvent } from "react";
import AgreeToTerms from "../../../components/auth/AgreeToTerms";
import FormField from "../../../components/auth/FormField";
import NewsOptIn from "../../../components/auth/NewsOptIn";
import TipsOptIn from "../../../components/auth/TipsOptIn";
import StepHeading from "../../../components/auth/StepHeading";
import Button from "../../../components/ui/Button";
import { ApiError } from "../../../api/client";
import { useUpdateProfile } from "../../../hooks/queries/useProfiles";
import { useUsernameAvailability } from "../../../hooks/useUsernameAvailability";
import JoinShell from "../../JoinPage/components/JoinShell";

/**
 * A Google or Discord sign-up arrives on a generated name and without the
 * sign-up form's agreement, so it gets both here before anything else. The
 * field starts empty on purpose: a name lifted from the provider account is
 * not one anybody chose here.
 */
const UsernameStep = ({ onLogOut }: { onLogOut: () => void }) => {
    const update = useUpdateProfile();
    const [value, setValue] = useState("");
    const [agreed, setAgreed] = useState(false);
    const [news, setNews] = useState(false);
    const [tips, setTips] = useState(false);
    const [error, setError] = useState<string>();
    const availability = useUsernameAvailability(value);

    const name = value.trim();
    const fieldError =
        error ??
        (availability.state === "taken"
            ? "Sorry, that username is taken."
            : availability.state === "invalid"
              ? availability.reason
              : undefined);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(undefined);
        try {
            // A provider sign-up starts with both off; ticked, they're on.
            const emailPrefs = {
                ...(news && { news: true }),
                ...(tips && { tips: true }),
            };
            await update.mutateAsync({
                username: name,
                ...(news || tips ? { emailPrefs } : {}),
            });
        } catch (err) {
            setError(
                err instanceof ApiError && err.status === 409
                    ? "Sorry, that username is taken."
                    : "That didn’t save. Please try again."
            );
        }
    };

    return (
        <JoinShell closable={false}>
            <StepHeading title="Pick your username" />
            <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
                <FormField
                    label="Username"
                    value={value}
                    onChange={(e) => {
                        setValue(e.target.value);
                        setError(undefined);
                    }}
                    placeholder="yourname"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    error={fieldError}
                    help={
                        availability.state === "free"
                            ? `${name} is free. Your profile will be at /user/${name}.`
                            : availability.state === "checking"
                              ? "Checking…"
                              : "Letters, numbers and underscores."
                    }
                />
                <div className="flex flex-col gap-1">
                    <AgreeToTerms
                        checked={agreed}
                        onChange={(e) => setAgreed(e.target.checked)}
                    />
                    <NewsOptIn
                        checked={news}
                        onChange={(e) => setNews(e.target.checked)}
                    />
                    <TipsOptIn
                        checked={tips}
                        onChange={(e) => setTips(e.target.checked)}
                    />
                </div>
                <Button
                    type="submit"
                    size="lg"
                    className="min-h-13 w-full"
                    disabled={
                        availability.state !== "free" ||
                        !agreed ||
                        update.isPending
                    }
                >
                    {update.isPending ? "Saving…" : "Continue"}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    onClick={onLogOut}
                >
                    Log out
                </Button>
            </form>
        </JoinShell>
    );
};

export default UsernameStep;
