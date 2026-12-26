import { useCallback, useState } from "react";
import { STATUS_TONE, TONE, pill } from "../components/tones";
import { Link } from "react-router-dom";
import SelectField from "../../../components/ui/input/SelectField";
import { supabase } from "../../../lib/supabaseClient";
import { downloadCsv } from "../../../utils/csv";
import {
    focus,
    LoadError,
    PageLoading,
    primary,
    textLink,
} from "../components/common";
import { ApplicationIcon, edge } from "../components/colors";
import { deadlineText } from "../lib/local";
import {
    fetchAll,
    LIST_COLUMNS,
    ListedApplication,
    TextField,
    useAdminLoad,
} from "./shared";
import { statusLabel } from "./helpers";

const FILTERS = [
    { value: "active", label: "All but archived" },
    { value: "draft", label: "Drafts" },
    { value: "open", label: "Open" },
    { value: "closed", label: "Closed" },
    { value: "results_released", label: "Results released" },
    { value: "archived", label: "Archived" },
];
type Counts = { submitted: number; accepted: number; rejected: number };
const dateCell = (value: string | null) => value ?? "";

export default function ApplicationList() {
    const [filter, setFilter] = useState("active");
    const [search, setSearch] = useState("");
    const loader = useCallback(async () => {
        const [apps, counts, results] = await Promise.all([
            fetchAll<ListedApplication>((from, to) =>
                supabase
                    .from("applications")
                    .select(LIST_COLUMNS)
                    .order("created_at", { ascending: false })
                    .order("id")
                    .range(from, to),
            ),
            fetchAll<{ application_id: number; submitted: number }>(
                (from, to) =>
                    supabase
                        .rpc("get_application_submission_counts")
                        .order("application_id")
                        .range(from, to),
            ),
            fetchAll<{ application_id: number; decision: string }>((from, to) =>
                supabase
                    .from("application_results")
                    .select("application_id,decision")
                    .order("application_id")
                    .order("anonymity_id")
                    .range(from, to),
            ),
        ]);

        const byApp = new Map<number, Counts>();
        const entry = (id: number) => {
            if (!byApp.has(id))
                byApp.set(id, { submitted: 0, accepted: 0, rejected: 0 });
            return byApp.get(id)!;
        };
        for (const row of counts)
            entry(row.application_id).submitted = Number(row.submitted);
        for (const row of results)
            if (row.decision === "accepted")
                entry(row.application_id).accepted++;
            else if (row.decision === "rejected")
                entry(row.application_id).rejected++;
        return {
            applications: apps,
            counts: byApp,
        };
    }, []);
    const { data, loading, error, reload } = useAdminLoad(loader);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const countsFor = (id: number) =>
        data.counts.get(id) ?? { submitted: 0, accepted: 0, rejected: 0 };
    const exportCycle = () => {
        const day = new Date().toISOString().slice(0, 10);
        downloadCsv(`applications-${day}.csv`, [
            [
                "Title",
                "Organizer",
                "Slug",
                "Status",
                "Anonymity",
                "Opens",
                "Deadline",
                "Results released",
                "Created",
                "Submitted IDs",
                "Accepted",
                "Rejected",
            ],
            ...data.applications.map((app) => {
                const counts = countsFor(app.id);
                return [
                    app.title,
                    app.organizer,
                    app.slug,
                    statusLabel(app.status),
                    app.anonymity === "hybrid" ? "Hybrid" : "Full",
                    dateCell(app.opens_at),
                    dateCell(app.deadline),
                    dateCell(app.results_released_at),
                    dateCell(app.created_at),
                    counts.submitted,
                    counts.accepted,
                    counts.rejected,
                ];
            }),
        ]);
    };
    const query = search.trim().toLowerCase();
    const shownApps = data.applications.filter(
        (app) =>
            (filter === "active"
                ? app.status !== "archived"
                : app.status === filter) &&
            (!query ||
                `${app.title} ${app.organizer}`.toLowerCase().includes(query)),
    );
    return (
        <div>
            <div className="mb-6 flex justify-center">
                <Link className={primary} to="/apply/admin/new">
                    <i className="bx bx-plus" aria-hidden="true" />
                    Create application
                </Link>
            </div>
            <div className="mb-6 grid gap-4 sm:grid-cols-[1fr_14rem]">
                <TextField
                    label="Search"
                    value={search}
                    fullWidth
                    onChange={(event) => setSearch(event.target.value)}
                />
                <SelectField
                    label="Status"
                    value={filter}
                    onChange={setFilter}
                    options={FILTERS}
                    fullWidth
                />
            </div>
            <ul className="space-y-3">
                {shownApps.map((app) => (
                    <li key={app.id}>
                        <Link
                            to={`/apply/admin/${app.id}`}
                            className={`group flex items-center gap-4 rounded-lg border border-l-4 border-divider bg-layer-1 px-5 py-4 no-underline transition-colors hover:bg-layer-2 ${focus}`}
                            style={edge(app.color)}
                        >
                            <ApplicationIcon color={app.color} />
                            <div className="min-w-0 flex-1 space-y-1">
                                <p className="font-bold leading-snug text-typography-1">
                                    {app.title}
                                </p>
                                <p className="text-sm text-typography-2">
                                    <span className="block sm:inline">
                                        {app.organizer}
                                    </span>
                                    {app.deadline && (
                                        <span className="block sm:inline">
                                            <span
                                                className="hidden sm:inline"
                                                aria-hidden="true"
                                            >
                                                {" "}
                                                ·{" "}
                                            </span>
                                            {deadlineText(
                                                app.deadline,
                                                app.status === "open",
                                            )}
                                        </span>
                                    )}
                                </p>
                            </div>
                            <span
                                className={`${pill} ${app.status === "archived" ? "text-typography-2 ring-white/10 scheme-light:ring-black/10" : TONE[STATUS_TONE[app.status] ?? "gray"]}`}
                            >
                                <span
                                    className="h-1.5 w-1.5 rounded-full bg-current"
                                    aria-hidden="true"
                                />
                                {statusLabel(app.status)}
                            </span>
                            <i
                                className="bx bx-chevron-right text-2xl text-typography-2 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                                aria-hidden="true"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
            {shownApps.length === 0 && (
                <p className="p-6 text-center">
                    {data.applications.length === 0
                        ? "No applications yet."
                        : "No applications match."}
                </p>
            )}
            {data.applications.length > 0 && (
                <p className="mt-6 text-center">
                    <button
                        type="button"
                        className={textLink}
                        onClick={exportCycle}
                    >
                        Export all as CSV
                    </button>
                </p>
            )}
        </div>
    );
}
