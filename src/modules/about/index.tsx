import React, {
    ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { PUBLIC_URL } from "../../config/constants";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import usePageMeta from "../../utils/usePageMeta";

const DISPLAY = 10000;
const FADE = 2500;

const fadeVariants: Variants = {
    initial: { opacity: 0, filter: "blur(20px)" },
    animate: {
        opacity: 1,
        filter: "blur(0px)",
        transition: { duration: FADE / 1000, ease: [0.22, 1, 0.36, 1] },
    },
    exit: {
        opacity: 0,
        filter: "blur(20px)",
        transition: { duration: FADE / 1000, ease: [0.22, 1, 0.36, 1] },
    },
};

const Credit = ({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) => {
    return (
        <div className={"max-w-3xl w-full mt-16"}>
            <div className={"relative flex flex-col items-center pb-12"}>
                <div
                    className={"bg-[#000000] relative z-10 w-fit p-3 uppercase"}
                >
                    <p
                        style={{
                            fontFamily: `'neue-haas-grotesk-display', sans-serif`,
                        }}
                        className={"text-white/60"}
                    >
                        {title}
                    </p>
                </div>

                <motion.div
                    className="z-0 relative bottom-6 w-full h-px bg-neutral-800"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 6, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: "center" }}
                />
            </div>
            <div className={"mt-3 flex flex-col items-center gap-5"}>
                {children}
            </div>
        </div>
    );
};

const MemberGroup = ({ role, names }: { role: string; names: string[] }) => {
    return (
        <div className={"flex sm:flex-row gap-5 items-start mb-3 flex-col"}>
            <p
                style={{
                    fontFamily: `'neue-haas-grotesk-display', sans-serif`,
                }}
                className={
                    "text-white/60 w-80 sm:text-right text-center uppercase relative top-2 mb-3"
                }
            >
                {role}
            </p>
            <div
                className={"flex flex-col w-80 text-center sm:text-left mt-1.5"}
            >
                {names.map((name) => (
                    <h2
                        key={name}
                        className={"-mt-3 text-white/75 relative top-0.5"}
                    >
                        {name}
                    </h2>
                ))}
            </div>
        </div>
    );
};

type CreditData = {
    title: string;
    groups: { role: string; names: string[] }[];
};

function renderCredit(data: CreditData) {
    return (
        <Credit title={data.title}>
            {data.groups.map((g, i) => (
                <MemberGroup key={i} role={g.role} names={g.names} />
            ))}
        </Credit>
    );
}

