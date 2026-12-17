// Extra formatting for editors that opt in with `rich`: text and highlight
// colors, alignment, list indent, clear formatting and video links. Colors are
// saved as <span style>, alignment as <div style="text-align">.
import {
    ButtonWithTooltip,
    activeEditor$,
    insertImage$,
    addExportVisitor$,
    addImportVisitor$,
    insertMarkdown$,
    realmPlugin,
    useCellValue,
    usePublisher,
    type LexicalVisitor,
    type MdastImportVisitor,
} from "@mdxeditor/editor";
import { $isHeadingNode } from "@lexical/rich-text";
import { $isListItemNode } from "@lexical/list";
import { $patchStyleText } from "@lexical/selection";
import { $getNearestBlockElementAncestorOrThrow } from "@lexical/utils";
import {
    $getSelection,
    $isElementNode,
    $isParagraphNode,
    $isRangeSelection,
    $isTextNode,
    FORMAT_ELEMENT_COMMAND,
    INDENT_CONTENT_COMMAND,
    OUTDENT_CONTENT_COMMAND,
    type ElementFormatType,
    type LexicalNode,
} from "lexical";
import type * as Mdast from "mdast";
import { useEffect, useRef, useState } from "react";
import CustomColorPicker from "../ui/input/CustomColorPicker";
import {
    POPOVER,
    popoverPrimary,
    popoverSecondary,
    usePopover,
} from "../ui/overlays/popover";

type Align = "center" | "right" | "justify";
const ALIGNS: Align[] = ["center", "right", "justify"];
const ALIGN_STYLE = /^\s*text-align:\s*(center|right|justify)\s*;?\s*$/;

type JsxFlow = Mdast.Parent & {
    type: "mdxJsxFlowElement";
    name: string | null;
    attributes: { type: string; name?: string; value?: unknown }[];
};
const alignOf = (node: Mdast.Nodes): Align | null => {
    const element = node as unknown as JsxFlow;
    if (element.type !== "mdxJsxFlowElement" || element.name !== "div")
        return null;
    const [style] = element.attributes;
    if (element.attributes.length !== 1 || style.name !== "style") return null;
    return (String(style.value).match(ALIGN_STYLE)?.[1] as Align) ?? null;
};

const importAligned: MdastImportVisitor<Mdast.Nodes> = {
    testNode: (node) => alignOf(node) !== null,
    visitNode({ mdastNode, lexicalParent, actions }) {
        const align = alignOf(mdastNode) as Align;
        const parent = lexicalParent as LexicalNode & {
            getChildren: () => LexicalNode[];
        };
        const before = parent.getChildren().length;
        actions.visitChildren(mdastNode as Mdast.Parent, lexicalParent);
        parent
            .getChildren()
            .slice(before)
            .forEach((child) => {
                if ($isElementNode(child)) child.setFormat(align);
            });
    },
};

const exportAligned: LexicalVisitor = {
    priority: 10,
    testLexicalNode: (node): node is LexicalNode =>
        ($isParagraphNode(node) || $isHeadingNode(node)) &&
        ALIGNS.includes(node.getFormatType() as Align),
    visitLexicalNode({ lexicalNode, mdastParent, actions }) {
        const node = lexicalNode as LexicalNode & {
            getFormatType: () => ElementFormatType;
        };
        const wrapper = actions.appendToParent(mdastParent, {
            type: "mdxJsxFlowElement",
            name: "div",
            attributes: [
                {
                    type: "mdxJsxAttribute",
                    name: "style",
                    value: `text-align: ${node.getFormatType()}`,
                },
            ],
            children: [],
        } as unknown as Mdast.RootContent) as Mdast.Parent;
        const block = actions.appendToParent(
            wrapper,
            ($isHeadingNode(lexicalNode)
                ? {
                      type: "heading",
                      depth: Number(lexicalNode.getTag().slice(1)),
                      children: [],
                  }
                : { type: "paragraph", children: [] }) as Mdast.RootContent,
        ) as Mdast.Parent;
        actions.visitChildren(lexicalNode, block);
    },
};

export const alignmentPlugin = realmPlugin({
    init(realm) {
        realm.pubIn({
            [addImportVisitor$]: importAligned,
            [addExportVisitor$]: exportAligned,
        });
    },
});

