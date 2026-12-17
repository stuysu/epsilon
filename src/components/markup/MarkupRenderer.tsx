import Markdown, { MarkdownToJSX, RuleType } from "markdown-to-jsx";
import {
    Children,
    ComponentPropsWithoutRef,
    Fragment,
    ReactNode,
    createElement,
    isValidElement,
    useState,
} from "react";
import { SUPABASE_URL } from "../../config/constants";
import {
    ALIGNMENTS,
    safeColor,
    unwrapAligned,
    videoEmbed,
} from "./richMarkdown";

// The editor writes underline as raw HTML, colors as styled spans and
// alignment as a div; every other tag is unwrapped to its text.
const ALLOWED_TAGS = new Set(["u", "mark"]);

const normalizeHref = (href: string) => {
    if (href.startsWith("//")) return `https:${href}`;
    return /^([a-z][a-z0-9+.-]*:|[/#?.])/i.test(href)
        ? href
        : `https://${href}`;
};

const hostOf = (value: string) => {
    try {
        return new URL(normalizeHref(value.trim())).hostname.replace(
            /^www\./,
            "",
        );
    } catch {
        return null;
    }
};

const textOf = (children: ReactNode) => {
    if (typeof children === "string") return children;
    if (
        Array.isArray(children) &&
        children.every((child) => typeof child === "string")
    ) {
        return children.join("");
    }
    return null;
};

const looksLikeUrl = (text: string) =>
    /^(https?:\/\/|www\.)\S+$|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text.trim());

const Link = ({ href, children, ...props }: ComponentPropsWithoutRef<"a">) => {
    if (!href) return <span>{children}</span>;
    const url = normalizeHref(href);
    const external = /^https?:/i.test(url);
    // Link text that reads as an address must match where the link goes.
    const text = textOf(children);
    const spoofed =
        text !== null && looksLikeUrl(text) && hostOf(text) !== hostOf(url);
    return (
        <a
            {...props}
            href={url}
            {...(external && {
                target: "_blank",
                rel: "noopener noreferrer",
            })}
        >
            {spoofed ? url : children}
        </a>
    );
};

// Remote images would let an author log every viewer's IP, so only images
// uploaded to our own storage show; anything else becomes a link.
const STORAGE = `${SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/`;
const Image = ({ src, alt }: ComponentPropsWithoutRef<"img">) => {
    if (!src) return null;
    if (src.startsWith(STORAGE) && !src.includes(".."))
        return (
            <img
                src={src}
                alt={alt ?? ""}
                loading="lazy"
                className="markup-image"
            />
        );
    return <Link href={src}>{alt || "Image"}</Link>;
};

// YouTube and Vimeo load only when pressed, so they can't track every reader
const Video = ({ embed }: { embed: string }) => {
    const [playing, setPlaying] = useState(false);
    return playing ? (
        <iframe
            src={`${embed}${embed.includes("?") ? "&" : "?"}autoplay=1`}
            title="Video"
            className="markup-video"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
        />
    ) : (
        <button
            type="button"
            className="markup-video markup-video-button"
            onClick={() => setPlaying(true)}
        >
            <i className="bx bx-play-circle" aria-hidden="true" />
            <span>Play video</span>
        </button>
    );
};

// a paragraph that is only a video link becomes the player
const Paragraph = ({ children, ...props }: ComponentPropsWithoutRef<"p">) => {
    const items = Children.toArray(children);
    const only = items.length === 1 ? items[0] : null;
    if (isValidElement<{ href?: string; children?: ReactNode }>(only)) {
        const href = only.props.href ?? "";
        const embed = videoEmbed(normalizeHref(href));
        if (embed && textOf(only.props.children) === href)
            return <Video embed={embed} />;
    }
    return <p {...props}>{children}</p>;
};

const Table = (props: ComponentPropsWithoutRef<"table">) => (
    <div className="markup-table" tabIndex={0}>
        <table {...props} />
    </div>
);

const Checkbox = (props: ComponentPropsWithoutRef<"input">) => (
    <input {...props} disabled tabIndex={-1} />
);

// Posts sit under their own title, so markdown headings start at h4. The
// generated ids are dropped; they would repeat across posts on one page.
const heading =
    (tag: "h4" | "h5" | "h6", level: number) =>
    ({ id: _id, ...props }: ComponentPropsWithoutRef<"h4">) =>
        createElement(tag, { ...props, className: `markup-h${level}` });

const renderRule: MarkdownToJSX.Options["renderRule"] = (
    next,
    node,
    renderChildren,
    state,
) => {
    if (node.type === RuleType.htmlBlock) {
        const children = renderChildren(node.children || [], state);
        const attrs = (node.attrs ?? {}) as Record<string, unknown>;
        // text and highlight colors the editor writes
        if (node.tag === "span" && typeof attrs.style === "object") {
            const style = attrs.style as Record<string, unknown>;
            return createElement(
                "span",
                {
                    key: state.key,
                    style: {
                        color: safeColor(style.color),
                        backgroundColor: safeColor(style.backgroundColor),
                    },
                },
                children,
            );
        }
        const align = attrs["data-align"];
        if (
            node.tag === "div" &&
            ALIGNMENTS.includes(align as (typeof ALIGNMENTS)[number])
        )
            return createElement(
                "div",
                {
                    key: state.key,
                    style: { textAlign: align as "center" },
                },
                children,
            );
        return ALLOWED_TAGS.has(node.tag)
            ? createElement(node.tag, { key: state.key }, children)
            : createElement("span", { key: state.key }, children);
    }
    if (
        node.type === RuleType.htmlSelfClosing ||
        node.type === RuleType.htmlComment
    ) {
        return null;
    }
    return next();
};

const options: MarkdownToJSX.Options = {
    renderRule,
    forceBlock: true,
    wrapper: Fragment,
    enforceAtxHeadings: true,
    overrides: {
        a: Link,
        img: Image,
        table: Table,
        input: Checkbox,
        p: Paragraph,
        h1: heading("h4", 1),
        h2: heading("h5", 2),
        h3: heading("h6", 3),
        h4: heading("h6", 3),
        h5: heading("h6", 3),
        h6: heading("h6", 3),
    },
};

const MarkupRenderer = ({ text }: { text: string }) => (
    <Markdown options={options}>{unwrapAligned(text)}</Markdown>
);

export default MarkupRenderer;
