import { ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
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
    CLUB_ACTIONS,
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

const DOT = "size-2 rounded-full";
const MARKERS: Record<string, ReactNode> = {
    post_announcement: <span className={`${DOT} bg-green`} />,
    edit_announcement: <span className={`${DOT} border-2 border-blue`} />,
    delete_announcement: <span className={`${DOT} bg-red`} />,
    pin_announcement: <i className="bx bx-pin text-xs" />,
    unpin_announcement: <i className="bx bx-pin text-xs" />,
};

// only edits that changed the text have an old version to show
const hasChanges = (row: AdminActionRow) =>
    row.action === "edit_announcement" && row.old_content !== null;

// where a club or room in an entry links to; missing once it's deleted
type Targets = { orgs: Record<number, string>; rooms: Set<number> };

const targetHref = (row: AdminActionRow, targets?: Targets) => {
    if (row.target_id == null || !targets) return undefined;
    if (row.target_type === "organization") {
        const url = targets.orgs[row.target_id];
        return url ? `/${url}` : undefined;
    }
    if (row.target_type === "room" && targets.rooms.has(row.target_id))
        return `/stuyactivities/admin/rooms#room-${row.target_id}`;
};

const loadTargets = async (rows: AdminActionRow[]): Promise<Targets> => {
    const ids = (type: string) => [
        ...new Set(
            rows
                .filter((r) => r.target_type === type && r.target_id != null)
                .map((r) => r.target_id as number),
        ),
    ];
    const orgIds = ids("organization");
    const roomIds = ids("room");
    const [orgs, rooms] = await Promise.all([
        orgIds.length
            ? supabase.from("organizations").select("id, url").in("id", orgIds)
            : null,
        roomIds.length
            ? supabase.from("rooms").select("id").in("id", roomIds)
            : null,
    ]);
    return {
        orgs: Object.fromEntries(
            ((orgs?.data ?? []) as { id: number; url: string }[]).map((o) => [
                o.id,
                o.url,
            ]),
        ),
        rooms: new Set(
            ((rooms?.data ?? []) as { id: number }[]).map((r) => r.id),
        ),
    };
};

const Entry = ({
    row,
    selected,
    onSelect,
    targets,
}: {
    row: AdminActionRow;
    selected: boolean;
    onSelect: () => void;
    targets?: Targets;
}) => {
    const href = targetHref(row, targets);
    const category = categoryOf(row.action);
    const { pieces, quote, tags } = summarize(row);
    const compare = hasChanges(row);
    const quoteId = useId();
    const quoteRef = useRef<HTMLDivElement>(null);
    const [quoteHeight, setQuoteHeight] = useState<number>();
    const [long, setLong] = useState(false);
    useLayoutEffect(() => {
        const el = quoteRef.current;
        if (!el) return;
        const measure = () => {
            setQuoteHeight(el.scrollHeight);
            // compare to the closed height (max-h-10), not the current one,
            // which is still mid-animation right after closing
            const rem = parseFloat(
                getComputedStyle(document.documentElement).fontSize,
            );
            setLong(el.scrollHeight > 2.5 * rem + 1);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [quote, selected]);
    const time = toNewYork(row.created_at).format("h:mm A");
    return (
        <li className="flex gap-3 px-4 py-3.5 sm:gap-4">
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
                            p.target && href ? (
                                <Link
                                    key={i}
                                    to={href}
                                    className="rounded-sm text-typography-1 underline decoration-typography-2/60 underline-offset-4 hover:decoration-typography-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1 [font-variation-settings:'wght'_600]"
                                >
                                    {p.text}
                                </Link>
                            ) : p.strong ? (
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
                        id={quoteId}
                        ref={quoteRef}
                        style={
                            selected ? { maxHeight: quoteHeight } : undefined
                        }
                        className={`mt-1.5 max-h-10 overflow-hidden transition-[max-height] duration-300 ease-in-out motion-reduce:transition-none ${long && !selected ? "[mask-image:linear-gradient(to_bottom,#000_50%,transparent)]" : ""} text-sm wrap-break-word text-typography-2`}
                    >
                        {category.key === "announcements" ? (
                            <div className="flex gap-2">
                                <span
                                    aria-hidden="true"
                                    className={`flex ${compare ? "h-4" : "h-[1.2rem]"} w-4 shrink-0 items-center justify-center`}
                                >
                                    {MARKERS[row.action]}
                                </span>
                                <div className="min-w-0 flex-1">
                                    {compare && (
                                        <p className="text-xs text-typography-1 [font-variation-settings:'wght'_600]">
                                            New
                                        </p>
                                    )}
                                    <MarkupDisplayer text={quote} />
                                </div>
                            </div>
                        ) : (
                            <div className="border-l-2 border-divider pl-3 whitespace-pre-wrap">
                                {quote}
                            </div>
                        )}
                        {compare && (
                            <div className="mt-3 ml-6 border-l-2 border-divider pl-3 opacity-70">
                                <p className="text-xs [font-variation-settings:'wght'_600]">
                                    Previous
                                </p>
                                <MarkupDisplayer text={row.old_content!} />
                            </div>
                        )}
                    </div>
                )}
                {long && (
                    <button
                        type="button"
                        onClick={onSelect}
                        aria-expanded={selected}
                        aria-controls={quoteId}
                        className="mt-1 min-h-11 rounded-sm text-sm text-accent sm:min-h-0 sm:hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1"
                    >
                        {selected ? "Show less" : "Show more"}
                    </button>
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
        </li>
    );
};

const ActivityLog = ({ area }: { area: "clubs" | "site" }) => {
    const categories = CATEGORIES.filter((c) => c.area === area);
    const [category, setCategory] = useState(ALL);
    const [actor, setActor] = useState(ALL);
    const [page, setPage] = useState(0);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const filters = useCachedQuery<Filters>(
        ["admin", "activity-log", area, "filters"],
        async () => {
            const { data, error } = await supabase.rpc("admin_action_filters", {
                p_area: area,
            });
            if (error) throw error;
            return data as Filters;
        },
    );

    const { data, error, loading, refetch } = useCachedQuery<{
        rows: AdminActionRow[];
        total: number;
        targets: Targets;
    }>(
        ["admin", "activity-log", area, category, actor, page],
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
            const chosen = categories.find((c) => c.key === category);
            if (chosen) query = query.in("action", chosen.actions);
            else if (area === "clubs") query = query.in("action", CLUB_ACTIONS);
            else
                query = query.not(
                    "action",
                    "in",
                    `(${CLUB_ACTIONS.join(",")})`,
                );
            if (actor !== ALL) query = query.eq("actor_id", Number(actor));
            const { data, error, count } =
                await query.returns<AdminActionRow[]>();
            if (error) throw error;
            const rows = data ?? [];
            return {
                rows,
                total: count ?? 0,
                targets: await loadTargets(rows),
            };
        },
        { staleTime: 10_000 },
    );

    const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
    const choose = (set: (value: string) => void) => (value: string) => {
        set(value);
        setPage(0);
    };

    const days: { label: string; rows: AdminActionRow[] }[] = [];
    for (const row of data?.rows ?? []) {
        const label = dayLabel(row.created_at);
        if (days.at(-1)?.label === label) days.at(-1)!.rows.push(row);
        else days.push({ label, rows: [row] });
    }

    return (
        <div className="w-full max-w-4xl p-4 sm:p-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <h1 className="m-0">Activity Log</h1>
                <div className="grid w-full grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:w-96">
                    <SelectField
                        label="Type"
                        value={category}
                        onChange={choose(setCategory)}
                        options={[
                            { value: ALL, label: "All" },
                            ...categories.map((c) => ({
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
                <>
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
                                            targets={data?.targets}
                                            selected={row.id === selectedId}
                                            onSelect={() =>
                                                setSelectedId(
                                                    row.id === selectedId
                                                        ? null
                                                        : row.id,
                                                )
                                            }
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
                </>
            )}
        </div>
    );
};

export const ClubActivityLog = () => <ActivityLog area="clubs" />;
export const SiteActivityLog = () => <ActivityLog area="site" />;
