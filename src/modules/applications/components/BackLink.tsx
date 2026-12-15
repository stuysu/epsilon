import { Link } from "react-router-dom";
import { focus } from "./common";

export function BackLink({
    to = "/apply/admin",
    label = "All applications",
}: {
    to?: string;
    label?: string;
}) {
    return (
        <Link
            className={`group mb-2 inline-flex items-center gap-1.5 rounded-md py-1 text-sm font-medium text-typography-2 no-underline transition-colors hover:text-typography-1 ${focus}`}
            to={to}
        >
            <i
                className="bx bx-left-arrow-alt text-base transition-transform duration-150 group-hover:-translate-x-0.5 motion-reduce:transition-none"
                aria-hidden="true"
            />
            {label}
        </Link>
    );
}
