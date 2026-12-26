import { useEffect, useLayoutEffect, useRef, useState } from "react";

// small popovers next to a button: color pickers, the video link box.
// fixed to the screen so toolbars that scroll or clip can't cut them off
export const POPOVER =
    "solid-popover fixed z-50 max-h-[calc(100vh-1rem)] w-max max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-divider p-3";
export const popoverPrimary =
    "rounded-md bg-beige px-3 py-1.5 text-sm font-semibold text-black disabled:opacity-40";
export const popoverSecondary =
    "rounded-md px-3 py-1.5 text-sm text-typography-2 hover:text-typography-1";

const GAP = 8;
// hidden until placed, so it never flashes in the wrong spot
const HIDDEN: React.CSSProperties = { visibility: "hidden" };

// closes on Escape or a click outside the button's box
export function usePopover() {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent | KeyboardEvent) => {
            if (
                event instanceof KeyboardEvent
                    ? event.key === "Escape"
                    : !box.current?.contains(event.target as Node)
            )
                setOpen(false);
        };
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", close);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("keydown", close);
        };
    }, [open]);
    useLayoutEffect(() => {
        if (!open) return;
        const place = () => {
            const anchor = box.current?.getBoundingClientRect();
            const own = panel.current?.getBoundingClientRect();
            if (!anchor || !own) return;
            const left = Math.min(
                Math.max(GAP, anchor.left),
                window.innerWidth - own.width - GAP,
            );
            const below = anchor.bottom + GAP;
            const fitsBelow = below + own.height <= window.innerHeight - GAP;
            const above = anchor.top - GAP - own.height;
            // below, else above, else as low as it fits on screen
            const top = fitsBelow
                ? below
                : above >= GAP
                  ? above
                  : Math.max(GAP, window.innerHeight - own.height - GAP);
            // written straight to the element: it follows scrolling every frame
            Object.assign(panel.current!.style, {
                top: `${top}px`,
                left: `${Math.max(GAP, left)}px`,
                visibility: "visible",
            });
        };
        place();
        // the panel can change size (the custom picker opening)
        const resize = new ResizeObserver(place);
        if (panel.current) resize.observe(panel.current);
        window.addEventListener("scroll", place, true);
        window.addEventListener("resize", place);
        return () => {
            resize.disconnect();
            window.removeEventListener("scroll", place, true);
            window.removeEventListener("resize", place);
        };
    }, [open]);
    return { open, setOpen, box, panel, style: HIDDEN };
}
