import React, { useEffect, useRef, useState } from "react";
import { PUBLIC_URL } from "../../config/constants";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Divider from "../../components/ui/Divider";
import usePageMeta from "../../utils/usePageMeta";
import RegulationsDialog from "./RegulationsDialog";

const ACTION_CLASS =
    "text text-accent text-left cursor-pointer rounded-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1";
const ACTION_ICON = "bx bx-chevron-right bx-md relative top-[10px]";

const CharterLanding = () => {
    usePageMeta(
        "Charter an Activity - Epsilon",
        "Start your own club at Stuyvesant High School with our online application.",
    );

    const navigate = useNavigate();
    const title = "Apply for a StuyActivities Charter";
    const [isImgLoaded, isIsImgLoaded] = useState(false);
    const [readingRules, setReadingRules] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const startRef = useRef<HTMLButtonElement>(null);

    // the button that opened the popup is gone, so focus moves to the next step
    // once the popup has finished closing
    useEffect(() => {
        if (!agreed) return;
        const timer = setTimeout(() => startRef.current?.focus(), 300);
        return () => clearTimeout(timer);
    }, [agreed]);

    return (
        <div>
            <div className={"relative lg:bottom-32 z-20 pointer-events-none"}>
                <img
                    alt=""
                    src={`${PUBLIC_URL}/textures/charter.png`}
                    className="w-full drop-shadow-2xl"
                    onLoad={() => isIsImgLoaded(true)}
                    style={{ display: isImgLoaded ? "block" : "none" }}
                />
                {isImgLoaded && (
                    <>
                        <div
                            className={
                                "flex justify-center items-center w-full h-full absolute top-0 left-0"
                            }
                        >
                            <h1 className="max-sm:pt-4 max-lg:mt-14 w-5/6 sm:w-2/3 relative bottom-12 text-white/75 md:text-8xl text-4xl text-center max-w-4xl max-sm:leading-9 font-light">
                                {title.split(" ").map((word, i) => (
                                    <motion.span
                                        key={i}
                                        className="inline-block lg:mx-2 mx-1"
                                        initial={{
                                            opacity: 0,
                                            filter: "blur(20px)",
                                            y: 20,
                                        }}
                                        animate={{
                                            opacity: 1,
                                            filter: "blur(0px)",
                                            y: 0,
                                        }}
                                        transition={{
                                            duration: 1,
                                            delay: i * 0.1,
                                            ease: [0, 0, 0, 1],
                                        }}
                                    >
                                        {word}
                                    </motion.span>
                                ))}
                            </h1>
                        </div>
                    </>
                )}
            </div>
            {isImgLoaded && (
                <>
                    <div
                        className={
                            "lg:flex-row flex-col flex lg:justify-center items-start w-full h-128 gap-20 xl:px-48 lg:px-16 px-4 relative lg:bottom-72 max-sm:mb-[800px]"
                        }
                    >
                        <div
                            className={
                                "relative p-10 max-lg:h-fit w-full h-full flex flex-col items-start justify-start bg-layer-1 rounded-3xl shadow-prominent"
                            }
                        >
                            <div
                                style={{
                                    background:
                                        "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                                    width: "10vw",
                                    height: "1px",
                                    position: "absolute",
                                    bottom: "0px",
                                    right: "65px",
                                    opacity: 0.5,
                                    zIndex: 35,
                                }}
                            ></div>
                            <div
                                style={{
                                    background:
                                        "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                                    width: "20vw",
                                    height: "1px",
                                    position: "absolute",
                                    top: "0px",
                                    opacity: 0.75,
                                    zIndex: 35,
                                }}
                            ></div>

                            <div className={"relative min-h-28 max-w-72"}>
                                <div
                                    className={
                                        "as-h1 absolute bottom-28 font-bold text-6xl text-beige"
                                    }
                                >
                                    1
                                </div>
                                <h2
                                    className={
                                        "as-h1 font-['instrument-serif'] font-normal text-beige"
                                    }
                                >
                                    Submit Your Charter Application Online
                                </h2>
                            </div>
                            <p>
                                Prior to initiating the chartering process, you
                                must review the Clubs & Pubs Regulations. These
                                regulations are binding upon all activities and
                                must be adhered to without exception. It is your
                                responsibility to offer comprehensive and
                                truthful responses.
                                <br />
                                <br />
                                Have questions? Check the{" "}
                                <Link to="/activities-support">
                                    StuyActivities FAQ
                                </Link>
                                .
                            </p>
                            <div className={"py-3 w-full"}>
                                <Divider />
                            </div>
                            {/* one action at a time: read the rules, then start */}
                            {agreed ? (
                                <>
                                    <p className="flex items-center gap-2">
                                        <i
                                            className="bx bx-check-circle text-lg text-accent"
                                            aria-hidden="true"
                                        />
                                        You confirmed the Clubs & Pubs
                                        Regulations.
                                    </p>
                                    <button
                                        ref={startRef}
                                        type="button"
                                        onClick={() => navigate("/create")}
                                        className={ACTION_CLASS}
                                    >
                                        Start Application
                                        <i className={ACTION_ICON} />
                                    </button>
                                </>
                            ) : (
                                <>
                                    <p>
                                        Read the Clubs & Pubs Regulations and
                                        confirm at the end to start your
                                        application.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setReadingRules(true)}
                                        className={ACTION_CLASS}
                                    >
                                        Read the Regulations
                                        <i className={ACTION_ICON} />
                                    </button>
                                </>
                            )}
                            <RegulationsDialog
                                open={readingRules}
                                onClose={() => setReadingRules(false)}
                                onConfirm={() => {
                                    setAgreed(true);
                                    setReadingRules(false);
                                }}
                            />
                        </div>
                        <div
                            className={
                                "z-10 relative p-10 max-lg:h-fit w-full h-full flex flex-col items-start justify-start bg-layer-1 rounded-3xl shadow-prominent"
                            }
                        >
                            <div
                                style={{
                                    background:
                                        "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                                    width: "8vw",
                                    height: "1px",
                                    position: "absolute",
                                    bottom: "0px",
                                    right: "65px",
                                    opacity: 0.5,
                                    zIndex: 100,
                                }}
                            ></div>
                            <div
                                style={{
                                    background:
                                        "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                                    width: "10vw",
                                    height: "1px",
                                    position: "absolute",
                                    top: "0px",
                                    opacity: 0.75,
                                }}
                            ></div>
                            <div className={"relative min-h-28 max-w-72"}>
                                <h2
                                    className={
                                        "as-h1 font-['instrument-serif'] font-normal text-beige"
                                    }
                                >
                                    Get Approved Quickly and Listed on Epsilon!
                                </h2>
                                <div
                                    className={
                                        "as-h1 absolute bottom-28 font-bold text-6xl text-beige"
                                    }
                                >
                                    2
                                </div>
                            </div>
                            <p>
                                Upon the successful submission of your charter,
                                please be advised that the SU Clubs & Pubs
                                Administration requires a review period of up to
                                two weeks to thoroughly assess your submission.
                                The review process is contingent upon the
                                regulatory compliance of the information
                                provided. Issues found during this review will
                                need to be addressed before your charter can
                                proceed. Assuming all criteria are met, the SU
                                Administration will grant approval for your
                                Activity. Once approved, your Activity will be
                                listed in the Epsilon StuyActivities Catalog, at
                                which point you may begin the process of
                                enrolling members and scheduling meetings.
                            </p>
                        </div>
                        <div
                            className={
                                "sm:hidden relative p-20 pointer-events-none"
                            }
                        ></div>
                    </div>
                </>
            )}
        </div>
    );
};

export default CharterLanding;
