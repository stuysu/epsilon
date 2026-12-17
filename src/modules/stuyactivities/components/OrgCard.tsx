import { PUBLIC_URL } from "../../../config/constants";
import React, { useContext, useLayoutEffect, useRef, useState } from "react";
import UserContext from "../../../contexts/UserContext";
import { Link } from "react-router-dom";
import Skeleton from "../../../components/ui/Skeleton";
import Avatar from "../../../components/ui/Avatar";
import { MeetingChip } from "../orgs/components/MeetingChips";

import { capitalizeWords, sortWeekdays } from "../../../utils/DataFormatters";
const dayLetters: Record<string, string> = {
    MONDAY: "M",
    TUESDAY: "T",
    WEDNESDAY: "W",
    THURSDAY: "R",
    FRIDAY: "F",
};

const TAG_PILL =
    "inline-block h-7 shrink-0 whitespace-nowrap rounded-full bg-layer-3 px-2.5 text-sm font-semibold leading-7 text-typography-1 shadow-control";

/* one row of full tags (styles in app.css); when it overflows, hovering the
   card glides it to the end, and on touch it scrolls */
const TagStrip = ({ tags }: { tags: string[] }) => {
    const outer = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const [overflow, setOverflow] = useState(0);
    const [scroll, setScroll] = useState(0);

    useLayoutEffect(() => {
        const el = outer.current;
        const track = inner.current;
        if (!el || !track) return;
        const measure = () => {
            const style = getComputedStyle(el);
            const visible =
                el.clientWidth -
                parseFloat(style.paddingLeft) -
                parseFloat(style.paddingRight);
            setOverflow(Math.max(0, Math.ceil(track.scrollWidth - visible)));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        observer.observe(track);
        return () => observer.disconnect();
    }, [tags]);

    return (
        <div
            ref={outer}
            // runs into the card padding so cut-off pills fade out at the card edge
            className="tag-strip -mx-6 mt-3 px-6 py-1"
            data-overflow={overflow > 0 || undefined}
            data-more-left={scroll > 1 || undefined}
            data-more-right={
                (overflow > 0 && scroll < overflow - 1) || undefined
            }
            onScroll={(e) => setScroll(e.currentTarget.scrollLeft)}
            style={
                {
                    "--tag-shift": `-${overflow}px`,
                    "--tag-glide": `${Math.min(3800, Math.max(1200, overflow * 21))}ms`,
                    "--tag-back": `${Math.min(900, Math.max(450, overflow * 5))}ms`,
                } as React.CSSProperties
            }
        >
            <div ref={inner} className="tag-strip-track">
                {tags.map((tag) => (
                    <span key={tag} className={TAG_PILL}>
                        {tag}
                    </span>
                ))}
            </div>
        </div>
    );
};

/* fills whatever room the card has left with whole lines, ending in "…",
   so a short title leaves more of the description rather than empty space */
const FittedText = ({ text }: { text?: string }) => {
    const box = useRef<HTMLDivElement>(null);
    const para = useRef<HTMLParagraphElement>(null);
    const [lines, setLines] = useState(4);

    useLayoutEffect(() => {
        const el = box.current;
        const p = para.current;
        if (!el || !p) return;
        const fit = () => {
            const lh = parseFloat(getComputedStyle(p).lineHeight) || 20;
            setLines(Math.max(3, Math.floor(el.clientHeight / lh)));
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={box} className="mt-3.5 min-h-[3lh] flex-1 overflow-hidden">
            <p
                ref={para}
                className="overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical]"
                style={{ WebkitLineClamp: lines }}
            >
                {text}
            </p>
        </div>
    );
};

const OrgCard = ({ organization }: { organization: Partial<Organization> }) => {
    const [imgLoaded, setImgLoaded] = useState(false);

    const user: UserContextType = useContext(UserContext);
    const memberCount =
        organization.member_count ?? organization.memberships?.length ?? 0;

    return (
        <article className="relative flex h-full flex-col transition-transform duration-400 ease-[cubic-bezier(0.3,0.9,0.3,1)] sm:sm:hover:translate-y-[-5px]">
            <div className="mt-10"></div>
            <div className="relative flex flex-1 flex-col rounded-2xl overflow-visible">
                <div
                    className="absolute top-0 left-0 w-full opacity-[0.2] h-full bg-cover bg-center z-0"
                    style={{
                        backgroundImage: `url(${PUBLIC_URL}/textures/org_card.png)`,
                        filter: "blur(50px)",
                    }}
                />
                <Link
                    to={`/${organization.url}`}
                    style={{
                        textDecoration: "none",
                        color: "inherit",
                        display: "flex",
                    }}
                    className="
    group
    relative
    flex-1
    rounded-3xl
    cursor-pointer
    min-h-[445px]
    flex flex-col
    overflow-visible
    p-6
    transition-colors
    bg-layer-1
    shadow-prominent
    sm:sm:hover:bg-layer-2
    justify-start
  "
                >
                    <div
                        style={{
                            background:
                                "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                            width: "150px",
                            height: "1px",
                            position: "absolute",
                            bottom: "0px",
                            right: "65px",
                            opacity: 0.25,
                        }}
                    ></div>

                    <div
                        style={{
                            background:
                                "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                            width: "250px",
                            height: "1px",
                            position: "absolute",
                            top: "0px",
                            opacity: 0.5,
                        }}
                    ></div>

                    <div className="w-full flex flex-col">
                        <div className="relative top-[-45px] mb-[-12px]">
                            <div
                                className="w-[120px] h-[120px] rounded-[20px] absolute z-10"
                                style={{
                                    boxShadow:
                                        "inset 0 0 5px 1px rgba(255, 255, 255, 0.3)",
                                }}
                            ></div>

                            {user.signed_in && (
                                <span
                                    className={"absolute right-0 top-12"}
                                    aria-label={`${memberCount} members`}
                                >
                                    <MeetingChip
                                        icon="bx-group"
                                        iconClass="text-typography-2"
                                        label={String(memberCount)}
                                    />
                                </span>
                            )}

                            {/* Background avatar with blur effect */}
                            <Avatar
                                src={organization.picture || ""}
                                style={{
                                    display: imgLoaded ? "block" : "none",
                                    width: "120px",
                                    height: "120px",
                                    borderRadius: "20px",
                                    position: "absolute",
                                    opacity: 0.25,
                                    objectFit: "cover",
                                    filter: "blur(20px)",
                                }}
                            ></Avatar>

                            {!imgLoaded && organization.picture && (
                                <Skeleton className="absolute z-20 h-[120px] w-[120px] rounded-[20px]" />
                            )}

                            {/* Main avatar with text fallback */}
                            <div
                                className="w-[120px] h-[120px] rounded-[20px] absolute"
                                style={{ backgroundColor: "var(--bg-main)" }}
                            ></div>

                            <Avatar
                                onLoad={() => setImgLoaded(true)}
                                src={organization.picture || ""}
                                style={{
                                    transition: "opacity 0.3s ease",
                                    opacity:
                                        imgLoaded || !organization.picture
                                            ? "100%"
                                            : "0%",
                                    width: "120px",
                                    height: "120px",
                                    borderRadius: "20px",
                                    objectFit: "cover",
                                    backgroundColor: "var(--layer-secondary)",
                                    color: "var(--text-primary)",
                                }}
                                alt={`${organization.name}`}
                            >
                                <div className="as-h1 text-7xl font-light">
                                    {organization.name?.charAt(0).toUpperCase()}
                                </div>
                            </Avatar>
                        </div>

                        {/* at the heading's usual 1.0 leading, clamping clips descenders */}
                        <h3 className="max-w-[90%] line-clamp-3 leading-[1.2]">
                            {organization.name}
                        </h3>
                    </div>
                    {!!organization.tags?.length && (
                        <TagStrip tags={organization.tags} />
                    )}

                    <FittedText text={organization.purpose} />

                    <div className={"mt-auto flex flex-wrap gap-1.5 pt-4"}>
                        {organization.commitment_level && (
                            <MeetingChip
                                icon="bx-bar-chart-alt-2"
                                iconClass="text-blue"
                                label={
                                    organization.commitment_level === "NONE"
                                        ? "No Commitment"
                                        : `${organization.commitment_level.charAt(0)}${organization.commitment_level.slice(1).toLowerCase()} Commitment`
                                }
                            />
                        )}
                        <MeetingChip
                            icon="bx-calendar"
                            iconClass="text-yellow"
                            label={
                                organization.meeting_days?.length
                                    ? sortWeekdays(organization.meeting_days)
                                          .map((day: string) => dayLetters[day])
                                          .join(" · ")
                                    : "No Set Days"
                            }
                            fullLabel={
                                organization.meeting_days?.length
                                    ? `Meets ${sortWeekdays(
                                          organization.meeting_days,
                                      )
                                          .map((d) =>
                                              capitalizeWords(d.toLowerCase()),
                                          )
                                          .join(", ")}`
                                    : "No set meeting days"
                            }
                        />
                    </div>
                </Link>
            </div>
        </article>
    );
};

export default OrgCard;
