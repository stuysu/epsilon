import { useContext } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import usePageMeta from "../../utils/usePageMeta";
import UserContext from "../../contexts/UserContext";
import ApplyAdminRouter from "./admin";
import { ApplyNotFound } from "./components/common";
import AnonymityProvider from "./AnonymityContext";
import { StudentDataProvider } from "./data";
import Home from "./pages/Home";
import OpenPosition from "./pages/OpenPosition";
import MyApplication from "./pages/MyApplication";
import Disclosures from "./pages/Disclosures";
import Setup from "./pages/Setup";
import SignedOut from "./pages/SignedOut";
import "./applications.css";
export default function ApplyRouter() {
    const location = useLocation();
    const user = useContext(UserContext);
    const isPublic =
        location.pathname.replace(/\/$/, "") === "/apply/disclosures";
    const isAdmin = location.pathname.startsWith("/apply/admin");
    // student pages set their own titles
    usePageMeta(isAdmin ? "SU Applications - Epsilon" : undefined);
    const content = (
        <Routes>
            <Route index element={<Home />} />
            <Route path="setup" element={<Setup />} />
            <Route path="disclosures" element={<Disclosures />} />
            <Route
                path=":slug"
                element={<OpenPosition key={location.pathname} />}
            />
            <Route
                path=":slug/status"
                element={<MyApplication key={location.pathname} />}
            />
            <Route path="admin/*" element={<ApplyAdminRouter />} />
            <Route path="*" element={<ApplyNotFound />} />
        </Routes>
    );
    return (
        <div className="apply-surface">
            <AnonymityProvider key={user.id}>
                <StudentDataProvider>
                    {isPublic || user.signed_in ? content : <SignedOut />}
                    {!isAdmin && (
                        <p className="px-5 pb-10 text-center text-[13px] font-medium leading-[1.3] text-typography-2">
                            Still have questions? Email us at{" "}
                            <a
                                className="text-beige underline"
                                href="mailto:it@stuysu.org"
                            >
                                it@stuysu.org
                            </a>
                        </p>
                    )}
                </StudentDataProvider>
            </AnonymityProvider>
        </div>
    );
}
