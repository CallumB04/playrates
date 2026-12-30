import { useLayoutEffect, useRef, type RefObject } from "react";
import BrandPattern from "../../../components/ui/BrandPattern";

/**
 * The first moment, once: the logo draws itself on purple, then gives way to
 * the question. With room for it, the logo flies to where it stays, which is
 * measured rather than guessed, as it depends on the window.
 */
const Arrival = ({ home }: { home: RefObject<HTMLElement | null> }) => {
    const splash = useRef<HTMLDivElement>(null);
    const logo = useRef<SVGSVGElement>(null);

    useLayoutEffect(() => {
        const from = logo.current?.getBoundingClientRect();
        const mark = home.current?.querySelector("use");
        const to = mark?.getBoundingClientRect();
        if (!from?.width || !to?.width || !splash.current) return;
        const { style } = splash.current;
        style.setProperty("--home-scale", String(to.height / from.height));
        style.setProperty(
            "--home-x",
            `${to.left + to.width / 2 - from.left - from.width / 2}px`
        );
        style.setProperty(
            "--home-y",
            `${to.top + to.height / 2 - from.top - from.height / 2}px`
        );
    }, [home]);

    return (
        <div
            ref={splash}
            aria-hidden
            className="wlc-splash absolute inset-0 z-20 grid place-items-center motion-reduce:hidden"
        >
            <div className="wlc-splash-ground absolute inset-0">
                <BrandPattern lit="none" cell={150} className="brand-ground" />
            </div>
            <svg
                ref={logo}
                viewBox="0 0 244 286"
                className="wlc-splash-logo relative h-44 logo-draw-once [--logo-dot:var(--gold-500)] [--logo-ring:#fff] lg:h-56"
            >
                <use href="#logo-draw" />
            </svg>
        </div>
    );
};

export default Arrival;
