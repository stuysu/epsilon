import { Link } from "react-router-dom";
import { useState } from "react";
import { useAnonymity } from "../AnonymityContext";
import { caption, focus } from "./common";
async function sha256(value: string) {
    const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(value),
    );
    return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}
// walks through the hash with the student's own values, like the old site
function HowGenerated({ publicId, id }: { publicId: string; id: string }) {
    const { secret } = useAnonymity();
    const [hash, setHash] = useState("");
    const [showSecret, setShowSecret] = useState(false);
    const step =
        "rounded-lg bg-layer-2 p-3 font-mono text-xs break-all text-typography-1";
    return (
        <details
            className={`${caption} mt-5 text-left`}
            onToggle={(event) => {
                if (
                    (event.target as HTMLDetailsElement).open &&
                    secret &&
                    !hash
                )
                    void sha256(publicId + secret).then(setHash);
            }}
        >
            <summary
                className={`cursor-pointer text-center text-beige underline underline-offset-4 ${focus}`}
            >
                How was this ID generated?
            </summary>
            <ol className="mt-4 list-decimal space-y-4 pl-5">
                <li>
                    <p className="mb-2">This application's ID:</p>
                    <p className={step}>{publicId}</p>
                </li>
                <li>
                    <p className="mb-2">
                        Your Anonymity Secret, kept in your Google Drive and
                        never sent to Epsilon:
                    </p>
                    <p className={step}>
                        {showSecret ? secret : "•".repeat(16)}{" "}
                        <button
                            type="button"
                            className={`ml-2 font-sans text-beige underline ${focus}`}
                            onClick={() => setShowSecret((value) => !value)}
                        >
                            {showSecret ? "Hide" : "Show"}
                        </button>
                    </p>
                </li>
                <li>
                    <p className="mb-2">
                        Join them and run SHA-256 on the result:
                    </p>
                    <p className={step}>{hash || "Calculating…"}</p>
                </li>
                <li>
                    <p className="mb-2">
                        Keep the first 8 characters, in capitals:
                    </p>
                    <p className={step}>{id}</p>
                </li>
            </ol>
            <p className="mt-4">
                Anyone with your secret could work out your IDs, so never share
                it. <Link to="/apply/disclosures">Learn more</Link>.
            </p>
        </details>
    );
}
export default function AnonymityIdBox({
    id,
    publicId,
    title,
    onCopy,
    copyRef,
}: {
    id: string;
    publicId: string;
    title: string;
    onCopy?: () => void;
    copyRef?: React.Ref<HTMLButtonElement>;
}) {
    const [feedback, setFeedback] = useState("");
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(id);
            setFeedback("Anonymity ID copied.");
        } catch {
            setFeedback(
                "Copy failed. Select and copy your Anonymity ID manually.",
            );
        }
        // they will still type it in, so the application counts as started
        onCopy?.();
    };
    return (
        <div className="rounded-[10px] apply-line border px-4 py-8 text-center sm:p-10">
            <p className="mb-2.5 text-xl font-bold leading-[0.95] text-beige">
                Your Anonymity ID
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
                <span className="select-all font-mono text-[36px] leading-[0.95] text-beige sm:text-[48px]">
                    {/* read one character at a time, since it's typed in by hand */}
                    <span className="sr-only">{id.split("").join(" ")}</span>
                    {id.split("").map((char, index) => (
                        <span
                            key={index}
                            aria-hidden="true"
                            // digits brighter, so they read apart from letters
                            className={
                                /\d/.test(char) ? "text-typography-1" : ""
                            }
                        >
                            {char}
                        </span>
                    ))}
                </span>
                <button
                    ref={copyRef}
                    type="button"
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded px-2 text-base font-bold text-beige ${focus}`}
                    aria-label="Copy Anonymity ID"
                    onClick={() => void copy()}
                >
                    <i className="bx bx-copy text-[32px]" aria-hidden="true" />
                    Copy
                </button>
            </div>
            <p className={`${caption} mt-4`}>
                This ID only works for {title}. Don’t use it on any other
                application. IDs use only 0–9 and A–F, so there’s no letter O.
            </p>
            <p aria-live="polite" className={`${caption} mt-2`}>
                {feedback}
            </p>
            <HowGenerated publicId={publicId} id={id} />
        </div>
    );
}
