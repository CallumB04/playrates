import type { LucideIcon } from "lucide-react";
import TabRow, { TabLabel, TabRowButton } from "../../components/ui/TabRow";
import { cn } from "../../lib/cn";

export interface SettingsSection {
    id: string;
    label: string;
    icon: LucideIcon;
}

interface SettingsNavProps {
    sections: SettingsSection[];
    active: string;
    onSelect: (id: string) => void;
}

/**
 * A rail on desktop. Narrower, the profile's row of tabs, scrolling on a
 * phone.
 */
const SettingsNav = ({ sections, active, onSelect }: SettingsNavProps) => (
    <>
        <TabRow label="Settings sections" active={active} className="lg:hidden">
            {sections.map(({ id, label }) => (
                <TabRowButton
                    key={id}
                    active={id === active}
                    onClick={() => onSelect(id)}
                >
                    <TabLabel>{label}</TabLabel>
                </TabRowButton>
            ))}
        </TabRow>

        <nav
            aria-label="Settings sections"
            className="hidden flex-col gap-1 lg:flex"
        >
            {sections.map(({ id, label, icon: Icon }) => {
                const isActive = id === active;
                return (
                    <button
                        key={id}
                        type="button"
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => onSelect(id)}
                        className={cn(
                            "flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 py-2 text-body-sm lift",
                            "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                            isActive
                                ? "bg-surface-raised font-medium text-content"
                                : "text-content-secondary hover:bg-surface-hover hover:text-content"
                        )}
                    >
                        <Icon
                            size={15}
                            aria-hidden
                            className={cn(
                                "shrink-0",
                                isActive
                                    ? "text-brand-text"
                                    : "text-content-muted"
                            )}
                        />
                        {label}
                    </button>
                );
            })}
        </nav>
    </>
);

export default SettingsNav;
