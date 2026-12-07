import { useLayoutEffect, useRef, useState } from "react";
import { supabase } from "../../../../lib/supabaseClient";
import useCachedQuery from "../../../../lib/useCachedQuery";
import AsyncButton from "../../../../components/ui/buttons/AsyncButton";
import SelectField from "../../../../components/ui/input/SelectField";
import ContentUnavailable from "../../../../components/ui/content/ContentUnavailable";
import MarkupDisplayer from "../../../../components/markup/MarkupDisplayer";
import { SUPPORT_EMAIL } from "../../../../config/constants";
import { toNewYork } from "../../../../utils/NewYorkTime";
import {
    actorName,
    type AdminActionRow,
    CATEGORIES,
    categoryOf,
    summarize,
} from "../activityLog";

const PAGE_SIZE = 50;
const ALL = "all";

type Filters = { actors: { id: number; name: string }[] };

const dayLabel = (iso: string) => {
    const day = toNewYork(iso).startOf("day");
    const today = toNewYork().startOf("day");
    if (day.isSame(today)) return "Today";
    if (day.isSame(today.subtract(1, "day"))) return "Yesterday";
    return day.format(
        day.year() === today.year() ? "dddd, MMM D" : "dddd, MMM D, YYYY",
    );
};

// only edits that changed the text have something to compare
const hasChanges = (row: AdminActionRow) =>
    row.action === "edit_announcement" && row.old_content !== null;

const Changes = ({ row }: { row: AdminActionRow }) => (
    <div className="flex flex-col gap-4 text-sm">
        <p className="text-typography-2">
            Edited{" "}
            {toNewYork(row.created_at).format("dddd, MMM D, YYYY [at] h:mm A")}
        </p>
        <div>
            <h3 className="mb-1 flex items-center gap-1.5 text-typography-1 [font-variation-settings:'wght'_600]">
                <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-green"
                />
                New version
            </h3>
            <MarkupDisplayer text={summarize(row).quote ?? ""} />
        </div>
        <div className="border-l-2 border-divider pl-3 text-typography-2">
            <h3 className="mb-1">Old version</h3>
            <MarkupDisplayer text={row.old_content ?? ""} />
        </div>
    </div>
);

