import { useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useSnackbar } from "notistack";
import UserContext from "../../../contexts/UserContext";
import { supabase } from "../../../lib/supabaseClient";
import { useAnonymity } from "../AnonymityContext";
import { Application } from "../types";
import { markStarted } from "../lib/local";
import { button, caption, focus } from "./common";
import AnonymityIdBox from "./AnonymityIdBox";
import { useStudentData } from "../data";
const pendingViews = new Map<string, Promise<boolean>>();
// the Anonymity ID and the Google Form, shown on the application page
export default function ApplyPanel({
    application,
}: {
    application: Application;
}) {
    const { getAnonymityId } = useAnonymity();
    const { linkApplication } = useStudentData();
    const user = useContext(UserContext);
    const { enqueueSnackbar } = useSnackbar();
    const [id, setId] = useState<string | null>(null);
    const [idError, setIdError] = useState(false);
    const [viewError, setViewError] = useState(false);
    const [revision, setRevision] = useState(0);
    // the link is hidden until opening time, so the page's copy may predate it
    const [formUrl, setFormUrl] = useState(application.form_url);
    const [formState, setFormState] = useState<"idle" | "loading" | "failed">(
        application.form_url ? "idle" : "loading",
    );
    const [formRevision, setFormRevision] = useState(0);
    const [formParam, setFormParam] = useState(application.form_id_param);
    const prefillParam =
        formParam && /^entry\.[0-9]+$/.test(formParam) ? formParam : null;
    // follows the link when the application reloads
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormUrl(application.form_url);
        setFormParam(application.form_id_param);
    }, [application.form_url, application.form_id_param]);
    useEffect(() => {
        if (formUrl) return;
        let cancelled = false;
        // fetches the form link
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormState("loading");
        void (async () => {
            try {
                const { data, error } = await supabase
                    .from("applications_public")
                    .select("form_url,form_id_param")
                    .eq("id", application.id)
                    .maybeSingle();
                if (cancelled) return;
                if (error) throw new Error();
                setFormUrl((data?.form_url as string | null) ?? null);
                setFormParam((data?.form_id_param as string | null) ?? null);
                setFormState("idle");
            } catch {
                if (!cancelled) setFormState("failed");
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [formUrl, application.id, formRevision]);
    const recordView = useCallback(async () => {
        if (application.anonymity !== "hybrid") return;
        const key = `epsilon.apply.viewed.${user.id}.${application.public_id}`;
        try {
            if (sessionStorage.getItem(key) === "confirmed") return;
        } catch {
            /* Storage unavailable. */
        }
        let request = pendingViews.get(key);
        if (!request) {
            request = (async () => {
                const { data, error } = await supabase.rpc(
                    "record_application_view",
                    { p_application_id: application.id },
                );
                if (error) throw error;
                return data === true;
            })().finally(() => pendingViews.delete(key));
            pendingViews.set(key, request);
        }
        try {
            if (await request) {
                try {
                    sessionStorage.setItem(key, "confirmed");
                } catch {
                    /* Retry on next visit. */
                }
            }
            setViewError(false);
        } catch {
            setViewError(true);
        }
    }, [application.id, application.public_id, application.anonymity, user.id]);
    useEffect(() => {
        let cancelled = false;
        // fetches the ID for this application
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setId(null);
        setIdError(false);
        void getAnonymityId(application.public_id)
            .then((value) => {
                if (cancelled) return;
                setId(value);
                linkApplication(application, value);
            })
            .catch(() => {
                if (!cancelled) setIdError(true);
            });
        void recordView();
        return () => {
            cancelled = true;
        };
    }, [application, getAnonymityId, recordView, revision, linkApplication]);
    const started = () => {
        if (!markStarted(user.id, application.public_id))
            enqueueSnackbar(
                "Your browser couldn’t save your started application. Allow local storage to track it here.",
                { variant: "warning" },
            );
    };
    const formIsSafe = Boolean(formUrl && /^https:\/\//.test(formUrl));
    const formLink =
        formIsSafe && id ? prefill(formUrl!, prefillParam, id) : null;
    const embed = formLink ? embedded(formLink) : null;
    return (
        <MotionConfig reducedMotion="user">
            <div className="space-y-5 text-center">
                {id ? (
                    <AnonymityIdBox
                        id={id}
                        publicId={application.public_id}
                        title={application.title}
                        onCopy={started}
                    />
                ) : idError ? (
                    <div
                        role="alert"
                        className="flex flex-col items-center gap-4 rounded-xl border border-divider bg-layer-1 p-6"
                    >
                        <p className="text-typography-1">
                            <i
                                className="bx bx-error-circle mr-2 text-red"
                                aria-hidden="true"
                            />
                            We couldn’t make your Anonymity ID.
                        </p>
                        <button
                            className={button}
                            onClick={() =>
                                setRevision((current) => current + 1)
                            }
                        >
                            Try again
                        </button>
                    </div>
                ) : (
                    <p role="status">Generating your Anonymity ID…</p>
                )}
                {id && formState === "loading" && (
                    <p role="status" className={caption}>
                        Getting the form…
                    </p>
                )}
                {id && formState === "failed" && (
                    <p role="alert" className={caption}>
                        We couldn’t get the form.{" "}
                        <button
                            className={`text-beige underline underline-offset-4 ${focus}`}
                            onClick={() => setFormRevision((n) => n + 1)}
                        >
                            Try again
                        </button>
                    </p>
                )}
                {id && formState === "idle" && !formIsSafe && (
                    <p role="status" className={caption}>
                        The form isn’t ready yet.
                    </p>
                )}
                {viewError && (
                    <p role="alert" className={caption}>
                        We couldn’t record this view.{" "}
                        <button
                            className={`text-beige underline underline-offset-4 ${focus}`}
                            onClick={() => void recordView()}
                        >
                            Try again
                        </button>
                    </p>
                )}
                {formLink && (
                    <div className="space-y-3 text-left">
                        <a
                            className={button}
                            href={formLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={started}
                        >
                            <i
                                className="bx bx-link-external"
                                aria-hidden="true"
                            />
                            Open in a new tab
                        </a>
                        {embed && (
                            <iframe
                                title={`${application.title} form`}
                                src={embed}
                                onLoad={started}
                                className="h-[80vh] w-full rounded-xl border border-divider bg-white"
                            />
                        )}
                    </div>
                )}
            </div>
        </MotionConfig>
    );
}
// docs.google.com forms show without Google's page around them
function embedded(url: string): string {
    try {
        const parsed = new URL(url);
        if (parsed.hostname === "docs.google.com")
            parsed.searchParams.set("embedded", "true");
        return parsed.toString();
    } catch {
        return url;
    }
}
// Google Forms fills a question from ?usp=pp_url&entry.N=value
function prefill(url: string, param: string | null, id: string): string {
    if (!param) return url;
    try {
        const parsed = new URL(url);
        // short forms.gle links drop the query when they redirect
        if (parsed.hostname !== "docs.google.com") return url;
        parsed.searchParams.set("usp", "pp_url");
        parsed.searchParams.set(param, id);
        return parsed.toString();
    } catch {
        return url;
    }
}
