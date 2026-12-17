import { ReactNode } from "react";
import MarkdownBody from "../components/MarkdownBody";
import { sectionHeading, textLink } from "../components/common";
import { longDate } from "../lib/local";
import { useWorkspace } from "./shared";
import { statusLabel } from "./helpers";
import Actions from "./Actions";
import Reviewers from "./Reviewers";
import Activity from "./Activity";

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="min-w-0 rounded-lg border border-divider px-4 py-3">
            <dt className="mb-1 text-xs text-typography-2">{label}</dt>
            <dd className="break-words text-typography-1">{children}</dd>
        </div>
    );
}

export default function Info() {
    const { application: app, owner } = useWorkspace();
    return (
        <>
            <Actions />
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Title">{app.title}</Field>
                <Field label="URL">
                    {app.slug}
                    <a
                        className={`${textLink} mt-1 block text-xs text-typography-2`}
                        href={`/apply/${app.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        {window.location.host}/apply/{app.slug}
                    </a>
                </Field>
                <Field label="Organizer">{app.organizer}</Field>
                <Field label="Status">{statusLabel(app.status)}</Field>
                <Field label="Anonymity">
                    {app.anonymity === "hybrid" ? "Hybrid" : "Full"}
                </Field>
                <Field label="Form link">
                    {app.form_url ? (
                        <a
                            className={textLink}
                            href={app.form_url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {app.form_url}
                        </a>
                    ) : (
                        "None"
                    )}
                </Field>
                <Field label="Opens">
                    {app.opens_at ? longDate(app.opens_at) : "When opened"}
                </Field>
                <Field label="Deadline">
                    {app.deadline ? longDate(app.deadline) : "None"}
                </Field>
            </dl>
            {app.summary && (
                <section className="mt-8">
                    <h3 className={`mb-2 ${sectionHeading}`}>Summary</h3>
                    <p className="whitespace-pre-wrap">{app.summary}</p>
                </section>
            )}
            {app.description_md && (
                <section className="mt-8">
                    <h3 className={`mb-2 ${sectionHeading}`}>Description</h3>
                    <MarkdownBody long>{app.description_md}</MarkdownBody>
                </section>
            )}
            {owner && (
                <section className="mt-12">
                    <h3 className={`mb-4 ${sectionHeading}`}>Reviewers</h3>
                    <Reviewers />
                </section>
            )}
            <section className="mt-12">
                <h3 className={`mb-4 ${sectionHeading}`}>Activity</h3>
                <Activity key={app.status} />
            </section>
        </>
    );
}
