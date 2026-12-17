import { useRef } from "react";
import {
    POPOVER,
    popoverPrimary,
    popoverSecondary,
    usePopover,
} from "../../../components/ui/overlays/popover";
import CustomColorPicker from "../../../components/ui/input/CustomColorPicker";
// the old site's palette, so imported colors match
export const COLORS = [
    ["#ff6900", "Orange"],
    ["#fcb900", "Yellow"],
    ["#7bdcb5", "Mint"],
    ["#00d084", "Green"],
    ["#8ed1fc", "Sky"],
    ["#0693e3", "Blue"],
    ["#abb8c3", "Gray"],
    ["#eb144c", "Red"],
    ["#f78da7", "Pink"],
    ["#9900ef", "Purple"],
] as const;

export const edge = (color: string | null | undefined) =>
    color ? { borderLeftColor: color } : undefined;

// a ballot box in the application's color (gray without one), beside its title in lists
export function ApplicationIcon({ color }: { color: string | null }) {
    return (
        <svg
            viewBox="0 0 24 24"
            className={`size-7 shrink-0 ${color ? "" : "text-typography-2"}`}
            style={color ? { color } : undefined}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M12 3.5 16.5 8 12 12.5 7.5 8z" />
            <path d="M7.5 13.5H4.5v6h15v-6h-3" />
            <path d="M4.5 16.5h15" />
        </svg>
    );
}

export function ColorPicker({
    value,
    onChange,
}: {
    value: string | null;
    onChange: (value: string | null) => void;
}) {
    const known = COLORS.some(([hex]) => hex === value);
    const custom = Boolean(value && !known);
    const { open, setOpen, box, panel, style } = usePopover();
    const trigger = useRef<HTMLButtonElement>(null);
    const close = () => {
        setOpen(false);
        trigger.current?.focus();
    };
    const swatch = (selected: boolean) =>
        `h-7 w-7 rounded-full outline-offset-2 transition-transform hover:scale-110 motion-reduce:transition-none ${
            selected ? "outline outline-2 outline-typography-1" : ""
        }`;
    return (
        <fieldset>
            <legend className="mb-2 text-sm text-typography-1">Color</legend>
            <div className="flex flex-wrap items-center gap-2">
                {COLORS.map(([hex, name]) => (
                    <button
                        key={hex}
                        type="button"
                        aria-label={name}
                        aria-pressed={value === hex}
                        title={name}
                        onClick={() => onChange(value === hex ? null : hex)}
                        className={swatch(value === hex)}
                        style={{ backgroundColor: hex }}
                    />
                ))}
                <div ref={box} className="relative">
                    <button
                        type="button"
                        ref={trigger}
                        aria-label="Custom color"
                        aria-expanded={open}
                        aria-pressed={custom}
                        title="Custom color"
                        onClick={() => setOpen((current) => !current)}
                        className={`${swatch(custom)} grid place-items-center`}
                        style={{
                            background: custom
                                ? (value as string)
                                : "conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
                        }}
                    >
                        {!custom && (
                            <span className="grid h-4 w-4 place-items-center rounded-full bg-bg text-xs font-bold leading-none text-typography-1">
                                +
                            </span>
                        )}
                    </button>
                    {open && (
                        <div
                            role="dialog"
                            onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                    event.stopPropagation();
                                    close();
                                }
                            }}
                            aria-label="Custom color"
                            ref={panel}
                            style={style}
                            className={`${POPOVER} space-y-3`}
                        >
                            <CustomColorPicker
                                value={value ?? "#b6b684"}
                                onChange={onChange}
                            />
                            <div className="flex justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        onChange(null);
                                        close();
                                    }}
                                    className={popoverSecondary}
                                >
                                    No color
                                </button>
                                <button
                                    type="button"
                                    onClick={close}
                                    className={popoverPrimary}
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </fieldset>
    );
}
