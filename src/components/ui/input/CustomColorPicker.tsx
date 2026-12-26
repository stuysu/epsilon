import { useEffect, useRef, useState } from "react";

// hex <-> hue/saturation/value, all 0–1 except hue (0–360)
type Hsv = { h: number; s: number; v: number };
export const hexToHsv = (hex: string): Hsv => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(
        (c) => c / 255,
    );
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const h = !d
        ? 0
        : max === r
          ? ((g - b) / d + 6) % 6
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4;
    return { h: h * 60, s: max ? d / max : 0, v: max };
};
export const hsvToHex = ({ h, s, v }: Hsv) => {
    const f = (n: number) => {
        const k = (n + h / 60) % 6;
        const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
        return Math.round(c * 255)
            .toString(16)
            .padStart(2, "0");
    };
    return `#${f(5)}${f(3)}${f(1)}`;
};
const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

// a drag area that reports where the pointer is, 0–1 on each axis
function useDrag(onMove: (x: number, y: number) => void) {
    const ref = useRef<HTMLDivElement>(null);
    const handle = (event: React.PointerEvent) => {
        const box = ref.current!.getBoundingClientRect();
        onMove(
            clamp((event.clientX - box.left) / box.width),
            clamp((event.clientY - box.top) / box.height),
        );
    };
    return {
        ref,
        onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            handle(event);
        },
        onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
                handle(event);
        },
    };
}

export default function CustomColorPicker({
    value,
    onChange,
}: {
    value: string;
    onChange: (hex: string) => void;
}) {
    const [hsv, setHsv] = useState(() =>
        hexToHsv(HEX.test(value) ? value : "#b6b684"),
    );
    const [text, setText] = useState(hsvToHex(hsv));
    useEffect(() => {
        if (HEX.test(value) && value.toLowerCase() !== hsvToHex(hsv)) {
            // follows a value set from outside, such as a preset
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setHsv(hexToHsv(value));
            setText(value.toLowerCase());
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);
    const update = (next: Hsv) => {
        setHsv(next);
        const hex = hsvToHex(next);
        setText(hex);
        onChange(hex);
    };
    const square = useDrag((x, y) => update({ ...hsv, s: x, v: 1 - y }));
    const hue = useDrag((x) => update({ ...hsv, h: x * 359.9 }));
    const nudge = (event: React.KeyboardEvent, axis: "s" | "v" | "h") => {
        const step = event.shiftKey ? 0.1 : 0.02;
        const delta =
            { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[
                event.key as "ArrowRight"
            ] ?? 0;
        if (!delta) return;
        event.preventDefault();
        if (axis === "h")
            update({ ...hsv, h: (hsv.h + delta * step * 360 + 360) % 360 });
        else if (
            axis === "s" &&
            (event.key === "ArrowLeft" || event.key === "ArrowRight")
        )
            update({ ...hsv, s: clamp(hsv.s + delta * step) });
        else update({ ...hsv, v: clamp(hsv.v + delta * step) });
    };
    return (
        <div className="w-56 space-y-3">
            <div
                {...square}
                role="slider"
                tabIndex={0}
                aria-label="Saturation and brightness"
                aria-valuetext={hsvToHex(hsv)}
                onKeyDown={(event) => nudge(event, "s")}
                className="relative h-36 cursor-crosshair touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-typography-1"
                style={{
                    background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))`,
                }}
            >
                <span
                    className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
                    style={{
                        left: `${hsv.s * 100}%`,
                        top: `${(1 - hsv.v) * 100}%`,
                        background: hsvToHex(hsv),
                    }}
                />
            </div>
            <div
                {...hue}
                role="slider"
                tabIndex={0}
                aria-label="Hue"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={Math.round(hsv.h)}
                onKeyDown={(event) => nudge(event, "h")}
                className="relative h-3 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-typography-1"
                style={{
                    background:
                        "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
                }}
            >
                <span
                    className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
                    style={{
                        left: `${(hsv.h / 360) * 100}%`,
                        background: `hsl(${hsv.h} 100% 50%)`,
                    }}
                />
            </div>
            <div className="flex items-center gap-2">
                <span
                    className="h-8 w-8 shrink-0 rounded-md border border-divider"
                    style={{ background: hsvToHex(hsv) }}
                    aria-hidden="true"
                />
                <input
                    aria-label="Hex color"
                    value={text}
                    spellCheck={false}
                    maxLength={7}
                    onChange={(event) => {
                        const next = event.target.value.startsWith("#")
                            ? event.target.value
                            : `#${event.target.value}`;
                        setText(next);
                        if (HEX.test(next)) {
                            setHsv(hexToHsv(next));
                            onChange(next.toLowerCase());
                        }
                    }}
                    className="w-full rounded-md border border-divider bg-bg px-2.5 py-1.5 font-mono text-sm uppercase text-typography-1 outline-none focus:border-beige"
                />
            </div>
        </div>
    );
}
