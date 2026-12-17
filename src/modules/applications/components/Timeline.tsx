import MarkdownBody from "./MarkdownBody";
export function Timeline({ children }: { children: React.ReactNode }) {
    return (
        <ol className="relative ml-1.5 space-y-5 border-l border-divider pl-6">
            {children}
        </ol>
    );
}
export function TimelineItem({
    date,
    title,
    body,
    tag,
    highlight = false,
    children,
}: {
    date?: string;
    title: string;
    body?: string;
    // a short label after the title, such as who it was sent to
    tag?: string;
    // for updates that ask the student to do something
    highlight?: boolean;
    children?: React.ReactNode;
}) {
    return (
        <li className="relative">
            <span
                className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-bg ${date ? "bg-beige" : "animate-pulse bg-typography-2"}`}
                aria-hidden="true"
            />
            <p className="text-xs text-typography-2">
                {date ? <DateLabel date={date} /> : "Now"}
                {tag && <span> · {tag}</span>}
            </p>
            <h3
                className={`mt-0.5 text-base font-bold leading-snug ${highlight ? "text-beige" : "text-typography-1"}`}
            >
                {highlight && (
                    <i
                        className="bx bx-error-circle mr-1.5 align-[-2px]"
                        aria-hidden="true"
                    />
                )}
                {title}
            </h3>
            {body && (
                <div
                    className={`mt-2 text-sm ${highlight ? "rounded-lg border border-beige/40 bg-layer-1 p-4" : ""}`}
                >
                    <MarkdownBody>{body}</MarkdownBody>
                </div>
            )}
            {children}
        </li>
    );
}
const schoolYear = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
});
function DateLabel({ date }: { date: string }) {
    return (
        <time dateTime={date}>
            {new Date(date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year:
                    schoolYear.format(new Date(date)) ===
                    schoolYear.format(new Date())
                        ? undefined
                        : "numeric",
                timeZone: "America/New_York",
            })}
        </time>
    );
}
