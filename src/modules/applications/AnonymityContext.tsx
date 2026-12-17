import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import UserContext from "../../contexts/UserContext";
import { supabase } from "../../lib/supabaseClient";
import { deriveAnonymityId, generateSecret } from "./lib/anonymity";
import {
    createSecretFile,
    DriveError,
    DriveErrorCode,
    loadGis,
    readSecret,
    requestDriveToken,
} from "./lib/googleDrive";
import { clearSecret, readStoredSecret, storeSecret } from "./lib/local";

type CachedSecret = { owner: string; fileId: string; secret: string };
function readCache(owner: string): CachedSecret | null {
    try {
        const raw = readStoredSecret();
        const cached = raw ? (JSON.parse(raw) as Partial<CachedSecret>) : null;
        if (
            cached?.owner === owner &&
            typeof cached.fileId === "string" &&
            typeof cached.secret === "string" &&
            cached.secret
        )
            return cached as CachedSecret;
    } catch {
        /* unreadable cache */
    }
    // anything else belongs to another account or an older format
    clearSecret();
    return null;
}

export type AnonymityError =
    | DriveErrorCode
    | "lookup_failed"
    | "save_failed"
    | "changed_elsewhere"
    | "already_set"
    | "restore_failed"
    | "too_many_replacements";
export type AnonymityHistoryItem = {
    drive_file_id: string;
    replaced_at: string;
};
type AnonymityState = {
    status: "loading" | "needs-setup" | "ready" | "error";
    secret?: string;
    hasRemoteFile: boolean;
    lostFile: boolean;
    busy: boolean;
    error?: AnonymityError;
};
type Mode =
    | { kind: "connect"; pickAccount?: boolean }
    | { kind: "startOver" }
    | { kind: "restore"; fileId: string };
type AnonymityContextValue = AnonymityState & {
    connect: () => Promise<void>;
    // reads the saved file again, letting the student choose a Google account
    connectAnotherAccount: () => Promise<void>;
    // Call only after the Setup confirmation dialog has been confirmed.
    startOver: (confirmed: boolean) => Promise<void>;
    getHistory: () => Promise<AnonymityHistoryItem[]>;
    restore: (fileId: string) => Promise<void>;
    // forgets this tab's copy; the Drive file and saved file ID stay
    disconnect: () => void;
    getAnonymityId: (publicId: string) => Promise<string>;
};

export const AnonymityContext = createContext<AnonymityContextValue | null>(
    null,
);
export function useAnonymity(): AnonymityContextValue {
    const context = useContext(AnonymityContext);
    if (!context) throw new Error("AnonymityProvider is required");
    return context;
}

const idle = { lostFile: false, busy: false };

