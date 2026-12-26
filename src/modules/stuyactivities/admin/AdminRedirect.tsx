import { Navigate } from "react-router-dom";
import { Link } from "./links";

const AdminRedirect = ({ links }: { links: Link[] }) => (
    <Navigate to={links[0]?.to || "/"} replace />
);

export default AdminRedirect;
