import { PUBLIC_URL } from "../config/constants";
import Loading from "../components/ui/content/Loading";
import UserContext from "../contexts/UserContext";

import { Route, Routes, useLocation } from "react-router-dom";
import React, { lazy, Suspense, useContext, useEffect } from "react";

// Pages
import Index from "./home";
import NavBar from "../components/ui/navigation/NavBar";
import SubNavBar from "../components/ui/navigation/SubNavBar";
import { ThemeContext } from "../contexts/ThemeProvider";
import {
    isApplyPath,
    isOpportunitiesPath,
    isStuyActivitiesPath,
} from "../config/routes";
import RouteErrorBoundary from "../components/RouteErrorBoundary";

// the footer gives the year in Roman numerals
const toRoman = (n: number) =>
    (
        [
            [1000, "M"],
            [900, "CM"],
            [500, "D"],
            [400, "CD"],
            [100, "C"],
            [90, "XC"],
            [50, "L"],
            [40, "XL"],
            [10, "X"],
            [9, "IX"],
            [5, "V"],
            [4, "IV"],
            [1, "I"],
        ] as const
    ).reduce((out, [value, numeral]) => {
        for (; n >= value; n -= value) out += numeral;
        return out;
    }, "");

const FULL_BLEED = [
    "/",
    "/vote",
    "/about",
    "/arista-landing",
    "/opportunities",
    "/apply",
];

const CalendarIndex = lazy(() => import("./calendar"));
const AboutIndex = lazy(() => import("./about"));
const Regulations = lazy(() => import("./stuyactivities/Regulations"));
const Support = lazy(() => import("./stuyactivities/Support"));
const Arista = lazy(() => import("./arista"));
const ApplyRouter = lazy(() => import("./applications"));
const Catalog = lazy(() => import("./stuyactivities/Catalog"));
const Vote = lazy(() => import("./voting/index"));
const CommsSettings = lazy(() => import("./user/./CommsSettings"));
const UserPreferences = lazy(() => import("./user/./UserPreferences"));
const Profile = lazy(() => import("./user/Profile"));
const Create = lazy(() => import("./stuyactivities/CharterForm"));
const Charter = lazy(() => import("./stuyactivities/CharterLanding"));
const Invites = lazy(() => import("./stuyactivities/Invites"));
const Archives = lazy(() => import("./stuyactivities/Archives"));
const OrgRouter = lazy(() => import("./stuyactivities/orgs"));
const AdminRouter = lazy(() => import("./stuyactivities/admin"));
const OpportunitiesRouter = lazy(() => import("./opportunities"));

/* loaded while idle so the first visit to these pages doesn't wait */
const warmPages = () => {
    for (const load of [
        () => import("./stuyactivities/Catalog"),
        () => import("./stuyactivities/orgs"),
        () => import("./opportunities"),
    ])
        load().catch(() => {});
};