// readable on both the dark and light themes
export const TEXT_COLORS = [
    ["Red", "#e5484d"],
    ["Orange", "#f76b15"],
    ["Yellow", "#d6a000"],
    ["Green", "#30a46c"],
    ["Blue", "#3e8ef7"],
    ["Purple", "#8e4ec6"],
    ["Gray", "#8b8d98"],
] as const;
export const HIGHLIGHT_COLORS = [
    ["Yellow", "#f5d90a55"],
    ["Green", "#30a46c55"],
    ["Blue", "#3e8ef755"],
    ["Pink", "#e93d8255"],
    ["Purple", "#8e4ec655"],
] as const;

const Icon = ({ name }: { name: string }) => (
    <i className={`bx ${name} text-xl leading-none`} aria-hidden="true" />
);

// closes on Escape or a click outside the box

function ColorMenu() {
    const editor = useCellValue(activeEditor$);
    const { open, setOpen, box, panel, style } = usePopover();
    const [custom, setCustom] = useState<null | "color" | "background-color">(
        null,
    );
    const [customHex, setCustomHex] = useState("#b6b684");
    const apply = (style: Record<string, string | null>) => {
        editor?.update(() => {
            const selection = $getSelection();
            if ($isRangeSelection(selection)) $patchStyleText(selection, style);
        });
        setOpen(false);
        setCustom(null);
        editor?.focus();
    };
    const more = (property: "color" | "background-color") => (
        <button
            type="button"
            title="Custom"
            aria-label={`${property === "color" ? "Text" : "Highlight"}: custom color`}
            aria-expanded={custom === property}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
                setCustom((current) => (current === property ? null : property))
            }
            className="grid h-7 w-7 place-items-center rounded-md border border-divider hover:scale-110"
            style={{
                background:
                    "conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
            }}
        >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-bg text-xs font-bold leading-none text-typography-1">
                +
            </span>
        </button>
    );
    const swatch = (
        label: string,
        color: string | null,
        property: "color" | "background-color",
    ) => (
        <button
            key={`${property}-${label}`}
            type="button"
            title={label}
            aria-label={`${property === "color" ? "Text" : "Highlight"}: ${label}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => apply({ [property]: color })}
            className="grid h-7 w-7 place-items-center rounded-md border border-divider hover:scale-110"
            style={
                property === "color"
                    ? { color: color ?? undefined }
                    : { background: color ?? undefined }
            }
        >
            {property === "color" ? (
                <span className="text-sm font-bold">A</span>
            ) : color ? null : (
                <i className="bx bx-block text-sm" aria-hidden="true" />
            )}
        </button>
    );
    return (
        <div ref={box} className="relative">
            <ButtonWithTooltip
                title="Text color"
                aria-expanded={open}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                    setCustom(null);
                    setOpen((value) => !value);
                }}
            >
                <Icon name="bx-font-color" />
            </ButtonWithTooltip>
            {open && (
                <div
                    role="dialog"
                    aria-label="Text color"
                    ref={panel}
                    style={style}
                    className={`${POPOVER} space-y-2`}
                >
                    <p className="text-xs text-typography-2">Text</p>
                    <div className="flex gap-1.5">
                        {swatch("Default", null, "color")}
                        {TEXT_COLORS.map(([label, color]) =>
                            swatch(label, color, "color"),
                        )}
                        {more("color")}
                    </div>
                    <p className="text-xs text-typography-2">Highlight</p>
                    <div className="flex gap-1.5">
                        {swatch("None", null, "background-color")}
                        {HIGHLIGHT_COLORS.map(([label, color]) =>
                            swatch(label, color, "background-color"),
                        )}
                        {more("background-color")}
                    </div>
                    {custom && (
                        <div className="space-y-2 border-t border-divider pt-3">
                            <CustomColorPicker
                                value={customHex}
                                onChange={setCustomHex}
                            />
                            <button
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() =>
                                    apply({
                                        // highlights stay see-through so text reads
                                        [custom]:
                                            custom === "color"
                                                ? customHex
                                                : `${customHex}55`,
                                    })
                                }
                                className={`${popoverPrimary} w-full`}
                            >
                                Use this{" "}
                                {custom === "color" ? "text" : "highlight"}{" "}
                                color
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function AlignButtons() {
    const editor = useCellValue(activeEditor$);
    const [inList, setInList] = useState(false);
    useEffect(() => {
        if (!editor) return;
        const update = () =>
            editor.getEditorState().read(() => {
                const range = $getSelection();
                setInList(
                    $isRangeSelection(range) &&
                        range
                            .getNodes()
                            .some((node) =>
                                [node, ...node.getParents()].some(
                                    $isListItemNode,
                                ),
                            ),
                );
            });
        update();
        return editor.registerUpdateListener(update);
    }, [editor]);
    const items: [ElementFormatType, string, string][] = [
        ["left", "Align left", "bx-align-left"],
        ["center", "Center", "bx-align-middle"],
        ["right", "Align right", "bx-align-right"],
        ["justify", "Justify", "bx-align-justify"],
    ];
    return (
        <>
            {items.map(([format, title, icon]) => (
                <ButtonWithTooltip
                    key={format}
                    disabled={inList}
                    title={
                        inList ? "Alignment isn’t available for lists" : title
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() =>
                        editor?.dispatchCommand(FORMAT_ELEMENT_COMMAND, format)
                    }
                >
                    <Icon name={icon} />
                </ButtonWithTooltip>
            ))}
        </>
    );
}

// markdown keeps indents only on list items
function IndentButtons() {
    const editor = useCellValue(activeEditor$);
    const run = (command: typeof INDENT_CONTENT_COMMAND) =>
        editor?.update(() => {
            const selection = $getSelection();
            if (!$isRangeSelection(selection)) return;
            const inList = selection
                .getNodes()
                .every((node) =>
                    [node, ...node.getParents()].some($isListItemNode),
                );
            if (inList) editor.dispatchCommand(command, undefined);
        });
    return (
        <>
            <ButtonWithTooltip
                title="Outdent list item"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(OUTDENT_CONTENT_COMMAND)}
            >
                <Icon name="bx-left-indent" />
            </ButtonWithTooltip>
            <ButtonWithTooltip
                title="Indent list item"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(INDENT_CONTENT_COMMAND)}
            >
                <Icon name="bx-right-indent" />
            </ButtonWithTooltip>
        </>
    );
}

function ClearFormatting() {
    const editor = useCellValue(activeEditor$);
    return (
        <ButtonWithTooltip
            title="Clear formatting"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
                editor?.update(() => {
                    const selection = $getSelection();
                    if (!$isRangeSelection(selection)) return;
                    selection.extract().forEach((node) => {
                        if (!$isTextNode(node)) return;
                        node.setFormat(0);
                        node.setStyle("");
                        $getNearestBlockElementAncestorOrThrow(node).setFormat(
                            "",
                        );
                    });
                })
            }
        >
            <Icon name="bx-eraser" />
        </ButtonWithTooltip>
    );
}

const VIDEO =
    /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/|vimeo\.com\/)[\w-]+/i;
function InsertVideo() {
    const insert = usePublisher(insertMarkdown$);
    const { open, setOpen, box, panel, style } = usePopover();
    const [url, setUrl] = useState("");
    const valid = VIDEO.test(url.trim());
    const submit = () => {
        if (!valid) return;
        const link = url.trim();
        insert(`\n\n[${link}](${link})\n\n`);
        setUrl("");
        setOpen(false);
    };
    return (
        <div ref={box} className="relative">
            <ButtonWithTooltip
                title="Add a video"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
            >
                <Icon name="bx-video" />
            </ButtonWithTooltip>
            {open && (
                <div
                    role="dialog"
                    aria-label="Add a video"
                    ref={panel}
                    style={style}
                    className={`${POPOVER} w-[min(22rem,80vw)] space-y-2`}
                >
                    <label className="block space-y-1.5">
                        <span className="text-xs text-typography-2">
                            YouTube or Vimeo link
                        </span>
                        <input
                            autoFocus
                            type="url"
                            value={url}
                            onChange={(event) => setUrl(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    submit();
                                }
                            }}
                            placeholder="https://youtu.be/…"
                            className="w-full rounded-md border border-divider bg-layer-1 px-3 py-2 text-sm text-typography-1 outline-none focus:border-beige"
                        />
                    </label>
                    {url.trim() && !valid && (
                        <p className="text-xs text-yellow">
                            Paste a YouTube or Vimeo video link.
                        </p>
                    )}
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className={popoverSecondary}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={!valid}
                            onClick={submit}
                            className={popoverPrimary}
                        >
                            Add video
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

// picks a file and uploads it straight away; no dialog
function InsertImageButton() {
    const insert = usePublisher(insertImage$);
    const input = useRef<HTMLInputElement>(null);
    return (
        <>
            <ButtonWithTooltip
                title="Add an image"
                onClick={() => input.current?.click()}
            >
                <Icon name="bx-image-add" />
            </ButtonWithTooltip>
            <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) insert({ file, altText: "" });
                    event.target.value = "";
                }}
            />
        </>
    );
}

// grouped so the toolbar can place each set next to its neighbors
export const RichTools = {
    Inline: ColorMenu,
    Blocks: AlignButtons,
    Indent: IndentButtons,
    Clear: ClearFormatting,
    Video: InsertVideo,
    Image: InsertImageButton,
};
