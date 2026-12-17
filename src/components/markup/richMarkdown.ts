// the formatting the editor adds on top of plain markdown (color, alignment,
// videos), shared by every place that shows markdown
// the editor writes alignment as an HTML block; blank lines inside it let the
// markdown within be read as markdown
// Skip fenced and inline code before looking for alignment blocks.
const ALIGNED =
    /^ {0,3}(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[\x60~]*[ \t]*$|(?![\s\S]))|(\x60+)[\s\S]*?\2|<div style="text-align: ?(center|right|justify);?">([\s\S]*?)<\/div>/gm;
export const unwrapAligned = (source: string) =>
    source.replace(
        ALIGNED,
        (match, fence, inline, align: string, inner: string) => {
            if (fence || inline) return match;
            const lines = inner.replace(/^\n+|\s+$/g, "").split("\n");
            const indent = Math.min(
                ...lines
                    .filter((line) => line.trim())
                    .map((line) => line.match(/^ */)![0].length),
            );
            const body = lines.map((line) => line.slice(indent)).join("\n");
            return `\n\n<div data-align="${align}">\n\n${body}\n\n</div>\n\n`;
        },
    );
const COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
export const safeColor = (value: unknown) =>
    typeof value === "string" && COLOR.test(value.trim())
        ? value.trim().toLowerCase()
        : undefined;
export const ALIGNMENTS = ["center", "right", "justify"] as const;
// only the colors the editor writes survive
export const safeStyle = (style: string) =>
    style
        .split(";")
        .map((rule) => rule.split(":").map((part) => part.trim().toLowerCase()))
        .filter(
            ([property, value]) =>
                (property === "color" || property === "background-color") &&
                COLOR.test(value ?? ""),
        )
        .map(([property, value]) => `${property}: ${value}`)
        .join("; ");
const VIDEO_ID =
    /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)([\w-]{6,})|youtu\.be\/([\w-]{6,})|vimeo\.com\/(\d+))/i;
export const videoEmbed = (href: string) => {
    const match = href.match(VIDEO_ID);
    if (!match) return null;
    return match[3]
        ? `https://player.vimeo.com/video/${match[3]}?dnt=1`
        : `https://www.youtube-nocookie.com/embed/${match[1] ?? match[2]}`;
};