const Index = () => {
    usePageMeta("About - Epsilon", "One Site, One School, For Everyone.");

    const [stage, setStage] = useState<
        "idle" | "video" | "tagline" | "credit" | "idle"
    >("idle");
    const [creditIdx, setCreditIdx] = useState(0);
    const [hasVideoEnded, setHasVideoEnded] = useState(false);
    const [runId, setRunId] = useState(0);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const fadeRef = useRef<ReturnType<typeof setInterval>>(undefined);

    useEffect(() => {
        audioRef.current = new Audio(`${PUBLIC_URL}/media/about_music.mp3`);
        audioRef.current.preload = "auto";
        audioRef.current.volume = 1;
        return () => {
            clearInterval(fadeRef.current);
            audioRef.current?.pause();
            audioRef.current = null;
        };
    }, []);

    const credits: CreditData[] = useMemo(
        () => [
            {
                title: "SU I.T. department, 2026-2027",
                groups: [
                    {
                        role: "director of I.T.",
                        names: ["Nathaniel Moy"],
                    },
                    {
                        role: "programming",
                        names: ["Mekot Sarder, Hana Fathony, Ryan Bergman"],
                    },
                    { role: "management", names: ["Nathan Lai"] },
                ],
            },
            {
                title: "SU I.T. department, 2025-2026",
                groups: [
                    {
                        role: "operations director",
                        names: ["Nathaniel Moy"],
                    },
                    {
                        role: "director of I.T.",
                        names: ["Rahul Deb"],
                    },
                    {
                        role: "programming",
                        names: ["Dominic Okoye", "Peter Predolac"],
                    },
                    { role: "management", names: ["Nathan Lai"] },
                ],
            },
            {
                title: "the original epsilon team, 2024-2025",
                groups: [
                    {
                        role: "lead design engineer",
                        names: ["Will Zhang"],
                    },
                    {
                        role: "programming",
                        names: ["David Chen", "Rahul Deb", "Randy Sim"],
                    },
                    { role: "management", names: ["Nathaniel Moy"] },
                ],
            },
            {
                title: "SU I.T. department, 2023-2024",
                groups: [
                    { role: "directors", names: ["Randy Sim", "David Chen"] },
                    {
                        role: "programming",
                        names: [
                            "Tony Chen",
                            "Rahul Deb",
                            "Richard Wan",
                            "Adam Choi",
                        ],
                    },
                ],
            },
            {
                title: "SU I.T. department, 2022-2023",
                groups: [
                    { role: "directors", names: ["Ben Pan", "Frank Wong"] },
                    {
                        role: "assistant director",
                        names: ["William Vongphanith"],
                    },
                    { role: "Programming", names: ["David Chen", "Randy Sim"] },
                ],
            },
            {
                title: "THE STUYACTIVITIES 2.0 TEAM, 2020-2021",
                groups: [
                    {
                        role: "STUDENT UNION PRESIDENT",
                        names: ["Julian Giordano"],
                    },
                    {
                        role: "STUDENT UNION VICE PRESIDENT",
                        names: ["Shivali Korgaonkar"],
                    },
                    {
                        role: "STUDENT UNION executives",
                        names: [
                            "Aaron Wang",
                            "Theo Kubovy-Weiss",
                            "Neve Diaz-Carr",
                        ],
                    },
                    {
                        role: "Programming",
                        names: ["Abir Taheer", "Victor Veytsman", "Ethan Shan"],
                    },
                ],
            },
            {
                title: "THE ORIGINAL STUYACTIVITIES TEAM, 2018-2019",
                groups: [
                    {
                        role: "STUDENT UNION PRESIDENT",
                        names: ["William Wang"],
                    },
                    {
                        role: "STUDENT UNION VICE PRESIDENT",
                        names: ["Vishwaa Sofat"],
                    },
                    {
                        role: "STUDENT UNION executives",
                        names: [
                            "Elizabeth Avakov",
                            "Gordon Ebanks",
                            "Joshua Weiner, SLT",
                        ],
                    },
                    {
                        role: "Programming",
                        names: [
                            "Gilvir Gill",
                            "Ivan Galakhov",
                            "Alwin Peng",
                            "Jesse Hall",
                            "Abir Taheer",
                        ],
                    },
                ],
            },
        ],
        [],
    );

    const finishRun = useCallback(() => {
        const audio = audioRef.current;
        if (audio) {
            let c = 0;
            clearInterval(fadeRef.current);
            fadeRef.current = setInterval(() => {
                c++;
                audio.volume = Math.max(0, audio.volume - 0.05);
                if (c >= 20) {
                    clearInterval(fadeRef.current);
                    audio.pause();
                    audio.currentTime = 0;
                    audio.volume = 1;
                }
            }, 100);
        }
        setStage("idle");
    }, []);

    useEffect(() => {
        if (stage !== "tagline") return;
        const t = setTimeout(() => {
            setStage("credit");
            setCreditIdx(0);
        }, DISPLAY);
        return () => clearTimeout(t);
    }, [stage]);

    useEffect(() => {
        if (stage !== "credit") return;
        const t = setTimeout(() => {
            if (creditIdx < credits.length - 1) setCreditIdx((i) => i + 1);
            else finishRun();
        }, DISPLAY);
        return () => clearTimeout(t);
    }, [stage, creditIdx, credits.length, finishRun]);

    useEffect(() => {
        if (!hasVideoEnded) return;
        const t = setTimeout(() => setStage("tagline"), 500);
        return () => clearTimeout(t);
    }, [hasVideoEnded]);

    async function handleStart() {
        setCreditIdx(0);
        setHasVideoEnded(false);
        setRunId((n) => n + 1); // force fresh mount so it starts from 0
        setStage("video");

        try {
            if (audioRef.current) {
                // a replay during the last run's fade starts at full volume
                clearInterval(fadeRef.current);
                audioRef.current.volume = 1;
                audioRef.current.currentTime = 0;
                await audioRef.current.play();
            }
        } catch {}

        try {
            if (videoRef.current) await videoRef.current.play();
        } catch {}
    }

    return (
        <div className="pb-0">
            <h1 className="sr-only">About Epsilon</h1>

            <section className="scheme-light:invert z-30 inset-0 fixed bg-[#000000] flex items-center justify-center">
                <AnimatePresence mode="wait">
                    {stage === "idle" && (
                        <motion.button
                            key={`idle-${runId}`}
                            className="flex flex-col items-center justify-center h-24 w-64 gap-6 rounded-lg focus:outline-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            onClick={handleStart}
                            variants={fadeVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            aria-label="Play"
                        >
                            <i className="text-white/60 bx bx-play text-5xl relative left-0.5 transition sm:hover:opacity-50 " />
                            <p className={"text-white/60"}>
                                Learn about the makers of Epsilon.
                            </p>
                        </motion.button>
                    )}

                    {stage === "video" && (
                        <motion.div
                            key={`video-${runId}`}
                            className="w-full h-full"
                            variants={fadeVariants}
                            initial={{ opacity: 1, filter: "blur(0px)" }}
                            animate={{ opacity: 1, filter: "blur(0px)" }}
                            exit="exit"
                        >
                            <video
                                ref={videoRef}
                                className="max-sm:scale-150 sm:object-cover w-full h-full"
                                src={`${PUBLIC_URL}/media/about_intro.mp4`}
                                autoPlay
                                muted
                                playsInline
                                controls={false}
                                onEnded={() => setHasVideoEnded(true)}
                                poster="data:image/gif;base64,R0lGODlhAQABAAAAACw="
                            />
                        </motion.div>
                    )}

                    {stage === "tagline" && (
                        <motion.div
                            key={`tagline-${runId}`}
                            className="max-w-2xl w-full m-3"
                            variants={fadeVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                        >
                            <img
                                alt="One Site, One School, For Everyone."
                                src={`${PUBLIC_URL}/taglines/about.png`}
                                className="w-full object-contain mx-auto mb-6"
                            />
                            <p className={"text-center text-white/70"}>
                                Epsilon is a project carried through each
                                generation of Stuyvesant students. It's based on
                                the philosophy that "we honor those who walked
                                so we could run, and we run so our children
                                soar."
                            </p>
                        </motion.div>
                    )}

                    {stage === "credit" && (
                        <motion.div
                            key={`credit-${runId}-${creditIdx}`}
                            className="w-full max-w-4xl"
                            variants={fadeVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                        >
                            <div className="flex items-center justify-center">
                                <div className="max-w-2xl">
                                    {renderCredit(credits[creditIdx])}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </section>
        </div>
    );
};

export default Index;
