import { useState, type FormEvent } from "react";
import AgreeToTerms from "../../../components/auth/AgreeToTerms";
import {
    isFilledEmail,
    NOT_A_LOGIN,
} from "../../../components/auth/filledEmail";
import FormField from "../../../components/auth/FormField";
import NewsOptIn from "../../../components/auth/NewsOptIn";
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
            await update.mutateAsync({
                username: name,
                // A provider sign-up starts with it off.
                ...(news ? { emailPrefs: { news: true } } : {}),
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
        <JoinShell
            closable={false}
            corner={
                <button
                    type="button"
                    onClick={onLogOut}
                    className="min-h-11 cursor-pointer rounded-sm px-1 text-body-sm text-content-on-media/85 focus-visible:outline-2 focus-visible:outline-content-on-media lg:hidden"
                >
                    Log out
                </button>
            }
        >
            <StepHeading title="Pick your username" />
            <form
                onSubmit={submit}
                className="mt-6 flex flex-col gap-5 max-lg:flex-1"
            >
                <FormField
                    label="Username"
                    value={value}
                    onChange={(e) => {
                        if (isFilledEmail(e)) return;
                        setValue(e.target.value);
                        setError(undefined);
                    }}
                    placeholder="yourname"
                    {...NOT_A_LOGIN}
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
                </div>
                <Button
                    type="submit"
                    size="lg"
                    className="min-h-13 w-full max-lg:mt-auto"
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
                    className="max-lg:hidden"
                >
                    Log out
                </Button>
            </form>
        </JoinShell>
    );
};

export default UsernameStep;