function AnonymitySession({
    children,
    userId,
    email,
    signedIn,
}: {
    children: React.ReactNode;
    userId: number;
    email: string;
    signedIn: boolean;
}) {
    const [state, setState] = useState<AnonymityState>({
        status: "loading",
        hasRemoteFile: false,
        ...idle,
    });
    const remoteFile = useRef<string | null | undefined>(undefined);
    const pendingFile = useRef<
        | {
              fileId: string;
              secret: string;
              mode: Mode["kind"];
          }
        | undefined
    >(undefined);
    const busy = useRef(false);
    const generation = useRef(0);
    const owner = String(userId);

    useEffect(() => {
        const version = ++generation.current;
        let cancelled = false;
        const initialize = async () => {
            if (!signedIn) {
                clearSecret();
                setState({
                    status: "needs-setup",
                    hasRemoteFile: false,
                    ...idle,
                });
                return;
            }
            const cached = readCache(owner);
            try {
                const { data, error } = await supabase.rpc(
                    "get_my_anonymity_file",
                );
                if (cancelled || generation.current !== version) return;
                const lookupFailed =
                    error || (data !== null && typeof data !== "string");
                // a Start over on another device replaces the file, and this
                // tab's copy would then give the wrong IDs
                if (cached && (lookupFailed || data === cached.fileId)) {
                    remoteFile.current = cached.fileId;
                    setState({
                        status: "ready",
                        secret: cached.secret,
                        hasRemoteFile: true,
                        ...idle,
                    });
                    return;
                }
                if (cached) clearSecret();
                // preload so the token popup can open from the setup click
                void loadGis().catch(() => {
                    /* connect() reports a sanitized error */
                });
                if (lookupFailed) {
                    setState({
                        status: "error",
                        error: "lookup_failed",
                        hasRemoteFile: false,
                        ...idle,
                    });
                    return;
                }
                remoteFile.current = data;
                setState({
                    status: "needs-setup",
                    hasRemoteFile: Boolean(data),
                    ...idle,
                });
            } catch {
                if (cancelled) return;
                if (cached) {
                    remoteFile.current = cached.fileId;
                    setState({
                        status: "ready",
                        secret: cached.secret,
                        hasRemoteFile: true,
                        ...idle,
                    });
                } else
                    setState({
                        status: "error",
                        error: "lookup_failed",
                        hasRemoteFile: false,
                        ...idle,
                    });
            }
        };
        void initialize();
        return () => {
            cancelled = true;
            generation.current = version + 1;
            pendingFile.current = undefined;
        };
    }, [signedIn, owner]);

    const run = useCallback(
        async (mode: Mode) => {
            if (
                !signedIn ||
                busy.current ||
                (state.status === "ready" && mode.kind !== "restore") ||
                state.status === "loading"
            )
                return;
            if (mode.kind === "startOver" && !state.lostFile) return;
            busy.current = true;
            const version = generation.current;
            const current = () => version === generation.current;
            setState((previous) => ({
                ...previous,
                busy: true,
                error: undefined,
            }));
            let stage: AnonymityError = "drive_unavailable";
            // the token stays in this closure only; it is never revoked, since
            // the OAuth client is shared with the old site
            let token: string | undefined;
            // a replacement secret is only saved by the action that made it
            if (
                pendingFile.current &&
                (pendingFile.current.mode !== mode.kind ||
                    (mode.kind === "restore" &&
                        pendingFile.current.fileId !== mode.fileId))
            )
                pendingFile.current = undefined;
            try {
                if (!pendingFile.current) {
                    if (remoteFile.current === undefined) {
                        stage = "lookup_failed";
                        const { data, error } = await supabase.rpc(
                            "get_my_anonymity_file",
                        );
                        if (!current()) return;
                        if (
                            error ||
                            (data !== null && typeof data !== "string")
                        )
                            throw new Error();
                        remoteFile.current = data;
                    }
                    stage = "drive_unavailable";
                    token = await requestDriveToken(
                        email,
                        mode.kind === "connect" && Boolean(mode.pickAccount),
                    );
                    if (!current()) return;
                    if (mode.kind === "restore") {
                        const secret = await readSecret(token, mode.fileId);
                        if (!current()) return;
                        if (!secret) {
                            stage = "restore_failed";
                            throw new Error();
                        }
                        pendingFile.current = {
                            fileId: mode.fileId,
                            secret,
                            mode: mode.kind,
                        };
                    } else if (remoteFile.current && mode.kind === "connect") {
                        const secret = await readSecret(
                            token,
                            remoteFile.current,
                        );
                        if (!current()) return;
                        if (!secret) {
                            setState({
                                status: "needs-setup",
                                hasRemoteFile: true,
                                lostFile: true,
                                busy: false,
                            });
                            return;
                        }
                        pendingFile.current = {
                            fileId: remoteFile.current,
                            secret,
                            mode: mode.kind,
                        };
                    } else {
                        const secret = generateSecret();
                        const fileId = await createSecretFile(token, secret);
                        if (!current()) return;
                        pendingFile.current = {
                            fileId,
                            secret,
                            mode: mode.kind,
                        };
                    }
                }
                const pending = pendingFile.current;
                if (pending.fileId !== remoteFile.current) {
                    stage = "save_failed";
                    // the only server writes: a Drive file ID, never the secret or token
                    const { error } =
                        mode.kind === "restore"
                            ? await supabase.rpc("restore_my_anonymity_file", {
                                  p_file_id: pending.fileId,
                              })
                            : mode.kind === "startOver" && remoteFile.current
                              ? await supabase.rpc(
                                    "replace_my_anonymity_file",
                                    {
                                        p_old_file_id: remoteFile.current,
                                        p_new_file_id: pending.fileId,
                                    },
                                )
                              : await supabase.rpc("set_my_anonymity_file", {
                                    p_file_id: pending.fileId,
                                });
                    if (!current()) return;
                    if (error) {
                        const message = error.message ?? "";
                        if (
                            /changed on another device|already set/.test(
                                message,
                            )
                        ) {
                            // another device won; look its file up again
                            remoteFile.current = undefined;
                            pendingFile.current = undefined;
                            stage = message.includes("already set")
                                ? "already_set"
                                : "changed_elsewhere";
                        } else if (
                            mode.kind === "restore" &&
                            /not in your history|invalid anonymity file/.test(
                                message,
                            )
                        ) {
                            pendingFile.current = undefined;
                            stage = "restore_failed";
                        } else if (/too many times/.test(message))
                            stage = "too_many_replacements";
                        throw new Error();
                    }
                }
                remoteFile.current = pending.fileId;
                storeSecret(
                    JSON.stringify({
                        owner,
                        fileId: pending.fileId,
                        secret: pending.secret,
                    }),
                );
                setState({
                    status: "ready",
                    secret: pending.secret,
                    hasRemoteFile: true,
                    ...idle,
                });
                pendingFile.current = undefined;
            } catch (error) {
                if (current())
                    setState((previous) => ({
                        ...previous,
                        status: "error",
                        busy: false,
                        error:
                            error instanceof DriveError &&
                            stage !== "restore_failed"
                                ? error.code
                                : stage,
                    }));
            } finally {
                busy.current = false;
                if (current())
                    setState((previous) => ({ ...previous, busy: false }));
            }
        },
        [signedIn, state.status, state.lostFile, email, owner],
    );

    const connect = useCallback(() => run({ kind: "connect" }), [run]);
    const connectAnotherAccount = useCallback(
        () => run({ kind: "connect", pickAccount: true }),
        [run],
    );
    const startOver = useCallback(
        async (confirmed: boolean) => {
            if (confirmed) await run({ kind: "startOver" });
        },
        [run],
    );
    const restore = useCallback(
        (fileId: string) => run({ kind: "restore", fileId }),
        [run],
    );
    const getHistory = useCallback(async () => {
        const { data, error } = await supabase.rpc("get_my_anonymity_history");
        if (error) throw new Error("Unable to load earlier secrets");
        return ((data ?? []) as AnonymityHistoryItem[]).filter(
            (item) =>
                typeof item.drive_file_id === "string" &&
                item.drive_file_id !== remoteFile.current,
        );
    }, []);
    const disconnect = useCallback(() => {
        clearSecret();
        pendingFile.current = undefined;
        setState({
            status: "needs-setup",
            hasRemoteFile: Boolean(remoteFile.current),
            ...idle,
        });
    }, []);
    const getAnonymityId = useMemo(() => {
        const ids = new Map<string, Promise<string>>();
        return (publicId: string): Promise<string> => {
            if (!state.secret || state.status !== "ready")
                return Promise.reject(new Error("Anonymity is not ready"));
            let id = ids.get(publicId);
            if (!id) {
                id = deriveAnonymityId(publicId, state.secret).catch(() => {
                    ids.delete(publicId);
                    throw new Error("Unable to derive Anonymity ID");
                });
                ids.set(publicId, id);
            }
            return id;
        };
    }, [state.secret, state.status]);
    const value = useMemo(
        () => ({
            ...state,
            connect,
            connectAnotherAccount,
            startOver,
            getHistory,
            restore,
            disconnect,
            getAnonymityId,
        }),
        [
            state,
            connect,
            connectAnotherAccount,
            startOver,
            getHistory,
            restore,
            disconnect,
            getAnonymityId,
        ],
    );
    return (
        <AnonymityContext.Provider value={value}>
            {children}
        </AnonymityContext.Provider>
    );
}

// mounted only inside the Apply router; other routes never load GIS
export default function AnonymityProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = useContext(UserContext);
    return (
        <AnonymitySession
            key={`${user.signed_in}:${user.id}:${user.email}`}
            userId={user.id}
            email={user.email}
            signedIn={user.signed_in}
        >
            {children}
        </AnonymitySession>
    );
}
