import { useId, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import Popup from "../ui/Popup";
import Button from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";
import { useNotify } from "../../contexts/NotificationContext";
import { CopyLink, ShareTargets } from "./ShareParts";
import { cn } from "../../lib/cn";

interface ShareSheetProps {
    title: ReactNode;
    /** Under the title: "It's done", say. */
    lede?: ReactNode;
    /** The page's own address, as it should travel. */
    url: string;
    /** What a post says before the link. */
    text: string;
    /** The picture to post, which the sheet shows and hands over. Undefined
     *  while its address is still being worked out: grey until then. */
    imageUrl: string | undefined;
    /** The picture itself, when it's already here: `imageUrl` is then a
     *  blob's, which the site's CSP doesn't let a fetch read. */
    picture?: Blob;
    fileName: string;
    /** Said in the picture's place when there isn't one to be had. */
    noImage?: string;
    /** The picture's shape, so it shows whole: a story is 9:16. */
    aspect?: "aspect-4/5" | "aspect-9/16";
    /** Stands in for the link and the networks while the page isn't open to
     *  anyone else: a link nobody can follow isn't worth handing over. */
    instead?: ReactNode;
    onClose: () => void;
}

/** A part of the actions' name, small, over it. */
const PART = "text-label font-medium text-content-muted";

const imageFile = async (
    imageUrl: string,
    fileName: string,
    picture?: Blob
) => {
    if (picture) return new File([picture], fileName, { type: "image/png" });
    const res = await fetch(imageUrl);
    if (!res.ok) throw new Error(`Image ${res.status}`);
    return new File([await res.blob()], fileName, { type: "image/png" });
};

/** A phone can hand a picture to Instagram, TikTok and the rest; most
 *  desktop browsers can share only a link, if that. */
const canShareFiles = () => {
    try {
        return (
            typeof navigator.canShare === "function" &&
            navigator.canShare({
                files: [new File([""], "probe.png", { type: "image/png" })],
            })
        );
    } catch {
        return false;
    }
};

/**
 * Everywhere a thing can be posted: the phone's own share sheet with the
 * picture where it can take one, a download for the apps that only take a
 * picture, the link, and each network's own post page.
 */
const ShareSheet = ({
    title,
    lede,
    url,
    text,
    imageUrl,
    picture,
    fileName,
    noImage = "The picture couldn’t be made just now.",
    aspect = "aspect-4/5",
    instead,
    onClose,
}: ShareSheetProps) => {
    const titleId = useId();
    const notify = useNotify();
    // Kept against its URL, so a newer picture starts loading afresh.
    const [settled, setSettled] = useState<{
        url: string;
        status: "loaded" | "missing";
    } | null>(null);
    const image =
        imageUrl && settled?.url === imageUrl ? settled.status : "loading";
    const setImage = (status: "loaded" | "missing") =>
        imageUrl && setSettled({ url: imageUrl, status });
    const hasImage = image !== "missing";
    const [busy, setBusy] = useState(false);
    const files = hasImage && !!imageUrl && canShareFiles();

    const shareNative = async () => {
        setBusy(true);
        try {
            await navigator.share(
                files
                    ? {
                          files: [
                              await imageFile(imageUrl!, fileName, picture),
                          ],
                          text: `${text} ${url}`,
                      }
                    : { title: text, text, url }
            );
        } catch (error) {
            // Closing the share sheet is a choice, not a failure.
            if ((error as Error).name !== "AbortError") {
                notify("Couldn’t open sharing", "error");
            }
        } finally {
            setBusy(false);
        }
    };

    const download = async () => {
        if (!imageUrl) return;
        setBusy(true);
        try {
            /* Fetched first: a download attribute on another origin's link
               is ignored, and the picture comes from the API's. */
            const file = await imageFile(imageUrl, fileName, picture);
            const href = URL.createObjectURL(file);
            const a = document.createElement("a");
            a.href = href;
            a.download = fileName;
            a.click();
            setTimeout(() => URL.revokeObjectURL(href), 1000);
        } catch {
            notify("Couldn’t download the picture", "error");
        } finally {
            setBusy(false);
        }
    };

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="w-full sm:max-w-[760px]"
            title={title}
            blurb={lede}
            tone="plain"
        >
            {/* The thing being shared on the left, whole and at its own
                shape, edged and nothing more. On the right, taking it
                away at the top and the networks at the foot, level with
                the picture's own top and bottom. */}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
                <div
                    className={cn(
                        "relative self-start justify-self-center overflow-hidden rounded-md bg-surface-sunken shadow-plate ring-1 ring-subtle",
                        aspect,
                        aspect === "aspect-9/16"
                            ? "h-[min(46dvh,420px)] sm:h-[400px]"
                            : "w-[min(62vw,240px)] sm:w-64"
                    )}
                >
                    {image === "loading" && (
                        <Skeleton className="absolute inset-0" />
                    )}
                    {!imageUrl ? null : hasImage ? (
                        <img
                            src={imageUrl}
                            alt=""
                            onLoad={() => setImage("loaded")}
                            onError={() => setImage("missing")}
                            className={cn(
                                "size-full object-contain transition-opacity",
                                image === "loaded" ? "opacity-100" : "opacity-0"
                            )}
                        />
                    ) : (
                        <p className="grid size-full place-items-center p-4 text-center text-label-sm text-content-muted">
                            {noImage}
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-3">
                    {hasImage && (
                        <Button
                            size="touch"
                            onClick={() => void download()}
                            disabled={busy || !imageUrl}
                            className="w-full"
                        >
                            <Download size={16} aria-hidden />
                            Download image
                        </Button>
                    )}
                    {instead || (
                        <>
                            <CopyLink url={url} />
                            <section className="mt-3 flex flex-col gap-2 sm:mt-auto sm:pt-3">
                                <h3 className={PART}>Share it to</h3>
                                <ShareTargets
                                    url={url}
                                    text={text}
                                    onNative={() => void shareNative()}
                                    nativeLabel={
                                        files ? "Share the picture" : "Share"
                                    }
                                    busy={busy}
                                    tiles
                                />
                            </section>
                        </>
                    )}
                </div>
            </div>
        </Popup>
    );
};

export default ShareSheet;
