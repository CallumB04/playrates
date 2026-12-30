import {
    lazy,
    Suspense,
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from "react";
import { popoverClass } from "../ui/popover";
import { Bell } from "lucide-react";
import Modal from "../ui/Modal";
import { useNotifications } from "../../hooks/queries/useNotifications";
import { cn } from "../../lib/cn";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";
import { useDismiss } from "../../hooks/useDismiss";
import {
    bellAsked,
    bellOpened,
    onBellReleased,
} from "../../lib/bellAfterWelcome";
import { whenIdle } from "../../lib/whenIdle";
import { useAuth } from "../../contexts/AuthContext";
import { useInviteFor } from "../progress/useInviteFor";
import { OpenInvite } from "../notifications/openInvite";
import { useMenuTheme } from "../../hooks/useMenuTheme";

/* Every kind of notification has its own way to draw, which adds up. Only
   wanted once the bell is opened, and fetched when the page is idle so it
   opens straight away. */
const loadPanel = () => import("../notifications/NotificationPanel");
const NotificationPanel = lazy(loadPanel);

const RequestsList = lazy(() => import("../notifications/RequestsList"));

const PanelLoading = () => <div aria-busy className="min-h-40" />;

/** Long enough after a newcomer's first page to be seen opening. */
const OPENS_AFTER = 700;

/** Past this the badge stops being a number and starts being a hint. */
const BADGE_CAP = 9;

/**
 * The bell, and the inbox behind it. A bottom sheet below `sm`, a popover
 * anchored to the bell from there up.
 *
 * The badge's count comes from the same query the panel lists, so opening
 * the menu costs nothing and the badge is never a request behind the list.
 */
const NotificationMenu = () => {
    const [open, setOpen] = useState(false);
    const menuTheme = useMenuTheme();
    // Over the page in the bell's place, as it's a list to work through.
    const [requests, setRequests] = useState(false);
    // Outside the panel, so it outlives the bell closing.
    const invite = useInviteFor(useAuth().user);
    const wrapRef = useRef<HTMLDivElement>(null);
    // `sm` is where the sheet gives way to the popover.
    const isPhone = !useMediaQuery(BREAKPOINT.sm);
    const titleId = useId();

    const { data } = useNotifications(false);
    // Unread rows, friend requests waiting on an answer included, a group
    // of them counting once. Closing the bell reads what it showed, so after
    // a look only the requests are left.
    const unread = data ? (data.unreadRows ?? data.unread) : 0;

    useEffect(() => whenIdle(() => void loadPanel()), []);

    // Straight from the welcome, it opens itself, the once.
    const loaded = !!data;
    useEffect(() => {
        if (!loaded) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const openSoon = () => {
            if (!bellAsked()) return;
            timer = setTimeout(() => {
                bellOpened();
                setOpen(true);
            }, OPENS_AFTER);
        };
        openSoon();
        const stop = onBellReleased(openSoon);
        return () => {
            stop();
            clearTimeout(timer);
        };
    }, [loaded]);

    // Undo on a cleared notification is pressed in a toast, outside the
    // bell; pressing it shouldn't close the bell it's undoing in.
    const toasts = useMemo(
        () => ({
            get current() {
                return document.querySelector<HTMLElement>(
                    "[data-toast-stack]"
                );
            },
        }),
        []
    );

    // The sheet on a phone closes itself, through Modal.
    useDismiss([wrapRef, toasts], () => setOpen(false), {
        enabled: open && !isPhone,
        escape: true,
    });

    const close = () => setOpen(false);
    const openRequests = () => {
        setOpen(false);
        setRequests(true);
    };
    const openInvite = () => {
        setOpen(false);
        invite.open();
    };
    const closeRequests = useCallback(() => setRequests(false), []);

    return (
        <div ref={wrapRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label={
                    unread > 0
                        ? `Notifications, ${unread} unread`
                        : "Notifications"
                }
                className={cn(
                    "relative flex size-9 items-center justify-center rounded-sm lift before:absolute before:-inset-1 before:content-[''] hover:text-brand-text sm:size-11 sm:before:hidden",
                    open ? "text-brand-text" : "text-content"
                )}
            >
                <Bell size={20} />
                {unread > 0 && (
                    <span
                        aria-hidden
                        className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full border border-surface bg-brand px-1 text-stamp font-semibold text-content-on-solid sm:top-1.5 sm:right-1.5"
                    >
                        <span className="cap-box">
                            {unread > BADGE_CAP ? `${BADGE_CAP}+` : unread}
                        </span>
                    </span>
                )}
            </button>

            <OpenInvite.Provider value={openInvite}>
                {open &&
                    (isPhone ? (
                        /* w-full, or the sheet shrinks to its contents — an
                       empty archive left it a small box adrift in the middle
                       of the screen. */
                        <Modal
                            onClose={close}
                            labelledBy={titleId}
                            className="w-full"
                        >
                            <Suspense fallback={<PanelLoading />}>
                                <NotificationPanel
                                    onNavigate={close}
                                    onRequests={openRequests}
                                    titleId={titleId}
                                />
                            </Suspense>
                        </Modal>
                    ) : (
                        <div
                            role="dialog"
                            aria-labelledby={titleId}
                            className={popoverClass(
                                cn(
                                    "absolute top-[calc(100%+0.6rem)] right-0 z-40 w-[24rem] p-3 [--pop-origin:top_right]",
                                    menuTheme
                                ),
                                "menu"
                            )}
                        >
                            <Suspense fallback={<PanelLoading />}>
                                <NotificationPanel
                                    onNavigate={close}
                                    onRequests={openRequests}
                                    titleId={titleId}
                                />
                            </Suspense>
                        </div>
                    ))}
            </OpenInvite.Provider>
            {invite.sheet}
            {requests && (
                <Suspense fallback={null}>
                    <RequestsList onClose={closeRequests} />
                </Suspense>
            )}
        </div>
    );
};

export default NotificationMenu;
