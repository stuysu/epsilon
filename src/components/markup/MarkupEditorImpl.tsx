import { useSnackbar } from "notistack";
import {
    BlockTypeSelect,
    BoldItalicUnderlineToggles,
    CreateLink,
    HighlightToggle,
    InsertTable,
    InsertThematicBreak,
    ListsToggle,
    MDXEditor,
    Separator,
    StrikeThroughSupSubToggles,
    UndoRedo,
    headingsPlugin,
    imagePlugin,
    linkDialogPlugin,
    linkPlugin,
    listsPlugin,
    markdownShortcutPlugin,
    quotePlugin,
    tablePlugin,
    thematicBreakPlugin,
    toolbarPlugin,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import { useContext, useMemo, useState } from "react";
import { ThemeContext } from "../../contexts/ThemeProvider";
import type { MarkupEditorProps } from "./MarkupEditor";
import { listCommandsPlugin } from "./listCommands";
import { RichTools, alignmentPlugin } from "./richTools";

// The editor's parser reads "<" as MDX, so older plain-text posts like
// "a < b", "<3" or "<https://...>" fail to load. Bare "<" is escaped and
// autolinks become regular links; escapes, code spans, <u>/<mark> and the
// <...> link targets the editor writes are left alone, as are the color spans
// and alignment blocks rich editors write.
const escapeForEditor = (text: string) =>
    text.replace(
        /\\[\s\S]|(`+)[\s\S]*?\1|\]\(<[^>\n]*>|<([a-z][a-z0-9+.-]*:[^\s<>]*)>|<([^\s<>@]+@[^\s<>]+)>|<\/?(?:u|mark)>|<span style="[^"<>]*">|<\/span>|<div style="text-align: ?[a-z]+;?">|<\/div>|</gi,
        (match, _ticks, url?: string, email?: string) => {
            if (url) return `[${url}](${url})`;
            if (email) return `[${email}](mailto:${email})`;
            return match === "<" ? "\\<" : match;
        },
    );

// Names that match what the buttons show; undo and redo drop the shortcut,
// which differs by platform.
const LABELS: Record<string, string> = {
    "toolbar.undo": "Undo",
    "toolbar.redo": "Redo",
    "createLink.saveTooltip": "Save",
    "createLink.cancelTooltip": "Cancel",
    "createLink.urlPlaceholder": "Paste a link",
};

const MarkupEditorImpl = ({
    markdown = "",
    onChange,
    placeholder,
    ariaLabel,
    tall = false,
    rich = false,
    uploadImage,
}: MarkupEditorProps) => {
    const { effectiveMode } = useContext(ThemeContext);
    const name = ariaLabel ?? placeholder ?? "Text editor";
    const [initial] = useState(() => escapeForEditor(markdown));
    const [fallback, setFallback] = useState<string>();
    const { enqueueSnackbar } = useSnackbar();

    const plugins = useMemo(
        () => [
            headingsPlugin({ allowedHeadingLevels: [1, 2, 3] }),
            listsPlugin(),
            listCommandsPlugin(),
            quotePlugin(),
            linkPlugin(),
            linkDialogPlugin(),
            tablePlugin(),
            thematicBreakPlugin(),
            markdownShortcutPlugin(),
            // every editor reads aligned text, even without the buttons
            alignmentPlugin(),
            ...(uploadImage
                ? [
                      imagePlugin({
                          imageUploadHandler: async (file) => {
                              try {
                                  return await uploadImage(file);
                              } catch (error) {
                                  enqueueSnackbar(
                                      error instanceof Error
                                          ? error.message
                                          : "We couldn’t upload this image.",
                                      { variant: "error" },
                                  );
                                  throw error;
                              }
                          },
                          disableImageResize: true,
                      }),
                  ]
                : []),
            toolbarPlugin({
                toolbarContents: () => (
                    <>
                        <UndoRedo />
                        <Separator />
                        <BlockTypeSelect />
                        <BoldItalicUnderlineToggles />
                        <StrikeThroughSupSubToggles
                            options={["Strikethrough"]}
                        />
                        <HighlightToggle />
                        {rich && <RichTools.Inline />}
                        <Separator />
                        {rich && <RichTools.Blocks />}
                        <ListsToggle />
                        {rich && <RichTools.Indent />}
                        <Separator />
                        <CreateLink />
                        {uploadImage && <RichTools.Image />}
                        {rich && <RichTools.Video />}
                        <InsertTable />
                        <InsertThematicBreak />
                        {rich && <RichTools.Clear />}
                    </>
                ),
            }),
        ],
        // the toolbar is fixed for the editor's life
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    // If the text still can't be parsed, edit it as plain text rather than
    // showing an empty editor that would overwrite it on save.
    if (fallback !== undefined) {
        return (
            <textarea
                aria-label={name}
                placeholder={placeholder}
                value={fallback}
                rows={tall ? 8 : 3}
                onChange={(e) => {
                    setFallback(e.target.value);
                    onChange(e.target.value);
                }}
                className="w-full rounded-xl bg-layer-2 p-3 text-typography-1 shadow-inner focus:outline-1"
            />
        );
    }

    return (
        <MDXEditor
            className={effectiveMode === "dark" ? "dark-theme" : ""}
            markdown={initial}
            onChange={(value, initialNormalize) => {
                if (!initialNormalize) onChange(value);
            }}
            onError={({ error }) => {
                console.warn("Markdown editor fell back to plain text:", error);
                setFallback(markdown);
            }}
            placeholder={placeholder}
            plugins={plugins}
            toMarkdownOptions={{ listItemIndent: "one", bullet: "-" }}
            translation={(key, defaultValue, interpolations = {}) =>
                key === "contentArea.editableMarkdown"
                    ? name
                    : (LABELS[key] ??
                      Object.entries(interpolations).reduce(
                          (text, [k, v]) =>
                              text.replaceAll(`{{${k}}}`, String(v)),
                          defaultValue,
                      ))
            }
        />
    );
};

export default MarkupEditorImpl;
