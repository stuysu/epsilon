import { CardState } from "../lib/status";
import { TONE, pill } from "./tones";
const {
    green: GREEN,
    orange: ORANGE,
    blue: BLUE,
    beige: BEIGE,
    gray: GRAY,
} = TONE;
const states = {
    apply: { text: "Apply Now", icon: "", tone: GREEN },
    opens: { text: "Opening Soon", icon: "bx-time-five", tone: GRAY },
    closed: { text: "Closed", icon: "bx-lock-alt", tone: GRAY },
    results: { text: "Results Out", icon: "bx-envelope-open", tone: BLUE },
    started: { text: "Started", icon: "bx-pencil", tone: BEIGE },
    applied: { text: "Applied", icon: "bx-check", tone: BEIGE },
    action: { text: "Action Needed", icon: "bx-error", tone: ORANGE },
    update: { text: "Status Update", icon: "bx-info-circle", tone: BLUE },
    accepted: { text: "Accepted", icon: "bx-check-circle", tone: GREEN },
    rejected: { text: "Not Selected", icon: "bx-x-circle", tone: GRAY },
};
export const pillText = (state: CardState["pill"]) => states[state].text;
export default function StatusPill({
    state,
    label,
}: {
    state: CardState["pill"];
    label?: string;
}) {
    const { icon, tone } = states[state];
    const text = label ?? states[state].text;
    return (
        <span className={`${pill} max-w-full sm:whitespace-nowrap ${tone}`}>
            {icon && <i className={`bx ${icon} text-sm`} aria-hidden="true" />}
            {text}
        </span>
    );
}
