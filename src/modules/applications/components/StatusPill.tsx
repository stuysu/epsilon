import { CardState } from "../lib/status";
const states = {
    apply: { text: "Apply Now", icon: "" },
    opens: { text: "Opening Soon", icon: "bx-time-five" },
    closed: { text: "Closed", icon: "bx-lock-alt" },
    results: { text: "Results Out", icon: "bx-envelope-open" },
    started: { text: "Started", icon: "bx-pencil" },
    applied: { text: "Applied", icon: "bx-check" },
    action: { text: "Action Needed", icon: "bx-error" },
    update: { text: "Status Update", icon: "bx-info-circle" },
    accepted: { text: "Accepted", icon: "bx-check-circle" },
    rejected: { text: "Not Selected", icon: "bx-x-circle" },
};
export default function StatusPill({ state }: { state: CardState["pill"] }) {
    const { text, icon } = states[state];
    return (
        // smaller below sm so it fits a phone-width card
        <span className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-beige px-3 py-2 text-base font-bold leading-[0.95] text-beige sm:h-[54px] sm:gap-2.5 sm:whitespace-nowrap sm:px-[21px] sm:py-0 sm:text-xl">
            {icon && (
                <i
                    className={`bx ${icon} text-xl sm:text-2xl`}
                    aria-hidden="true"
                />
            )}
            {text}
        </span>
    );
}
