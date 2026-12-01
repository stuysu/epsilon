import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useSnackbar } from "notistack";
import UserContext from "../../../contexts/UserContext";
import { supabase } from "../../../lib/supabaseClient";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { useAnonymity } from "../AnonymityContext";
import { Application } from "../types";
import { markStarted } from "../lib/local";
import { button, caption, cta, focus, textLink } from "./common";
import AnonymityIdBox from "./AnonymityIdBox";
const recordedViews = new Set<string>();
export default function ProcessDialog({
    application,
    open,
    onClose,
    atLimit = false,
}: {
    application: Application;
    open: boolean;
    onClose: () => void;
    // already 3 other active applications on this device
    atLimit?: boolean;
}) {
    const { getAnonymityId } = useAnonymity();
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
    const copyRef = useRef<HTMLButtonElement>(null);
    const prefillParam =
        formParam && /^entry\.[0-9]+$/.test(formParam) ? formParam : null;
    // follows the link when the application reloads
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFormUrl(application.form_url);
        setFormParam(application.form_id_param);
    }, [application.form_url, application.form_id_param]);
    // the ID arrives after the dialog opens, so focus moves to Copy then
    useEffect(() => {
        if (open && id) copyRef.current?.focus();
    }, [open, id]);
    useEffect(() => {
        if (!open || formUrl) return;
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
    }, [open, formUrl, application.id, formRevision]);
    const recordView = useCallback(async () => {
        if (application.anonymity !== "hybrid") return;
        const key = `epsilon.apply.viewed.${user.id}.${application.public_id}`;
        if (recordedViews.has(key)) return;
        try {
            if (sessionStorage.getItem(key)) return;
        } catch {
            /* Memory fallback. */
        }
        recordedViews.add(key);
        try {
            const { error } = await supabase.rpc("record_application_view", {
                p_application_id: application.id,
            });
            if (error) throw new Error();
            try {
                sessionStorage.setItem(key, "1");
            } catch {
                /* Memory fallback. */
            }
            setViewError(false);
        } catch {
            recordedViews.delete(key);
            setViewError(true);
        }
    }, [application.id, application.public_id, application.anonymity, user.id]);
    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        // fetches the ID for this application
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setId(null);
        setIdError(false);
        void getAnonymityId(application.public_id)
            .then((value) => {
                if (!cancelled) setId(value);
            })
            .catch(() => {
                if (!cancelled) setIdError(true);
            });
        void recordView();
        return () => {
            cancelled = true;
        };
    }, [open, application.public_id, getAnonymityId, recordView, revision]);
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
    return (
        <MotionConfig reducedMotion="user">
            <ContentDialog
                title="Application Process"
                open={open}
                onClose={onClose}
                actions={
                    <button className={button} onClick={onClose}>
                        Close
                    </button>
                }
            >
                <div className="space-y-5 pb-2 text-center">
                    {atLimit && (
                        <p className="text-[13px] font-medium text-yellow">
                            <i
                                className="bx bx-error mr-1.5"
                                aria-hidden="true"
                            />
                            You already have 3 active applications. Please keep
                            to 3 at a time.
                        </p>
                    )}
                    <p className={caption}>
                        Copy your Anonymity ID and paste it into the form where
                        it asks. Never put your name on the application.
                    </p>
                    {id ? (
                        <AnonymityIdBox
                            id={id}
                            publicId={application.public_id}
                            title={application.title}
                            onCopy={started}
                            copyRef={copyRef}
                        />
                    ) : idError ? (
                        <div role="alert">
                            <p>We couldn’t generate your Anonymity ID.</p>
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
                    {formLink ? (
                        <a
                            className={`${cta} w-full`}
                            href={formLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={started}
                        >
                            Access Application Form{" "}
                            <i
                                className="bx bx-link-external"
                                aria-hidden="true"
                            />
                            <span className="sr-only">
                                (opens in a new tab)
                            </span>
                        </a>
                    ) : (
                        <>
                            <button className={`${cta} w-full`} disabled>
                                Access Application Form
                            </button>
                            {id && formState === "loading" && (
                                <p role="status" className={caption}>
                                    Getting the form link…
                                </p>
                            )}
                            {id && formState === "failed" && (
                                <p role="alert" className={caption}>
                                    We couldn’t get the form link.{" "}
                                    <button
                                        className={`text-beige underline underline-offset-4 ${focus}`}
                                        onClick={() =>
                                            setFormRevision((n) => n + 1)
                                        }
                                    >
                                        Try again
                                    </button>
                                </p>
                            )}
                            {id && formState === "idle" && !formIsSafe && (
                                <p role="status" className={caption}>
                                    The form link isn’t available yet. Please
                                    check back soon or email it@stuysu.org.
                                </p>
                            )}
                        </>
                    )}
                    {formLink && prefillParam && (
                        <p className={caption}>
                            The form opens with your Anonymity ID filled in.
                            Check it matches before you submit.
                        </p>
                    )}
                    <p className={caption}>
                        After you submit the form, the organizers mark it as
                        received. That can take a few days, so your status may
                        say Started until then.
                    </p>
                    {application.anonymity === "hybrid" && (
                        <p className={caption}>
                            This is a hybrid application, so we noted that you
                            opened this step. Your Anonymity ID wasn’t sent.{" "}
                            <a
                                className={textLink}
                                href="/apply/disclosures"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Read the disclosures
                                <i
                                    className="bx bx-link-external ml-1"
                                    aria-hidden="true"
                                />
                                <span className="sr-only">
                                    {" "}
                                    (opens in a new tab)
                                </span>
                            </a>
                            .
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
                </div>
            </ContentDialog>
        </MotionConfig>
    );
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
