// the rules renderMarkdown applies, kept apart so they can be tested without a DOM
export const LINK_PATTERN = /^(?:https?:|mailto:|\/(?![/\\])|#)/i;
const SAME_SITE = /^(?:\/(?![/\\])|#)/;
export const allowedLink = (href: string) => LINK_PATTERN.test(href);
// images may only come from the public apply bucket
export const allowedImage = (src: string, prefix: string) => {
    try {
        const url = new URL(src);
        const bucket = new URL(prefix);
        return (
            url.origin === bucket.origin &&
            url.pathname.startsWith(bucket.pathname) &&
            !url.username &&
            !url.password &&
            !/%(?:2f|5c|25)/i.test(url.pathname) &&
            !src.includes("..")
        );
    } catch {
        return false;
    }
};
export const opensNewTab = (href: string) => !SAME_SITE.test(href);
// page and card headings sit above, so markdown starts at h3
export const shiftedHeading = (level: number) =>
    `h${Math.min(6, Math.max(1, level) + 2)}`;

export {
    unwrapAligned,
    safeStyle,
    videoEmbed,
} from "../../../components/markup/richMarkdown";
