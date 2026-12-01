import { DateColumn } from "./common";
import MarkdownBody from "./MarkdownBody";
export function Timeline({ children }: { children: React.ReactNode }) {
    return (
        <ol className="ml-2 space-y-6 border-l border-divider pl-6 sm:pl-10">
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
                className="absolute -left-[32px] top-7 h-[15px] w-[15px] rounded-full bg-beige sm:-left-[48px]"
                aria-hidden="true"
            />
            <article
                className={`flex gap-4 rounded-xl border p-5 sm:gap-6 sm:p-7 ${
                    highlight
                        ? "border-beige bg-layer-2"
                        : "border-divider bg-layer-1"
                }`}
            >
                {date ? (
                    <DateColumn date={date} />
                ) : (
                    // same box as a date, so titles line up
                    <span className="w-[3.75rem] shrink-0 text-xl font-bold leading-[0.95] text-typography-1 opacity-70">
                        Now
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold leading-[1.25]">
                        {title}
                    </h3>
                    {tag && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-divider px-2 py-0.5 text-[12px] font-semibold text-typography-2">
                            {tag}
                        </p>
                    )}
                    {body && (
                        <div className="mt-3">
                            <MarkdownBody>{body}</MarkdownBody>
                        </div>
                    )}
                    {children}
                </div>
            </article>
        </li>
    );
}
