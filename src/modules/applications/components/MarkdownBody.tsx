import { useMemo } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { SUPABASE_URL } from "../../../config/constants";
import {
    allowedImage,
    allowedLink,
    LINK_PATTERN,
    opensNewTab,
    safeStyle,
    shiftedHeading,
    unwrapAligned,
    videoEmbed,
} from "../lib/markdown";

const IMAGE_PREFIX = `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/apply/`;

export function renderMarkdown(source: string): {
    html: string;
    dropped: string[];
} {
    const dropped: string[] = [];
    // DOMParser documents never load images, so this pass fetches nothing
    const raw = new DOMParser().parseFromString(
        marked.parse(unwrapAligned(source), { async: false }),
        "text/html",
    );
    raw.querySelectorAll("img").forEach((image) => {
        const src = image.getAttribute("src") ?? "";
        if (!allowedImage(src, IMAGE_PREFIX)) {
            dropped.push(`Image: ${src || "(no address)"}`);
            image.remove();
        }
    });
    raw.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href") ?? "";
        if (!allowedLink(href)) {
            dropped.push(`Link: ${href || "(no address)"}`);
            // keep the words, lose the link
            link.replaceWith(...Array.from(link.childNodes));
        }
    });
    const clean = DOMPurify.sanitize(raw.body.innerHTML, {
        // only what markdown emits
        ALLOWED_TAGS: [
            "p",
            "br",
            "hr",
            "strong",
            "em",
            "del",
            "code",
            "pre",
            "blockquote",
            "a",
            "img",
            "ul",
            "ol",
            "li",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            "table",
            "thead",
            "tbody",
            "tr",
            "th",
            "td",
            "u",
            "mark",
            "span",
            "div",
        ],
        ALLOWED_ATTR: [
            "href",
            "title",
            "start",
            "src",
            "alt",
            "style",
            "data-align",
        ],
        ALLOWED_URI_REGEXP: LINK_PATTERN,
    });
    const document = new DOMParser().parseFromString(clean, "text/html");
    document.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href");
        if (!href || !opensNewTab(href)) return;
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
    });
    document.querySelectorAll("[style]").forEach((element) => {
        const style = safeStyle(element.getAttribute("style") ?? "");
        if (style) element.setAttribute("style", style);
        else element.removeAttribute("style");
    });
    document.querySelectorAll("[data-align]").forEach((element) => {
        const align = element.getAttribute("data-align");
        element.removeAttribute("data-align");
        if (align === "center" || align === "right" || align === "justify")
            element.setAttribute("style", `text-align: ${align}`);
    });
    // a video link on its own line becomes a player that loads only when
    // pressed, so the video site doesn't see every visitor
    document.querySelectorAll("p").forEach((paragraph) => {
        const link = paragraph.querySelector("a");
        if (
            !link ||
            paragraph.children.length !== 1 ||
            paragraph.textContent?.trim() !== link.textContent?.trim()
        )
            return;
        const embed = videoEmbed(link.getAttribute("href") ?? "");
        if (!embed) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "apply-video";
        button.dataset.video = embed;
        button.innerHTML =
            '<i class="bx bx-play-circle" aria-hidden="true"></i><span>Play video</span>';
        paragraph.replaceWith(button);
    });
    // short all-italic or all-bold lines in a row, like a sign-off, stay together
    document.querySelectorAll("p").forEach((paragraph) => {
        const only = paragraph.firstElementChild;
        if (
            paragraph.childElementCount === 1 &&
            only?.matches("em, strong") &&
            paragraph.textContent?.trim() === only.textContent?.trim() &&
            (paragraph.textContent?.length ?? 0) <= 60
        )
            paragraph.classList.add("apply-line");
    });
    document.querySelectorAll("img").forEach((image) => {
        image.setAttribute("loading", "lazy");
        if (!image.hasAttribute("alt")) image.setAttribute("alt", "");
    });
    document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((heading) => {
        const shifted = document.createElement(
            shiftedHeading(Number(heading.tagName.slice(1))),
        );
        shifted.append(...Array.from(heading.childNodes));
        heading.replaceWith(shifted);
    });
    return { html: document.body.innerHTML, dropped };
}

export default function MarkdownBody({
    children,
    showDropped = false,
    long = false,
}: {
    children: string;
    // descriptions read as an article; updates stay compact
    long?: boolean;
    // admin previews list what students won't see
    showDropped?: boolean;
}) {
    const { html, dropped } = useMemo(
        () => renderMarkdown(children),
        [children],
    );
    return (
        <>
            {showDropped && <DroppedList dropped={dropped} />}
            <div
                className={`apply-markdown break-words ${long ? "apply-markdown-long" : "text-[13px] font-medium leading-[1.3] text-typography-2"}`}
                onClick={(event) => {
                    const button = (event.target as HTMLElement).closest(
                        "button[data-video]",
                    ) as HTMLButtonElement | null;
                    if (!button) return;
                    const frame = document.createElement("iframe");
                    frame.src = `${button.dataset.video}${button.dataset.video?.includes("?") ? "&" : "?"}autoplay=1`;
                    frame.title = "Video";
                    frame.className = "apply-video-frame";
                    frame.allow =
                        "autoplay; encrypted-media; picture-in-picture; fullscreen";
                    frame.referrerPolicy = "strict-origin-when-cross-origin";
                    button.replaceWith(frame);
                    frame.focus();
                }}
                dangerouslySetInnerHTML={{ __html: html }}
            />
        </>
    );
}
// what students won't see, shown under an editor
export function DroppedNotice({ markdown }: { markdown: string }) {
    const { dropped } = useMemo(() => renderMarkdown(markdown), [markdown]);
    return <DroppedList dropped={dropped} />;
}
function DroppedList({ dropped }: { dropped: string[] }) {
    if (!dropped.length) return null;
    return (
        <div
            role="note"
            className="mb-4 rounded-lg border border-yellow p-3 text-[13px] text-yellow"
        >
            <p className="mb-1 font-bold text-yellow">
                Students won’t see {dropped.length === 1 ? "this" : "these"}:
            </p>
            <ul className="list-disc pl-5">
                {dropped.map((item, index) => (
                    <li key={index} className="break-all">
                        {item}
                    </li>
                ))}
            </ul>
            <p className="mt-1 text-yellow">
                Links must start with https://, mailto:, / or #. Images must be
                uploaded to the apply storage bucket.
            </p>
        </div>
    );
}
