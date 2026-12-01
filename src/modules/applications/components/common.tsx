import { Link } from "react-router-dom";
import Skeleton from "../../../components/ui/Skeleton";
import { useAnonymity } from "../AnonymityContext";
import { shortDate, longDate } from "../lib/local";

export const focus =
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-beige";
export const buttonBase = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 py-3 text-sm font-bold no-underline shadow-control disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
export const button = `${buttonBase} border-divider bg-layer-2 text-typography-1 hover:enabled:bg-layer-3`;
export const danger = `${buttonBase} border-red bg-transparent text-red hover:enabled:bg-layer-2`;
export const primary = `${buttonBase} border-beige bg-beige text-bg hover:enabled:brightness-110`;
export const display = "font-['instrument-serif'] font-normal text-beige";
export const cta = `apply-cta ${focus}`;
// Figma "Caption": Inter Medium 13 / 1.3
export const caption =
    "text-[13px] font-medium leading-[1.3] text-typography-2";
// neutral underlined text links, as in the design
export const textLink = `text-inherit underline underline-offset-4 ${focus}`;
export function PageHeading({
    title,
    icon,
    decorative = false,
}: {
    title: string;
    icon: string;
    // when the page's h1 is elsewhere, e.g. a position title
    decorative?: boolean;
}) {
    const Tag = decorative ? "p" : "h1";
    return (
        <header className="py-8 text-center sm:py-20">
            <i
                className={`bx ${icon} text-[36px] text-beige sm:text-[56px]`}
                aria-hidden="true"
            />
            <Tag
                className={`${display} mt-3 text-[2.75rem] leading-[0.95] [text-shadow:0_4px_200px_#b6b684] sm:mt-5 sm:text-[96px] sm:tracking-[-0.02em]`}
            >
                {title}
            </Tag>
        </header>
    );
}
export function TitleBar({
    title,
    organizer,
    level = "h2",
    children,
}: {
    title: string;
    organizer: string;
    level?: "h1" | "h2";
    // a line under the title, such as the deadline
    children?: React.ReactNode;
}) {
    const Tag = level;
    return (
        <div className="mb-8 text-center sm:mb-10">
            <p className="mb-3 text-[13px] font-medium text-typography-2">
                {organizer}
            </p>
            <Tag className="apply-line rounded-[10px] border px-5 py-[14px] font-sans text-xl font-bold leading-[0.95] text-beige">
                {title}
            </Tag>
            {children && <div className="mt-4">{children}</div>}
        </div>
    );
}
export function DateColumn({ date, label }: { date: string; label?: string }) {
    const time = (
        <time
            dateTime={date}
            title={longDate(date)}
            className="block whitespace-nowrap text-xl font-bold leading-[0.95] tabular-nums text-typography-1 opacity-70"
        >
            {shortDate(date)}
        </time>
    );
    // wide enough for 12/31 at this size
    return (
        <span className="w-[3.75rem] shrink-0">
            {label && (
                <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-typography-2">
                    {label}
                </span>
            )}
            {time}
        </span>
    );
}
export function PageLoading() {
    return (
        <div
            role="status"
            aria-label="Loading applications"
            className="space-y-5 py-12"
        >
            <span className="sr-only">Loading applications…</span>
            <Skeleton className="mx-auto h-20 w-3/4 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
        </div>
    );
}
export function LoadError({ retry }: { retry: () => void }) {
    return (
        <div
            role="alert"
            className="rounded-xl border border-divider bg-layer-1 p-6"
        >
            <p className="mb-4">
                We couldn’t load applications. Please try again.
            </p>
            <button className={button} onClick={retry}>
                Try again
            </button>
        </div>
    );
}
export function SetupPrompt({
    next,
    banner = false,
    focusRef,
}: {
    next?: string;
    // a short notice above cards that are still shown
    banner?: boolean;
    focusRef?: React.Ref<HTMLDivElement>;
}) {
    const { hasRemoteFile } = useAnonymity();
    const href = `/apply/setup${next ? `?next=${encodeURIComponent(next)}` : ""}`;
    const label = hasRemoteFile
        ? "Reconnect Google Drive"
        : "Connect Google Drive";
    if (banner)
        return (
            <div
                ref={focusRef}
                tabIndex={-1}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-divider bg-layer-1 p-5 outline-none"
            >
                <p>
                    <strong className="text-typography-1">
                        {hasRemoteFile
                            ? "Reconnect to see your updates."
                            : "Connect Google Drive to follow your applications."}
                    </strong>{" "}
                    Your Anonymity IDs, status checks and results need Google
                    Drive connected in this tab.
                </p>
                <Link className={button} to={href}>
                    {label}
                </Link>
            </div>
        );
    return (
        <div
            ref={focusRef}
            tabIndex={-1}
            className="rounded-xl border border-divider bg-layer-1 p-8 outline-none"
        >
            <h3 className="mb-3 text-xl">
                {hasRemoteFile
                    ? "Reconnect Google Drive"
                    : "Set up anonymous applications"}
            </h3>
            <p className="mb-6">
                {hasRemoteFile
                    ? "Your anonymity secret is saved in your Google Drive. Connect it in this tab to see your Anonymity IDs and follow your applications."
                    : "Before you apply, Epsilon saves a private secret in your Google Drive. It turns into a different Anonymity ID for each application, so reviewers never see your name."}
            </p>
            <Link className={button} to={href}>
                {label}
            </Link>
        </div>
    );
}
export function ApplyNotFound({
    title = "Page not found",
    description = "This application doesn’t exist, or it isn’t available yet.",
}: {
    title?: string;
    description?: string;
}) {
    return (
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
            <i
                className="bx bx-search-alt text-[44px] text-beige"
                aria-hidden="true"
            />
            <h1 className={`${display} mt-5 text-5xl leading-tight`}>
                {title}
            </h1>
            <p className="mx-auto mt-4 max-w-[45ch]">{description}</p>
            <Link className={`${button} mt-8`} to="/apply">
                Back to SU Applications
            </Link>
        </div>
    );
}
