import type { PlatformSystem } from "@playrates/shared";
import { systemOptions } from "../../lib/platformIcons";
import Dropdown from "../ui/Dropdown";

export interface LogPlatformProps {
    value: string;
    systems: PlatformSystem[];
    /** Has to name one, so "Not set" isn't offered. */
    required: boolean;
    onChange: (system: string) => void;
    error: string | null;
}

/** Which platform a log is for. */
const LogPlatform = ({
    value,
    systems,
    required,
    onChange,
    error,
}: LogPlatformProps) => (
    <div>
        <span
            id="log-platform-label"
            className="mb-2 block text-label text-content-muted"
        >
            Platform
        </span>
        <Dropdown
            options={systemOptions(systems, required ? undefined : "Not set")}
            value={value}
            placeholder="Not set"
            aria-labelledby="log-platform-label"
            onChange={onChange}
        />
        {error && (
            <p role="alert" className="mt-2 text-body-sm text-danger">
                {error}
            </p>
        )}
    </div>
);

export default LogPlatform;
