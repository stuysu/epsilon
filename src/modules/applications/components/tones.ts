// one palette for every status pill and dot in Apply
export const TONE = {
    green: "bg-[#30a46c]/15 text-[#4cc38a] scheme-light:text-[#115535] ring-[#30a46c]/30",
    orange: "bg-[#f76b15]/12 text-[#ff9a5c] scheme-light:text-[#863807] ring-[#f76b15]/30",
    blue: "bg-[#3e8ef7]/15 text-[#7cb8ff] scheme-light:text-[#12458c] ring-[#3e8ef7]/30",
    red: "bg-[#e5484d]/15 text-[#ff8589] scheme-light:text-[#922222] ring-[#e5484d]/30",
    beige: "bg-beige/12 text-beige ring-beige/30",
    gray: "bg-white/5 text-typography-2 ring-white/10 scheme-light:bg-black/5 scheme-light:ring-black/10",
} as const;
export type Tone = keyof typeof TONE;
export const pill =
    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset";
// text color only, for a dot and label without the pill
export const TONE_TEXT: Record<Tone, string> = {
    green: "text-[#4cc38a] scheme-light:text-[#115535]",
    orange: "text-[#ff9a5c] scheme-light:text-[#863807]",
    blue: "text-[#7cb8ff] scheme-light:text-[#12458c]",
    red: "text-[#ff8589] scheme-light:text-[#922222]",
    beige: "text-beige",
    gray: "text-typography-2",
};
export const STATUS_TONE: Record<string, Tone> = {
    draft: "gray",
    open: "green",
    closed: "gray",
    results_released: "blue",
    archived: "gray",
};
