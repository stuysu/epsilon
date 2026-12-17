import { useState } from "react";
import Submissions from "./Submissions";
import People from "./People";

export default function Applicants() {
    const [revision, setRevision] = useState(0);
    return (
        <div className="space-y-12">
            <Submissions onChange={() => setRevision((n) => n + 1)} />
            <People revision={revision} />
        </div>
    );
}
