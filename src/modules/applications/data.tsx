import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { supabase } from "../../lib/supabaseClient";
import UserContext from "../../contexts/UserContext";
import { useAnonymity } from "./AnonymityContext";
import { getStarted, isOpen, rememberResult } from "./lib/local";
import {
    Application,
    ApplicationEvent,
    ApplicationListing,
    ApplySettings,
    Broadcast,
    Decision,
} from "./types";

// Decision messages are deliberately absent from every listing/detail query.
export const APPLICATION_COLUMNS =
    "id,public_id,slug,title,organizer,summary,description_md,form_url,form_id_param,anonymity,status,opens_at,deadline,results_released_at,created_at,color";
// list cards skip the description and form link
export const LISTING_COLUMNS =
    "id,public_id,slug,title,organizer,summary,anonymity,status,opens_at,deadline,results_released_at,created_at,color";
type Target = Pick<ApplicationListing, "id" | "public_id">;
type Store = {
    events: Record<string, ApplicationEvent[]>;
    checkedAt: Record<string, string>;
    broadcasts: Record<string, Broadcast[]>;
    results: Record<string, Decision>;
    fetchEvents: (application: Target) => Promise<void>;
    fetchBroadcasts: (application: Target) => Promise<void>;
    // one request for several cards
    fetchBroadcastsMany: (applications: Target[]) => Promise<void>;
    setResult: (publicId: string, decision: Decision) => void;
    // the server's account-to-ID links, which work on any device
    links: Record<string, Link>;
    fetchLinked: (applications: Target[]) => Promise<void>;
    linkApplication: (application: Target, anonymityId: string) => void;
};
export type Link = { released: boolean; viewed: boolean };
type Scoped = {
    // getAnonymityId changes whenever the secret does
    owner: unknown;
    events: Store["events"];
    checkedAt: Store["checkedAt"];
    results: Store["results"];
};
const EMPTY = { events: {}, checkedAt: {}, results: {} };
// an error whose message can be shown to the student as is
export class StatusError extends Error {}
const Context = createContext<Store | null>(null);
export function StudentDataProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const { getAnonymityId } = useAnonymity();
    const user = useContext(UserContext);
    // anything learned with an ID is dropped when the secret changes
    const [scoped, setScoped] = useState<Scoped>({
        owner: getAnonymityId,
        events: {},
        checkedAt: {},
        results: {},
    });
    const [broadcasts, setBroadcasts] = useState<Store["broadcasts"]>({});
    const [linked, setLinked] = useState<{
        links: Store["links"];
        events: Store["events"];
        checkedAt: string | null;
    }>({ links: {}, events: {}, checkedAt: null });
    const requests = useRef(new WeakMap<object, Map<string, Promise<void>>>());
    const latestOwner = useRef<unknown>(getAnonymityId);
    const lifetime = useRef(0);
    useEffect(() => {
        latestOwner.current = getAnonymityId;
    }, [getAnonymityId]);
    useEffect(() => {
        const version = ++lifetime.current;
        return () => {
            lifetime.current = version + 1;
        };
    }, []);
    const shared = useRef({});
    const dedupe = useCallback(
        (owner: object, key: string, run: () => Promise<void>) => {
            let pending = requests.current.get(owner);
            if (!pending) {
                pending = new Map();
                requests.current.set(owner, pending);
            }
            const previous = pending.get(key);
            if (previous) return previous;
            const request = run().finally(() => pending.delete(key));
            pending.set(key, request);
            return request;
        },
        [],
    );
    const update = useCallback(
        (owner: unknown, change: (current: Scoped) => Partial<Scoped>) =>
            setScoped((current) => {
                const base =
                    current.owner === owner
                        ? current
                        : { owner, events: {}, checkedAt: {}, results: {} };
                return { ...base, ...change(base) };
            }),
        [],
    );
    const linkApplication = useCallback(
        (application: Target, anonymityId: string) => {
            void supabase
                .rpc("link_my_application", {
                    p_application_id: application.id,
                    p_anonymity_id: anonymityId,
                })
                .then(({ error }) => {
                    if (error) return;
                    setLinked((current) =>
                        current.links[application.public_id]
                            ? current
                            : {
                                  ...current,
                                  links: {
                                      ...current.links,
                                      [application.public_id]: {
                                          released: false,
                                          viewed: false,
                                      },
                                  },
                              },
                    );
                });
        },
        [],
    );
    const fetchLinked = useCallback(
        (applications: Target[]): Promise<void> => {
            const version = lifetime.current;
            return dedupe(shared.current, "linked", async () => {
                const [links, updates] = await Promise.all([
                    supabase.rpc("get_my_links"),
                    supabase.rpc("get_my_linked_updates"),
                ]);
                if (lifetime.current !== version) return;
                if (links.error) throw new Error("Unable to load links");
                const byId = new Map(
                    applications.map((item) => [item.id, item.public_id]),
                );
                const next: Store["links"] = {};
                const events: Store["events"] = {};
                for (const row of (links.data ?? []) as ({
                    application_id: number;
                } & Link)[]) {
                    const publicId = byId.get(row.application_id);
                    if (!publicId) continue;
                    next[publicId] = {
                        released: row.released,
                        viewed: row.viewed,
                    };
                    events[publicId] = [];
                }
                // over the hourly limit, the links still load without updates
                for (const row of (updates.data ?? []) as (ApplicationEvent & {
                    application_id: number;
                })[]) {
                    const publicId = byId.get(row.application_id);
                    if (!publicId || row.is_broadcast) continue;
                    (events[publicId] ??= []).push({
                        kind: row.kind,
                        title: row.title,
                        body_md: row.body_md,
                        created_at: row.created_at,
                        is_broadcast: false,
                    });
                }
                setLinked((current) => ({
                    links: { ...current.links, ...next },
                    events: updates.error
                        ? current.events
                        : { ...current.events, ...events },
                    checkedAt: updates.error
                        ? current.checkedAt
                        : new Date().toISOString(),
                }));
            });
        },
        [dedupe],
    );
    const fetchEvents = useCallback(
        (application: Target): Promise<void> => {
            const owner = getAnonymityId;
            const version = lifetime.current;
            const stale = () =>
                lifetime.current !== version || latestOwner.current !== owner;
            return dedupe(
                owner,
                `events:${application.public_id}`,
                async () => {
                    const id = await getAnonymityId(application.public_id);
                    if (stale()) return;
                    linkApplication(application, id);
                    const { data, error } = await supabase.rpc(
                        "get_my_application_events",
                        {
                            p_application_id: application.id,
                            p_anonymity_id: id,
                        },
                    );
                    if (stale()) return;
                    if (error)
                        throw new StatusError(
                            /too many status checks/.test(error.message ?? "")
                                ? "You’ve checked a lot in the last hour. Please try again later."
                                : "We couldn’t check your status. Please try again.",
                        );
                    // broadcasts come from get_application_broadcasts
                    update(owner, (current) => ({
                        events: {
                            ...current.events,
                            [application.public_id]: (
                                (data ?? []) as ApplicationEvent[]
                            ).filter((event) => !event.is_broadcast),
                        },
                        checkedAt: {
                            ...current.checkedAt,
                            [application.public_id]: new Date().toISOString(),
                        },
                    }));
                },
            );
        },
        [getAnonymityId, dedupe, update, linkApplication],
    );
    const fetchBroadcasts = useCallback(
        (application: Target): Promise<void> => {
            const version = lifetime.current;
            return dedupe(
                shared.current,
                `broadcasts:${application.public_id}`,
                async () => {
                    const { data, error } = await supabase.rpc(
                        "get_application_broadcasts",
                        { p_application_id: application.id },
                    );
                    if (lifetime.current !== version) return;
                    if (error) throw new Error("Unable to load updates");
                    setBroadcasts((current) => ({
                        ...current,
                        [application.public_id]: (data ?? []) as Broadcast[],
                    }));
                },
            );
        },
        [dedupe],
    );
    const fetchBroadcastsMany = useCallback(
        (applications: Target[]): Promise<void> => {
            if (!applications.length) return Promise.resolve();
            const version = lifetime.current;
            const ids = [...new Set(applications.map((item) => item.id))].sort(
                (a, b) => a - b,
            );
            return dedupe(
                shared.current,
                `broadcasts-many:${ids.join(",")}`,
                async () => {
                    const { data, error } = await supabase.rpc(
                        "get_application_broadcasts_many",
                        { p_application_ids: ids },
                    );
                    if (lifetime.current !== version) return;
                    if (error) throw new Error("Unable to load updates");
                    const grouped: Store["broadcasts"] = {};
                    for (const application of applications)
                        grouped[application.public_id] = [];
                    const byId = new Map(
                        applications.map((item) => [item.id, item.public_id]),
                    );
                    for (const row of (data ?? []) as (Broadcast & {
                        application_id: number;
                    })[]) {
                        const publicId = byId.get(row.application_id);
                        if (!publicId) continue;
                        grouped[publicId].push({
                            kind: row.kind,
                            title: row.title,
                            body_md: row.body_md,
                            created_at: row.created_at,
                        });
                    }
                    setBroadcasts((current) => ({ ...current, ...grouped }));
                },
            );
        },
        [dedupe],
    );
    const setResult = useCallback(
        (publicId: string, decision: Decision) => {
            if (decision !== "unknown")
                rememberResult(user.id, publicId, decision);
            update(getAnonymityId, (current) => ({
                results: { ...current.results, [publicId]: decision },
            }));
        },
        [user.id, getAnonymityId, update],
    );
    const current = scoped.owner === getAnonymityId ? scoped : EMPTY;
    return (
        <Context.Provider
            value={{
                // what this tab checked with the ID wins over the server's copy
                events: { ...linked.events, ...current.events },
                checkedAt: {
                    ...(linked.checkedAt
                        ? Object.fromEntries(
                              Object.keys(linked.events).map((key) => [
                                  key,
                                  linked.checkedAt as string,
                              ]),
                          )
                        : {}),
                    ...current.checkedAt,
                },
                broadcasts,
                results: current.results,
                fetchEvents,
                fetchBroadcasts,
                fetchBroadcastsMany,
                setResult,
                links: linked.links,
                fetchLinked,
                linkApplication,
            }}
        >
            {children}
        </Context.Provider>
    );
}
export function useStudentData() {
    const value = useContext(Context);
    if (!value) throw new Error("StudentDataProvider is required");
    return value;
}
export function useApplication(slug: string | undefined) {
    const [application, setApplication] = useState<Application | null>(null);
    const [loading, setLoading] = useState(Boolean(slug));
    const [error, setError] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        if (!slug) return;
        let cancelled = false;
        // fetches; shows loading until the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        setError(false);
        void (async () => {
            try {
                const { data, error } = await supabase
                    .from("applications_public")
                    .select(APPLICATION_COLUMNS)
                    .eq("slug", slug)
                    .maybeSingle();
                if (cancelled) return;
                setApplication(data as Application | null);
                setError(Boolean(error));
            } catch {
                if (!cancelled) setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [slug, revision]);
    return {
        application,
        loading,
        error,
        retry: () => setRevision((current) => current + 1),
    };
}
export function useApplicationListings() {
    const [applications, setApplications] = useState<ApplicationListing[]>([]);
    const [settings, setSettings] = useState<ApplySettings | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        let cancelled = false;
        // fetches; shows loading until the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLoading(true);
        setError(false);
        void (async () => {
            try {
                const [list, hero] = await Promise.all([
                    supabase
                        .from("applications_public")
                        .select(LISTING_COLUMNS)
                        .in("status", [
                            "open",
                            "closed",
                            "results_released",
                            "archived",
                        ])
                        .order("deadline", {
                            ascending: true,
                            nullsFirst: false,
                        }),
                    supabase
                        .from("apply_settings")
                        .select("hero_title,hero_subtitle,hero_image_path")
                        .eq("id", 1)
                        .single(),
                ]);
                if (cancelled) return;
                setError(Boolean(list.error || hero.error));
                // archived ones only matter if students can still see results
                setApplications(
                    ((list.data ?? []) as ApplicationListing[]).filter(
                        (application) =>
                            application.status !== "archived" ||
                            application.results_released_at,
                    ),
                );
                setSettings(hero.data);
            } catch {
                if (!cancelled) setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [revision]);
    return {
        applications,
        settings,
        loading,
        error,
        retry: () => setRevision((current) => current + 1),
    };
}
// open applications this account started on this device, besides one
export function useActiveElsewhere(publicId: string | undefined) {
    const user = useContext(UserContext);
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (!publicId) return;
        let cancelled = false;
        void (async () => {
            try {
                const { data, error } = await supabase
                    .from("applications_public")
                    .select("public_id,status,opens_at,deadline")
                    .eq("status", "open");
                if (cancelled || error) return;
                setCount(
                    (
                        (data ?? []) as Pick<
                            Application,
                            "public_id" | "status" | "opens_at" | "deadline"
                        >[]
                    ).filter(
                        (item) =>
                            item.public_id !== publicId &&
                            isOpen(item) &&
                            getStarted(user.id, item.public_id),
                    ).length,
                );
            } catch {
                /* the warning is only a reminder */
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [publicId, user.id]);
    return count;
}
