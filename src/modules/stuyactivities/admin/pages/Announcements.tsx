import { useSnackbar } from "notistack";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dayjs } from "dayjs";
import { supabase } from "../../../../lib/supabaseClient";
import { invalidate } from "../../../../lib/useCachedQuery";
import AsyncButton from "../../../../components/ui/buttons/AsyncButton";
import MarkupDisplayer from "../../../../components/markup/MarkupDisplayer";
import MarkupEditor from "../../../../components/markup/MarkupEditor";
import isBlankMarkdown from "../../../../components/markup/isBlankMarkdown";
import { DateField } from "../../../../components/ui/input/DateTimeField";
import UserDialog from "../../../../components/ui/overlays/UserDialog";
import { toNewYork, wallClockToISO } from "../../../../utils/NewYorkTime";
import { PUBLIC_URL, SUPPORT_EMAIL } from "../../../../config/constants";

type AdminAnnouncement = Announcement & {
    ends_at: string | null;
    pinned: boolean;
};

const byPinnedThenNewest = (a: AdminAnnouncement, b: AdminAnnouncement) =>
    Number(b.pinned) - Number(a.pinned) ||
    b.created_at.localeCompare(a.created_at);

const isExpired = (a: AdminAnnouncement) =>
    !!a.ends_at && new Date(a.ends_at) <= new Date();

const ICON_BUTTON =
    "flex size-9 max-sm:size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-typography-2 transition-colors sm:hover:bg-layer-3 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-typography-1";

// long announcements are cut to a few lines until opened
const AnnouncementItem = ({
    announcement,
    onTogglePin,
    onDelete,
}: {
    announcement: AdminAnnouncement;
    onTogglePin: () => Promise<void>;
    onDelete: () => void;
}) => {
    const expired = isExpired(announcement);
    const bodyRef = useRef<HTMLDivElement>(null);
    const [long, setLong] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [pinning, setPinning] = useState(false);
    const hasMeta = announcement.pinned || expired || !!announcement.ends_at;

    useLayoutEffect(() => {
        const el = bodyRef.current;
        if (el && !expanded) setLong(el.scrollHeight > el.clientHeight + 1);
    }, [announcement.content, expanded]);

    return (
        <article className="flex items-start gap-2 rounded-lg bg-layer-2 p-3 shadow-control">
            <div className="min-w-0 flex-1 pt-2 max-sm:pt-3">
                {hasMeta && (
                    <p className="mb-1 flex flex-wrap gap-x-3 text-sm text-typography-2">
                        {announcement.pinned && (
                            <span>
                                <i
                                    aria-hidden="true"
                                    className="bx bxs-pin mr-1"
                                />
                                Pinned
                            </span>
                        )}
                        {expired && (
                            <span className="rounded-sm bg-layer-3 px-1.5 text-typography-1">
                                Expired
                            </span>
                        )}
                        {announcement.ends_at && (
                            <span>
                                {expired ? "Ended" : "Shows until"}{" "}
                                {toNewYork(announcement.ends_at).format(
                                    "MMM D, YYYY",
                                )}
                            </span>
                        )}
                    </p>
                )}
                <div
                    ref={bodyRef}
                    className={`text-sm ${expanded ? "" : "max-h-24 overflow-hidden"} ${long && !expanded ? "[mask-image:linear-gradient(to_bottom,#000_60%,transparent)]" : ""}`}
                >
                    <MarkupDisplayer
                        className="wrap-break-word"
                        text={announcement.content}
                    />
                </div>
                {long && (
                    <button
                        type="button"
                        aria-expanded={expanded}
                        className="mt-1 cursor-pointer rounded-sm text-sm text-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-typography-1"
                        onClick={() => setExpanded((v) => !v)}
                    >
                        {expanded ? "Show less" : "Show all"}
                    </button>
                )}
            </div>
            <button
                type="button"
                aria-label={announcement.pinned ? "Unpin" : "Pin to top"}
                title={announcement.pinned ? "Unpin" : "Pin to top"}
                aria-pressed={announcement.pinned}
                disabled={pinning}
                className={ICON_BUTTON}
                onClick={async () => {
                    setPinning(true);
                    await onTogglePin();
                    setPinning(false);
                }}
            >
                <i
                    aria-hidden="true"
                    className={`bx ${announcement.pinned ? "bxs-pin text-typography-1" : "bx-pin"} text-lg`}
                />
            </button>
            <button
                type="button"
                aria-label="Delete"
                title="Delete"
                className={`${ICON_BUTTON} text-red`}
                onClick={onDelete}
            >
                <i aria-hidden="true" className="bx bx-trash text-lg" />
            </button>
        </article>
    );
};

