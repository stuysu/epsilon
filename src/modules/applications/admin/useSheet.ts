import { useMemo, useRef, useState } from "react";
import { readTable } from "./table";

export function useSheet(resetColumns: () => void) {
    const [text, setText] = useState("");
    const [header, setHeader] = useState<boolean>();
    const [fileError, setError] = useState("");
    const version = useRef(0);
    const table = useMemo(() => readTable(text, header), [text, header]);
    const load = (value: string) => {
        version.current++;
        setError("");
        setHeader(undefined);
        resetColumns();
        setText(value);
    };
    const read = async (file: File) => {
        const request = ++version.current;
        if (file.size > 5 * 1024 * 1024) {
            setError("Choose a file under 5 MB.");
            return;
        }
        setError("");
        try {
            const value = await file.text();
            if (request === version.current) load(value);
        } catch {
            if (request === version.current)
                setError(
                    "Couldn’t read this file. Choose another file or paste the cells.",
                );
        }
    };
    return { table, text, fileError, read, load, setHeader };
}
