import { Link } from "react-router-dom";
import usePageMeta from "../../../utils/usePageMeta";
import LoginButton from "../../../components/ui/buttons/LoginButton";
import ApplyHero from "../components/ApplyHero";
import { caption } from "../components/common";
// the plan keeps every Apply page except Disclosures behind sign-in
export default function SignedOut() {
    usePageMeta("SU Applications - Epsilon");
    return (
        <>
            <ApplyHero />
            <div className="mx-auto max-w-2xl space-y-6 px-5 pb-16 text-center">
                <p className="text-base">
                    Apply for Student Union positions. Applications are reviewed
                    anonymously, with an Anonymity ID instead of your name.
                </p>
                <p>
                    Sign in with your school Google account to see open
                    applications.
                </p>
                <div className="flex justify-center">
                    <LoginButton />
                </div>
                <p className={caption}>
                    <Link to="/apply/disclosures">
                        How anonymity works on SU Applications
                    </Link>
                </p>
            </div>
        </>
    );
}
