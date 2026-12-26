import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import usePageMeta from "../../../utils/usePageMeta";
import { button, display, focus } from "../components/common";
const disclosures: {
    id: string;
    title: string;
    icon: string;
    paragraphs: (string | string[])[];
    action?: { to: string; label: string };
}[] = [
    {
        id: "how-it-works",
        title: "How does anonymity work?",
        icon: "bx-hide",
        paragraphs: [
            "Each application has a 12-byte Application ID, written as 24 hexadecimal characters.",
            "The first time you set up, your browser uses the Web Crypto API to make an Anonymity Secret of 20 random bytes, written as 40 hexadecimal characters. Secrets made by the old applications site can be shorter, and they still work. Your browser saves the secret in Google Drive and reads it back when needed. Epsilon’s servers receive the file ID but never the secret.",
            "To make your Anonymity ID for an application, your browser joins the Application ID and your secret, runs SHA-256 on the result, and keeps the first eight characters. That’s enough to tell applicants apart for one application. Each application has its own ID, so copy the ID from the right application’s page.",
            "Keep your Anonymity IDs private: anyone who has one can see that application’s updates and result.",
            "When you apply, Epsilon’s server privately notes which Anonymity ID is yours for that application. Organizers and reviewers can’t see this: they only ever see IDs. It lets Epsilon email you when you have an update or your result is ready, and show your updates on any device without reconnecting Google Drive. The email only names the application; the update itself stays on Epsilon.",
        ],
    },
    {
        id: "variants",
        title: "What are the anonymity types?",
        icon: "bx-carousel",
        paragraphs: [
            "Applications use either “Hybrid Anonymity” or “Full Anonymity”.",
            "With hybrid anonymity, opening an application’s Apply Now step adds your account to a list of people who viewed it. The list has no times or order and doesn’t include your ID.",
            "The SU can email that list, which includes people who only looked, so being on it doesn’t show that you applied.",
            "With full anonymity, viewing isn’t recorded. Applying still links your ID to your account privately, as described above, so Epsilon can tell you about your own updates.",
            "Organizers can see who viewed a result and what it was, but not the ID, so they can’t look up your form answers by your name.",
        ],
    },
    {
        id: "google-drive",
        title: "Why does the site need my Google Drive?",
        icon: "bxl-google",
        paragraphs: [
            "Epsilon asks for access to your Google Drive only to keep your anonymity secret somewhere that you control and can reach from any device. The secret is explained under “How does anonymity work?”.",
            "The secret is stored in the metadata of a file in your Drive, in a field called appProperties that the normal Drive interface doesn’t show. Only the Google Cloud app that wrote a property can read it, so other apps that can open the file still can’t read the secret.",
            "Epsilon’s server keeps only the ID of that file, so your browser can find it when you sign in on a new device. The file ID doesn’t reveal the secret, and the server can’t open the file without your access token.",
            "The property is named anonymitySecret. Google only lets this app’s client ID run on its authorized origins: epsilon.stuysu.org, applications.stuysu.org (the old site, which shares the client so existing secrets keep working), and localhost for development.",
            "Access uses the https://www.googleapis.com/auth/drive.file scope, which lets Epsilon create files and read or change only the files it created. It can’t see anything else in your Drive.",
            "All Google Drive requests happen in your browser. The access token stays in your browser’s memory and is never sent to Epsilon’s servers.",
        ],
    },
    {
        id: "troubleshooting",
        title: "What if I can’t sign in or connect Google Drive?",
        icon: "bx-help-circle",
        paragraphs: [
            "If signing in loops, asks you to download a file, or the Google Drive window closes without connecting, your browser is usually blocking Google’s sign-in window or its cookies.",
            "Some common fixes:",
            [
                "Allow pop-ups for this site, then try again",
                "Clear your cookies for this site",
                "Use a private browsing window",
                "Use Google Chrome",
                "In the Google window, pick the same school account you use for Epsilon",
            ],
            "If none of these work, email it@stuysu.org and we’ll help you out.",
            "If you started over with a new secret, you can go back to an earlier one.",
        ],
        action: {
            to: "/apply/setup?restore=1",
            label: "Restore an earlier secret",
        },
    },
    {
        id: "disclaimer",
        title: "Who can see what?",
        icon: "bx-error-circle",
        paragraphs: [
            "We take reasonable technical steps to protect applicants’ privacy, but anonymity is only as strong as how it’s used. Don’t put your name or other identifying details in a form, and keep your Anonymity IDs to yourself.",
            "The people who run Epsilon’s servers (StuySU IT) can see which Anonymity ID belongs to which account, along with view lists, result views and server logs. Organizers and reviewers can’t.",
            "StuySU and Epsilon provide anonymity only within this system and aren’t responsible for what applicants submit, for disclosures outside it, or for actions by applicants, reviewers or third parties.",
        ],
    },
];
export default function Disclosures() {
    usePageMeta("SU Applications FAQs - Epsilon");
    const { hash } = useLocation();
    const [open, setOpen] = useState(new Set<string>());
    const toggle = (id: string) =>
        setOpen((current) => {
            const next = new Set(current);
            if (!next.delete(id)) next.add(id);
            return next;
        });
    // the router doesn't scroll to #anchors itself
    useEffect(() => {
        let id: string;
        try {
            id = decodeURIComponent(hash.slice(1));
        } catch {
            return;
        }
        if (!disclosures.some((item) => item.id === id)) return;
        const frame = requestAnimationFrame(() => {
            setOpen((current) => new Set(current).add(id));
            document.getElementById(id)?.scrollIntoView();
        });
        return () => cancelAnimationFrame(frame);
    }, [hash]);
    return (
        <MotionConfig reducedMotion="user">
            <div className="mx-auto max-w-3xl px-5 pb-12 pt-10 sm:px-8">
                <h1 className={`${display} mb-8 text-center text-3xl`}>FAQs</h1>
                <div className="divide-y divide-divider border-y border-divider">
                    {disclosures.map((item) => {
                        const isOpen = open.has(item.id);
                        return (
                            <section
                                key={item.id}
                                id={item.id}
                                className="py-1"
                            >
                                <h2 className="text-base sm:text-lg">
                                    <button
                                        type="button"
                                        aria-expanded={isOpen}
                                        aria-controls={`${item.id}-panel`}
                                        onClick={() => toggle(item.id)}
                                        className={`flex w-full items-center gap-3 rounded-lg py-3 text-left font-bold text-typography-1 transition-colors hover:text-beige ${focus}`}
                                    >
                                        <i
                                            className={`bx ${item.icon} text-xl text-beige`}
                                            aria-hidden="true"
                                        />
                                        <span className="flex-1">
                                            {item.title}
                                        </span>
                                        <i
                                            className={`bx bx-chevron-down text-xl transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                                            aria-hidden="true"
                                        />
                                    </button>
                                </h2>
                                <AnimatePresence initial={false}>
                                    {isOpen && (
                                        <motion.div
                                            id={`${item.id}-panel`}
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{
                                                height: "auto",
                                                opacity: 1,
                                            }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{
                                                duration: 0.22,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className="overflow-hidden"
                                        >
                                            <div className="space-y-3 pb-4 pl-8 text-sm">
                                                {item.paragraphs.map(
                                                    (paragraph, index) =>
                                                        typeof paragraph ===
                                                        "string" ? (
                                                            <p
                                                                key={index}
                                                                className="max-w-[75ch] break-words"
                                                            >
                                                                {paragraph}
                                                            </p>
                                                        ) : (
                                                            <ul
                                                                key={index}
                                                                className="max-w-[75ch] list-disc space-y-1 pl-5"
                                                            >
                                                                {paragraph.map(
                                                                    (line) => (
                                                                        <li
                                                                            key={
                                                                                line
                                                                            }
                                                                        >
                                                                            {
                                                                                line
                                                                            }
                                                                        </li>
                                                                    ),
                                                                )}
                                                            </ul>
                                                        ),
                                                )}
                                                {item.action && (
                                                    <Link
                                                        className={button}
                                                        to={item.action.to}
                                                    >
                                                        {item.action.label}
                                                    </Link>
                                                )}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </section>
                        );
                    })}
                </div>
                <p className="mt-8 text-center text-sm text-typography-2">
                    Still have questions? Email{" "}
                    <a
                        className={`text-beige underline ${focus}`}
                        href="mailto:it@stuysu.org"
                    >
                        it@stuysu.org
                    </a>
                </p>
            </div>
        </MotionConfig>
    );
}
