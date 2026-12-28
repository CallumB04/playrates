import { X } from "lucide-react";
import type { ProfileAccent } from "@playrates/shared";
import type { fetchReferralInvite } from "../../api";
import { formatCount } from "../../lib/format";
import BrandPattern from "../ui/BrandPattern";
import Button from "../ui/Button";
import { cardClass } from "../ui/cardClass";
import ProfilePicture from "../ProfilePicture";
import AvatarFrame from "./AvatarFrame";
import { TokenCoin } from "./TokenAmount";

export interface InviteCardProps {
    invite: Awaited<ReturnType<typeof fetchReferralInvite>>;
    onJoin: () => void;
    onClose: () => void;
}

/** What InviteBanner shows once there's an invite to show. */
const InviteCard = ({ invite, onJoin, onClose }: InviteCardProps) => (
    <aside
        aria-label="Your invite"
        className={cardClass(
            "relative isolate mb-6 flex flex-col gap-4 overflow-hidden sm:flex-row sm:items-center"
        )}
    >
        {/* As a game's art sits behind a card: gone under the words. */}
        <div
            aria-hidden
            className="absolute inset-0 -z-10 hidden [mask-image:linear-gradient(to_right,transparent_45%,rgb(0_0_0/0.4))] sm:block"
        >
            <BrandPattern lit="none" cell={48} />
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3 pr-10 sm:pr-0">
            <AvatarFrame frame={invite.frame} size="sm" className="shrink-0">
                <ProfilePicture
                    variant="nav"
                    file={invite.avatarUrl ?? ""}
                    username={invite.username}
                    accent={invite.accent as ProfileAccent}
                    link={false}
                />
            </AvatarFrame>
            <div className="min-w-0">
                <p className="text-body-sm font-semibold text-content">
                    {invite.username} invited you to PlayRates
                </p>
                <p className="mt-0.5 text-label text-content-secondary">
                    Join for{" "}
                    <span className="font-semibold whitespace-nowrap text-accent-content">
                        +{formatCount(invite.reward.xp)} XP
                    </span>{" "}
                    and{" "}
                    <span className="inline-flex items-center gap-1 align-[-0.15em] whitespace-nowrap">
                        +{formatCount(invite.reward.tokens)}
                        <TokenCoin className="size-3.5" />
                        <span className="sr-only">tokens</span>
                    </span>
                </p>
            </div>
        </div>
        <Button onClick={onJoin} className="w-full sm:w-auto">
            Join PlayRates
        </Button>
        <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-sm text-content-muted hover:bg-surface-hover hover:text-content sm:static sm:size-9"
        >
            <X size={16} aria-hidden />
        </button>
    </aside>
);

export default InviteCard;
