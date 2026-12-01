import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import usePageMeta from "../../../utils/usePageMeta";
import InfoCard from "../components/InfoCard";
import { PageHeading } from "../components/common";
const disclosures: {
    id: string;
    title: string;
    icon: string;
    paragraphs: (string | string[])[];
}[] = [
    {
        id: "google-drive",
        title: "Google Drive Access",
        icon: "bxl-google",
        paragraphs: [
            "Epsilon asks for access to your Google Drive only to keep your anonymity secret somewhere that you control and can reach from any device. The secret is explained under “How Does Anonymity Work?”.",
            "The secret is stored in the metadata of a file in your Drive, in a field called appProperties that the normal Drive interface doesn’t show. Only the Google Cloud app that wrote a property can read it, so other apps that can open the file still can’t read the secret.",
            "Epsilon’s server keeps only the ID of that file, so your browser can find it when you sign in on a new device. The file ID doesn’t reveal the secret, and the server can’t open the file without your access token.",
            "The property is named anonymitySecret. Google only lets this app’s client ID run on its authorized origins: epsilon.stuysu.org, applications.stuysu.org (the old site, which shares the client so existing secrets keep working), and localhost for development.",
            "Access uses the https://www.googleapis.com/auth/drive.file scope, which lets Epsilon create files and read or change only the files it created. It can’t see anything else in your Drive.",
            "All Google Drive requests happen in your browser. The access token stays in your browser’s memory and is never sent to Epsilon’s servers.",
        ],
    },
    {
        id: "how-it-works",
        title: "How Does Anonymity Work?",
        icon: "bx-hide",
        paragraphs: [
            "Each application has a 12-byte Application ID, written as 24 hexadecimal characters.",
            "The first time you set up, your browser uses the Web Crypto API to make an Anonymity Secret of 20 random bytes, written as 40 hexadecimal characters. Secrets made by the old applications site can be shorter, and they still work. The secret is saved in your Google Drive and loaded in your browser when you need it; it never leaves your browser.",
            "To make your Anonymity ID for an application, your browser joins the Application ID and your secret, runs SHA-256 on the result, and keeps the first eight characters. That’s enough to tell applicants apart for one application. Each application has its own ID, so copy the ID from the right application’s page.",
            "Keep your Anonymity IDs private: anyone who has one can see that application’s updates and result.",
        ],
    },
    {
        id: "variants",
        title: "Variants of Anonymity",
        icon: "bx-carousel",
        paragraphs: [
            "Applications use either “Hybrid Anonymity” or “Full Anonymity”.",
            "Fully anonymous processes can’t tell who applied, so news has to go to the whole school. Hybrid anonymity narrows that down: when you open an application’s Apply Now step, your account is added to a list of people who viewed it. The list has no times or order, and your secret and Anonymity ID never leave your browser.",
            "The SU can email that list, which includes people who only looked, so being on it doesn’t show that you applied.",
            "With full anonymity, nothing about you is recorded when you view or apply. The SU can only reach applicants by messaging everyone and asking them to check.",
            "Checking for updates sends that application’s Anonymity ID to look them up. To stop too many checks, Epsilon counts how often each account checks, for up to an hour, but it doesn’t keep which application or ID was checked, so a check doesn’t link your name to the ID. Viewing your result is different: it records which ID your account used, so organizers can see who viewed a result and what it was. They aren’t shown the ID, so they can’t look up your form answers by your name.",
        ],
    },
    {
        id: "troubleshooting",
        title: "Trouble Signing In or Connecting Google Drive",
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
        ],
    },
    {
        id: "disclaimer",
        title: "Disclaimer",
        icon: "bx-error-circle",
        paragraphs: [
            "We take reasonable technical steps to protect applicants’ privacy, but anonymity is only as strong as how it’s used. Don’t put your name or other identifying details in a form, and keep your Anonymity IDs to yourself.",
            "The people who run Epsilon’s servers can see the timing of requests in server logs, such as when someone opened an application or checked a status, and could compare it with when forms were submitted. They can also see the stored view lists and result views directly in the database.",
            "StuySU and Epsilon provide anonymity only within this system and aren’t responsible for what applicants submit, for disclosures outside it, or for actions by applicants, reviewers or third parties.",
        ],
    },
];
export default function Disclosures() {
    usePageMeta("SU Applications Disclosures - Epsilon");
    const { hash } = useLocation();
    // the router doesn't scroll to #anchors itself
    useEffect(() => {
        if (hash)
            document
                .getElementById(decodeURIComponent(hash.slice(1)))
                ?.scrollIntoView();
    }, [hash]);
    return (
        <div className="mx-auto max-w-4xl px-5 pb-12 sm:px-8">
            <PageHeading title="Disclosures" icon="bx-hide" />
            <div className="space-y-6">
                {disclosures.map((item) => (
                    <InfoCard
                        key={item.id}
                        id={item.id}
                        icon={item.icon}
                        title={item.title}
                    >
                        {item.paragraphs.map((paragraph, index) =>
                            typeof paragraph === "string" ? (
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
                                    {paragraph.map((line) => (
                                        <li key={line}>{line}</li>
                                    ))}
                                </ul>
                            ),
                        )}
                    </InfoCard>
                ))}
            </div>
        </div>
    );
}
