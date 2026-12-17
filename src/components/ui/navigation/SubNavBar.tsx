import React, {
    FC,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { Link, useLocation } from "react-router-dom";
import UserContext from "../../../contexts/UserContext";
import {
    isApplyPath,
    isOpportunitiesPath,
    isStuyActivitiesPath,
    OPPORTUNITY_SUBMISSION_URL,
} from "../../../config/routes";
import useMediaQuery from "../../../utils/useMediaQuery";
import { getLinks } from "../../../modules/stuyactivities/admin/links";
import revealOnKeyboardFocus from "../../../utils/revealOnKeyboardFocus";
import hasPermission from "../../../utils/hasPermission";

const STUY_ACTIVITIES_ITEMS = [
    { label: "Catalog", path: "/stuyactivities" },
    { label: "Charter", path: "/charter" },
    { label: "Regulations", path: "/rules" },
    { label: "Archives", path: "/archives" },
    { label: "Support", path: "/activities-support" },
];

const OPPORTUNITIES_ITEMS = [
    { label: "Discover", path: "/opportunities" },
    { label: "Catalog", path: "/opportunities/catalog" },
    { label: "My Opportunities", path: "/opportunities/saved" },
    {
        label: "Advertise",
        path: OPPORTUNITY_SUBMISSION_URL,
        external: true,
    },
];

const APPLY_ITEMS = [
    { label: "Applications", path: "/apply" },
    { label: "FAQs", path: "/apply/disclosures" },
];

// the current page is brighter, with a bar drawn outside the box so nothing moves
const CURRENT_BAR =
    "relative before:absolute before:inset-x-0 before:bottom-[-5px] before:h-0.5 before:rounded-full before:bg-beige";
const ITEM_CLASS =
    "important touch-target whitespace-nowrap rounded-sm text-[0.9rem] leading-[1.2rem] no-underline transition-opacity focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1";

const SubNavBar: FC = () => {
    const user = useContext(UserContext);
    const isMobile = useMediaQuery("not all and (min-width: 640px)");
    const location = useLocation();

    const scrollerRef = useRef<HTMLElement>(null);
    const [moreRight, setMoreRight] = useState(false);
    const checkMore = () => {
        const el = scrollerRef.current;
        if (el)
            setMoreRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    useLayoutEffect(() => {
        const el = scrollerRef.current;
        if (!el) return;
        checkMore();
        const observer = new ResizeObserver(checkMore);
        observer.observe(el);
        if (el.firstElementChild) observer.observe(el.firstElementChild);
        return () => observer.disconnect();
    });

    const isOnStuyActivitiesPage = isStuyActivitiesPath(location.pathname);
    const isOnOpportunitiesPage = isOpportunitiesPath(location.pathname);
    const isOnApplyPage = isApplyPath(location.pathname);
    if (!isOnStuyActivitiesPage && !isOnOpportunitiesPage && !isOnApplyPage)
        return null;

    const items: { label: string; path: string; external?: boolean }[] =
        isOnOpportunitiesPage
            ? OPPORTUNITIES_ITEMS
            : isOnApplyPage
              ? APPLY_ITEMS
              : STUY_ACTIVITIES_ITEMS;
    const adminPath = isOnOpportunitiesPage
        ? "/opportunities/admin"
        : isOnApplyPage
          ? "/apply/admin"
          : "/stuyactivities/admin";
    const adminLink = isOnOpportunitiesPage
        ? hasPermission(user, "ADMIN", "OPPORTUNITIES") && {
              label: "Opportunities Admin",
              path: adminPath,
          }
        : isOnApplyPage
          ? hasPermission(user, "ADMIN", "APPLICATIONS") && {
                label: "Admin",
                path: adminPath,
            }
          : getLinks(user, "clubs").length
            ? { label: "Admin Panel", path: adminPath }
            : hasPermission(user, "APPLICATIONS") && {
                  label: "SU Apply Admin",
                  path: "/apply/admin",
              };
    const isAdminPage =
        location.pathname === adminPath ||
        location.pathname.startsWith(`${adminPath}/`);

    return (
        // the bar's background sits on this wrapper so the fade below only
        // fades the links. on phones the header holding this sticks, so a
        // site alert above can't cover it
        <div
            className="relative z-5"
            style={{
                backgroundColor: isMobile ? "var(--blur-dark)" : undefined,
                borderBottom: isMobile
                    ? "1px solid rgba(255,255,255,0.1)"
                    : undefined,
                backdropFilter: isMobile ? "blur(30px)" : undefined,
            }}
        >
            <nav
                ref={scrollerRef}
                onScroll={checkMore}
                aria-label={
                    isOnOpportunitiesPage
                        ? "Opportunities"
                        : isOnApplyPage
                          ? "SU Apply"
                          : "StuyActivities"
                }
                // the scroller clips its content: pb-2 leaves room for the focus
                // outline and -mb-2 cancels it out so the layout doesn't move.
                // touch screens get room for the 44px tap areas the same way.
                // links cut off at the right fade out until scrolled to the end
                className={`relative pb-2 -mb-2 max-sm:mb-0 max-sm:pb-3 sm:pointer-coarse:-my-3 sm:pointer-coarse:py-3 scroll-pe-10 ${
                    moreRight
                        ? "mask-[linear-gradient(to_right,black_calc(100%-48px),transparent)]"
                        : ""
                }`}
                style={{
                    overflowX: "scroll",
                    // sideways only; the tap areas are taller than the bar
                    overflowY: "hidden",
                    scrollbarWidth: "none",
                }}
            >
                <div
                    className={`relative z-2 flex flex-row gap-6 ${
                        isMobile ? "ml-4 mt-3" : "ml-frame mt-4"
                    }`}
                >
                    {items.map(({ label, path, external }) => {
                        const isCurrent = location.pathname === path;
                        const className = `${ITEM_CLASS} ${
                            isCurrent
                                ? `font-semibold text-typography-1 ${CURRENT_BAR}`
                                : "text-typography-2 hover:text-typography-1"
                        }`;
                        return external ? (
                            <a
                                key={path}
                                href={path}
                                target="_blank"
                                rel="noopener noreferrer"
                                onFocus={revealOnKeyboardFocus}
                                className={className}
                            >
                                {label}
                                <span className="sr-only">
                                    {" "}
                                    (opens in a new tab)
                                </span>
                            </a>
                        ) : (
                            <Link
                                key={path}
                                to={path}
                                aria-current={isCurrent ? "page" : undefined}
                                onFocus={revealOnKeyboardFocus}
                                className={className}
                            >
                                {label}
                            </Link>
                        );
                    })}

                    {adminLink && (
                        <span
                            className="w-px self-stretch bg-divider"
                            aria-hidden="true"
                        />
                    )}
                    {adminLink && (
                        <Link
                            to={adminLink.path}
                            onFocus={revealOnKeyboardFocus}
                            // the admin page opens on one of its sub-pages
                            aria-current={isAdminPage ? "page" : undefined}
                            className={`${ITEM_CLASS} group inline-flex gap-1 ${
                                isAdminPage
                                    ? `font-semibold text-typography-1 ${CURRENT_BAR}`
                                    : "text-typography-2 hover:text-typography-1"
                            }`}
                        >
                            <i
                                className="bx bx-shield text-base leading-[1.2rem] text-yellow"
                                aria-hidden="true"
                            />
                            <span>{adminLink.label}</span>
                        </Link>
                    )}
                    <div className="min-w-4" />
                </div>
            </nav>
        </div>
    );
};

export default SubNavBar;
