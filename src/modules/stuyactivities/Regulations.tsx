import React from "react";
import usePageMeta from "../../utils/usePageMeta";
import RegulationsContent, { SECTIONS } from "./RegulationsContent";

const Regulations = () => {
    usePageMeta(
        "StuySU Clubs & Pubs Regulations - Epsilon",
        "Official regulations for clubs at Stuyvesant High School, including guidelines for meetings, funding, and room usage.",
    );

    return (
        <div className={"p-10 max-sm:mb-32"}>
            <div
                className={
                    "flex sm:justify-center items-center w-full h-48 sm:h-96"
                }
            >
                <h1
                    className={
                        "w-2/3 bg-blend-color-dodge sm:text-8xl text-4xl sm:text-center font-light"
                    }
                >
                    Clubs & Pubs
                    <br />
                    Regulations
                </h1>
            </div>
            <div className={"flex flex-row sm:mx-5 justify-center"}>
                <div className={"w-1/4 sticky top-20 h-96 sm:block hidden"}>
                    <h4 className={"mb-3"}>Table of Contents</h4>
                    {/* 24px tall links, for touch */}
                    <ul
                        className={"space-y-1 [&_a]:inline-block [&_a]:min-h-6"}
                    >
                        {SECTIONS.map((section) => (
                            <li key={section.id}>
                                <p>
                                    <a href={`#${section.id}`}>
                                        {section.title}
                                    </a>
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
                <div
                    className={
                        "w-full sm:w-3/4 max-w-3xl pl-0 sm:pl-7 md:pl-14"
                    }
                >
                    <RegulationsContent />
                </div>
            </div>
        </div>
    );
};

export default Regulations;