const Entry = ({
    row,
    selected,
    onSelect,
}: {
    row: AdminActionRow;
    selected: boolean;
    onSelect: () => void;
}) => {
    const category = categoryOf(row.action);
    const { pieces, quote, tags } = summarize(row);
    const compare = hasChanges(row);
    const expanded = selected && !compare;
    const quoteRef = useRef<HTMLDivElement>(null);
    const [quoteHeight, setQuoteHeight] = useState<number>();
    const [long, setLong] = useState(false);
    useLayoutEffect(() => {
        const el = quoteRef.current;
        if (!el) return;
        setQuoteHeight(el.scrollHeight);
        if (!expanded) setLong(el.scrollHeight > el.clientHeight + 1);
    }, [quote, expanded]);
    const time = toNewYork(row.created_at).format("h:mm A");
    return (
        <li className={selected ? "bg-layer-2" : ""}>
            <button
                type="button"
                onClick={onSelect}
                disabled={!compare && !long}
                aria-expanded={selected}
                className="flex w-full gap-3 px-4 py-3.5 text-left enabled:cursor-pointer sm:gap-4 sm:enabled:hover:bg-layer-2"
            >
                <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-layer-2"
                >
                    <i
                        className={`bx ${category.icon} text-xl ${category.color}`}
                    />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                        <p className="min-w-0 wrap-break-word">
                            <span className="text-typography-1 [font-variation-settings:'wght'_600]">
                                {actorName(row)}
                            </span>{" "}
                            {pieces.map((p, i) =>
                                p.strong ? (
                                    <span
                                        key={i}
                                        className="text-typography-1 [font-variation-settings:'wght'_600]"
                                    >
                                        {p.text}
                                    </span>
                                ) : (
                                    <span key={i}>{p.text}</span>
                                ),
                            )}
                        </p>
                        <time
                            dateTime={row.created_at}
                            className="shrink-0 text-sm tabular-nums text-typography-2 max-sm:hidden"
                        >
                            {time}
                        </time>
                    </div>
                    <time
                        dateTime={row.created_at}
                        className="text-xs tabular-nums text-typography-2 sm:hidden"
                    >
                        {time}
                    </time>
                    {quote && (
                        <div
                            ref={quoteRef}
                            style={
                                expanded
                                    ? { maxHeight: quoteHeight }
                                    : undefined
                            }
                            className={`mt-1.5 max-h-10 overflow-hidden transition-[max-height] duration-300 ease-in-out ${long && !expanded ? "[mask-image:linear-gradient(to_bottom,#000_50%,transparent)]" : ""} border-l-2 border-divider pl-3 text-sm wrap-break-word whitespace-pre-wrap text-typography-2`}
                        >
                            {category.key === "announcements" ? (
                                <MarkupDisplayer text={quote} />
                            ) : (
                                quote
                            )}
                        </div>
                    )}
                    {compare ? (
                        <span className="mt-1 block text-sm text-accent">
                            {selected ? "Hide changes" : "View changes"}
                        </span>
                    ) : (
                        long && (
                            <span className="mt-1 block text-sm text-accent">
                                {expanded ? "Show less" : "Show more…"}
                            </span>
                        )
                    )}
                    {tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            {tags.map((tag) => (
                                <span
                                    key={tag}
                                    className="rounded-md bg-layer-2 px-2 py-0.5 text-xs text-typography-2"
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </button>
            {selected && compare && (
                <div className="px-4 pb-4 transition-opacity duration-300 starting:opacity-0 lg:hidden">
                    <Changes row={row} />
                </div>
            )}
        </li>
    );
};

const ActivityLog = () => {
    const [category, setCategory] = useState(ALL);
    const [actor, setActor] = useState(ALL);
    const [page, setPage] = useState(0);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    // stays set while the panel closes, so it doesn't empty mid-animation
    const [panelId, setPanelId] = useState<number | null>(null);

    const filters = useCachedQuery<Filters>(
        ["admin", "activity-log", "filters"],
        async () => {
            const { data, error } = await supabase.rpc("admin_action_filters");
            if (error) throw error;
            return data as Filters;
        },
    );

    const { data, error, loading, refetch } = useCachedQuery<{
        rows: AdminActionRow[];
        total: number;
    }>(
        ["admin", "activity-log", category, actor, page],
        async () => {
            let query = supabase
                .from("admin_actions")
                .select(
                    "id, action, target_type, target_id, details, old_content, created_at, users (first_name, last_name)",
                    { count: "exact" },
                )
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
            const chosen = CATEGORIES.find((c) => c.key === category);
            if (chosen) query = query.in("action", chosen.actions);
            if (actor !== ALL) query = query.eq("actor_id", Number(actor));
            const { data, error, count } =
                await query.returns<AdminActionRow[]>();
            if (error) throw error;
            return { rows: data ?? [], total: count ?? 0 };
        },
        { staleTime: 10_000 },
    );

    const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
    const choose = (set: (value: string) => void) => (value: string) => {
        set(value);
        setPage(0);
    };

    const selected = data?.rows.find((r) => r.id === selectedId);
    const panel = data?.rows.find((r) => r.id === panelId);

    const days: { label: string; rows: AdminActionRow[] }[] = [];
    for (const row of data?.rows ?? []) {
        const label = dayLabel(row.created_at);
        if (days.at(-1)?.label === label) days.at(-1)!.rows.push(row);
        else days.push({ label, rows: [row] });
    }

    return (
        <div className="w-full max-w-6xl p-4 sm:p-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <h1 className="m-0">Activity Log</h1>
                <div className="grid w-full grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:w-96">
                    <SelectField
                        label="Type"
                        value={category}
                        onChange={choose(setCategory)}
                        options={[
                            { value: ALL, label: "All" },
                            ...CATEGORIES.map((c) => ({
                                value: c.key,
                                label: c.label,
                            })),
                        ]}
                        fullWidth
                    />
                    <SelectField
                        label="Admin"
                        value={actor}
                        onChange={choose(setActor)}
                        options={[
                            { value: ALL, label: "Everyone" },
                            ...(filters.data?.actors ?? []).map((a) => ({
                                value: String(a.id),
                                label: a.name,
                            })),
                        ]}
                        fullWidth
                    />
                </div>
                {!!filters.error && !filters.data && (
                    <p role="alert" className="w-full text-sm">
                        Couldn&apos;t load the list of admins.{" "}
                        <button
                            type="button"
                            onClick={() => filters.refetch()}
                            className="cursor-pointer underline underline-offset-2"
                        >
                            Try Again
                        </button>
                    </p>
                )}
            </div>

            {error && !data ? (
                <ContentUnavailable
                    icon="bx-history"
                    iconColor="text-red"
                    title="Couldn't Load the Log"
                    description={`Try again in a moment. If it keeps happening, contact ${SUPPORT_EMAIL}.`}
                    action={
                        <AsyncButton onClick={refetch}>Try Again</AsyncButton>
                    }
                />
            ) : loading || !data ? (
                <p role="status">Loading the log…</p>
            ) : data.rows.length === 0 ? (
                <ContentUnavailable
                    icon="bx-history"
                    iconColor="text-blue"
                    title="Nothing Here Yet"
                    description={
                        category === ALL && actor === ALL
                            ? "Admin actions show up here as they happen."
                            : "Nothing matches these filters."
                    }
                />
            ) : (
                <div className="flex items-start">
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-6">
                            {days.map((day) => (
                                <section key={day.label}>
                                    <h2 className="mb-2 text-sm text-typography-2 [font-variation-settings:'wght'_600]">
                                        {day.label}
                                    </h2>
                                    <ul className="flex flex-col divide-y divide-divider overflow-hidden rounded-xl bg-layer-1 shadow-control">
                                        {day.rows.map((row) => (
                                            <Entry
                                                key={row.id}
                                                row={row}
                                                selected={row.id === selectedId}
                                                onSelect={() => {
                                                    if (hasChanges(row))
                                                        setPanelId(row.id);
                                                    setSelectedId(
                                                        row.id === selectedId
                                                            ? null
                                                            : row.id,
                                                    );
                                                }}
                                            />
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>
                        {pages > 1 && (
                            <nav
                                aria-label="Log pages"
                                className="mt-6 flex items-center justify-between gap-4"
                            >
                                <AsyncButton
                                    onClick={() => setPage((p) => p - 1)}
                                    disabled={page === 0}
                                >
                                    Newer
                                </AsyncButton>
                                <span className="text-sm text-typography-2">
                                    Page {page + 1} of {pages}
                                </span>
                                <AsyncButton
                                    onClick={() => setPage((p) => p + 1)}
                                    disabled={page + 1 >= pages}
                                >
                                    Older
                                </AsyncButton>
                            </nav>
                        )}
                    </div>
                    <aside
                        className={`sticky top-4 mt-7 shrink-0 overflow-hidden pb-2 transition-[width,opacity] duration-300 ease-in-out max-lg:hidden ${selected && selected.id === panelId ? "w-[21.5rem]" : "w-0 opacity-0"}`}
                    >
                        {panel && (
                            <div
                                key={panel.id}
                                className="ml-6 w-80 rounded-xl bg-layer-1 p-4 shadow-control transition-opacity duration-300 starting:opacity-0"
                            >
                                <Changes row={panel} />
                            </div>
                        )}
                    </aside>
                </div>
            )}
        </div>
    );
};

export default ActivityLog;