const Pages = () => {
    const location = useLocation();
    const user: UserContextType = useContext(UserContext);

    const theme = useContext(ThemeContext);
    const wordmarkSrc =
        theme.effectiveMode === "dark"
            ? `${PUBLIC_URL}/wordmark.svg`
            : `${PUBLIC_URL}/wordmark_light.svg`;

    useEffect(() => {
        if (!user.signed_in) return;
        const idle =
            window.requestIdleCallback ?? ((fn) => setTimeout(fn, 2000));
        idle(warmPages);
    }, [user.signed_in]);

    return (
        <div className="bg-bg min-h-dvh">
            {/* focuses the page itself; a hash link would count as navigation */}
            <a
                href="#main-content"
                onClick={(event) => {
                    event.preventDefault();
                    document.getElementById("main-content")?.focus();
                }}
                className="fixed left-4 top-4 z-10001 rounded-lg bg-bg px-4 py-2 text-typography-1 no-underline shadow-prominent not-focus:sr-only"
            >
                Skip to content
            </a>
            <Suspense fallback={<Loading />}>
                {!(!user.signed_in && location.pathname === "/") && (
                    <header
                        className={
                            isStuyActivitiesPath(location.pathname) ||
                            isOpportunitiesPath(location.pathname) ||
                            isApplyPath(location.pathname)
                                ? "phone-sticky max-sm:z-1000"
                                : undefined
                        }
                    >
                        <div
                            className={
                                "max-sm:w-full sm:relative bg-blurDark fixed z-50 bottom-0 max-sm:backdrop-blur-2xl max-sm:border-t border-divider"
                            }
                        >
                            <NavBar />
                        </div>
                        <div className={"max-sm:min-h-8"}>
                            <SubNavBar />
                        </div>
                    </header>
                )}
                {/* app pages share one centered frame; these art-led pages span the window */}
                <main
                    id="main-content"
                    tabIndex={-1}
                    className={`min-h-[calc(100dvh-20rem)] outline-hidden ${
                        FULL_BLEED.includes(
                            location.pathname.replace(/\/$/, "") || "/",
                        )
                            ? ""
                            : "frame"
                    }`}
                >
                    {/* only the page waits on a lazy load; the header and footer stay */}
                    <RouteErrorBoundary resetKey={location.pathname}>
                        <Suspense fallback={<Loading />}>
                            <Routes>
                                <Route path={"/"} Component={Index} />
                                <Route
                                    path={"/arista-landing"}
                                    Component={Arista}
                                />
                                <Route
                                    path={"/stuyactivities"}
                                    Component={Catalog}
                                />
                                <Route
                                    path={"/communications"}
                                    Component={CommsSettings}
                                />
                                <Route
                                    path={"/preferences"}
                                    Component={UserPreferences}
                                />
                                <Route path={"/profile"} Component={Profile} />
                                <Route path={"/create"} Component={Create} />
                                <Route path={"/charter"} Component={Charter} />
                                <Route path={"/invites"} Component={Invites} />
                                <Route path={"/vote"} Component={Vote} />
                                <Route path={"/about"} Component={AboutIndex} />
                                <Route
                                    path={"/meetings"}
                                    Component={CalendarIndex}
                                />
                                <Route
                                    path={"/rules"}
                                    Component={Regulations}
                                />
                                <Route
                                    path={"/archives"}
                                    Component={Archives}
                                />
                                <Route
                                    path={"/activities-support"}
                                    Component={Support}
                                />
                                <Route
                                    path={"/stuyactivities/admin/*"}
                                    element={<AdminRouter area="clubs" />}
                                />
                                <Route
                                    path={"/admin/*"}
                                    element={<AdminRouter area="site" />}
                                />
                                <Route
                                    path={"/opportunities/*"}
                                    Component={OpportunitiesRouter}
                                />
                                <Route
                                    path={"/apply/*"}
                                    Component={ApplyRouter}
                                />
                                <Route
                                    path={"/:orgUrl/*"}
                                    Component={OrgRouter}
                                />
                            </Routes>
                        </Suspense>
                    </RouteErrorBoundary>
                </main>
                {user.signed_in && (
                    <footer
                        className={
                            "w-full h-36 bg-layer-1 py-10 px-frame max-sm:p-6 flex justify-between items-center mt-20 max-sm:pb-48 max-sm:flex-col gap-2"
                        }
                    >
                        <div className="w-72 flex max-sm:justify-center">
                            <img
                                src={wordmarkSrc}
                                className={
                                    "w-36 max-sm:w-28 relative bottom-0.5"
                                }
                                alt={"Epsilon"}
                            ></img>
                        </div>
                        <div
                            className={
                                "flex items-center justify-center gap-5 w-72"
                            }
                        >
                            <p className={"sm:hover:opacity-75"}>
                                <a
                                    href={"https://github.com/stuysu/epsilon/"}
                                    className={
                                        "touch-target no-underline text-typography-2"
                                    }
                                >
                                    Source
                                </a>
                            </p>
                            <p className={"sm:hover:opacity-75"}>
                                <a
                                    href={"https://stuysu.org/"}
                                    className={
                                        "touch-target no-underline text-typography-2"
                                    }
                                >
                                    StuySU
                                </a>
                            </p>
                            <p className={"sm:hover:opacity-75"}>
                                <a
                                    className={
                                        "touch-target no-underline text-typography-2"
                                    }
                                    href={
                                        "https://www.figma.com/design/WfaOkjsU63VjVD1sdmSTXu/Epsilon-Design-File-Revision-1?node-id=0-1&t=xuEKneeUJMZXyrt1-1"
                                    }
                                >
                                    Design
                                </a>
                            </p>
                            <p className={"sm:hover:opacity-75"}>
                                <a
                                    className={
                                        "touch-target no-underline text-typography-2"
                                    }
                                    href={
                                        "https://github.com/willpill/Epsilon-Press-Kit/archive/refs/heads/main.zip"
                                    }
                                >
                                    Press Kit
                                </a>
                            </p>
                        </div>
                        <p
                            className={
                                "w-72 text-right text-typography-2 max-sm:text-center"
                            }
                        >
                            {toRoman(new Date().getFullYear())}
                        </p>
                    </footer>
                )}
            </Suspense>
        </div>
    );
};

export default Pages;