const Announcements = () => {
    const [content, setContent] = useState("");
    const [editorKey, setEditorKey] = useState(0);
    const [endsOn, setEndsOn] = useState<Dayjs | null>(null);
    const { enqueueSnackbar } = useSnackbar();
    const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
    const [visibleAnnouncements, setVisibleAnnouncements] = useState(3);
    const [deleting, setDeleting] = useState<AdminAnnouncement | null>(null);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            const { data, error } = await supabase
                .from("announcements")
                .select("*")
                .order("pinned", { ascending: false })
                .order("created_at", { ascending: false });

            if (error || !data) {
                enqueueSnackbar(
                    `Failed to load announcements. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            setAnnouncements(data as AdminAnnouncement[]);
        };

        fetchAnnouncements();
    }, [enqueueSnackbar]);

    const changed = (
        update: (current: AdminAnnouncement[]) => AdminAnnouncement[],
        resort = false,
    ) => {
        setAnnouncements((current) =>
            resort
                ? [...update(current)].sort(byPinnedThenNewest)
                : update(current),
        );
        invalidate(["home", "announcements"]);
    };

    const createAnnouncement = async () => {
        if (isBlankMarkdown(content)) {
            enqueueSnackbar("Announcement cannot be empty.", {
                variant: "error",
            });
            return;
        }

        // shown through the end of the chosen day, New York time
        const ends_at = endsOn ? wallClockToISO(endsOn.endOf("day")) : null;
        if (ends_at && new Date(ends_at) <= new Date()) {
            enqueueSnackbar("Pick an end date that hasn't passed.", {
                variant: "error",
            });
            return;
        }

        const { data, error } = await supabase
            .from("announcements")
            .insert({ content, ends_at })
            .select("*")
            .limit(1)
            .single();

        if (error || !data) {
            enqueueSnackbar(
                `Failed to create announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        setContent("");
        setEditorKey((k) => k + 1);
        setEndsOn(null);
        changed((current) => [data as AdminAnnouncement, ...current], true);
        enqueueSnackbar("Announcement posted.", { variant: "success" });
    };

    const togglePin = async (announcement: AdminAnnouncement) => {
        const { error } = await supabase
            .from("announcements")
            .update({ pinned: !announcement.pinned })
            .eq("id", announcement.id);

        if (error) {
            enqueueSnackbar(
                `Failed to update announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        changed(
            (current) =>
                current.map((a) =>
                    a.id === announcement.id
                        ? { ...a, pinned: !announcement.pinned }
                        : a,
                ),
            true,
        );
    };

    const deleteAnnouncement = async (id: number) => {
        const { error } = await supabase
            .from("announcements")
            .delete()
            .eq("id", id);

        if (error) {
            enqueueSnackbar(
                `Failed to delete announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        changed((current) => current.filter((a) => a.id !== id));
        enqueueSnackbar("Announcement deleted.", { variant: "success" });
    };

    return (
        <div className={"w-full p-4 sm:p-12"}>
            <h1>StuyActivities Announcements</h1>
            <p className={"mb-10"}>
                Create an announcement to be broadcasted to everyone.
            </p>
            <div className={"flex w-full flex-col gap-8 lg:flex-row"}>
                <div className={"min-w-0 flex-1"}>
                    <MarkupEditor
                        key={editorKey}
                        onChange={setContent}
                        onSubmit={createAnnouncement}
                        label="Content"
                        placeholder="Write an announcement"
                        submitVerb="post"
                        tall
                    />
                    <DateField
                        label="End date (optional)"
                        value={endsOn}
                        onChange={setEndsOn}
                        sx={{
                            width: "100%",
                            maxWidth: "240px",
                            marginTop: "16px",
                        }}
                    />
                    <AsyncButton
                        sx={{ width: "100%", marginTop: "16px" }}
                        onClick={createAnnouncement}
                    >
                        Post Announcement
                    </AsyncButton>
                </div>
                <section
                    aria-labelledby="current-announcements"
                    className={
                        "flex w-full flex-col gap-2 lg:w-80 lg:shrink-0 xl:w-96"
                    }
                >
                    <h2 id="current-announcements" className="as-h3 mb-1">
                        Current Announcements
                    </h2>
                    {announcements.length === 0 && (
                        <p className="text-typography-2">
                            No announcements yet.
                        </p>
                    )}
                    {announcements
                        .slice(0, visibleAnnouncements)
                        .map((announcement) => (
                            <AnnouncementItem
                                key={announcement.id}
                                announcement={announcement}
                                onTogglePin={() => togglePin(announcement)}
                                onDelete={() => setDeleting(announcement)}
                            />
                        ))}
                    {visibleAnnouncements < announcements.length && (
                        <div className="mt-1 flex justify-center">
                            <AsyncButton
                                onClick={() =>
                                    setVisibleAnnouncements((prev) => prev + 3)
                                }
                            >
                                Show More
                            </AsyncButton>
                        </div>
                    )}
                </section>
            </div>
            <UserDialog
                title="Delete Announcement?"
                description={
                    deleting?.ends_at && isExpired(deleting)
                        ? "This announcement has already ended. Deleting it removes it for good."
                        : "Everyone will stop seeing this announcement, and it can't be brought back."
                }
                imageSrc={`${PUBLIC_URL}/symbols/warning.png`}
                open={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={() => {
                    if (deleting) return deleteAnnouncement(deleting.id);
                }}
                confirmText="Delete Announcement"
            >
                {deleting && (
                    <div className="max-h-40 overflow-y-auto rounded-sm bg-layer-2 p-3">
                        <MarkupDisplayer text={deleting.content} />
                    </div>
                )}
            </UserDialog>
        </div>
    );
};

export default Announcements;
