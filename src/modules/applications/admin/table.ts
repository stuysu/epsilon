import { parseCsv } from "../../../utils/csv";

const ID = /^[0-9A-F]{8}$/;
export const isAnonymityId = (value: string) =>
    ID.test(value.trim().toUpperCase());

// Sheets copies cells as tab-separated text, quoting cells with tabs, newlines or quotes
function parseTsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
            if (c === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (c === '"') quoted = false;
            else field += c;
        } else if (c === '"' && field === "") quoted = true;
        else if (c === "\t") {
            row.push(field);
            field = "";
        } else if (c === "\n" || c === "\r") {
            if (c === "\r" && text[i + 1] === "\n") i++;
            row.push(field);
            rows.push(row);
            row = [];
            field = "";
        } else field += c;
    }
    if (field !== "" || row.length) {
        row.push(field);
        rows.push(row);
    }
    return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

// a CSV file, a Sheets paste (tabs) or plain lines split on spaces
export function parseTable(text: string): string[][] {
    const source = text.replace(/^﻿/, "");
    const firstLine = source.split(/\r?\n/).find((line) => line.trim()) ?? "";
    if (firstLine.replace(/"(?:[^"]|"")*"/g, "").includes("\t"))
        return parseTsv(source);
    if (source.includes(",")) return parseCsv(source);
    return source
        .split(/\r?\n/)
        .map((line) => line.trim().split(/\s+/))
        .filter((cells) => cells.some(Boolean));
}

export type Table = { headers: string[]; rows: string[][]; hasHeader: boolean };

// a first row without any Anonymity ID is taken as the header
export function readTable(text: string, header?: boolean): Table {
    const table = parseTable(text);
    if (!table.length) return { headers: [], rows: [], hasHeader: false };
    const width = table.reduce((max, row) => Math.max(max, row.length), 0);
    const hasHeader =
        header ??
        (!table[0].some(isAnonymityId) &&
            !table[0].some((cell) => decisionOf(cell) !== null));
    const named = hasHeader ? table[0] : [];
    const headers = Array.from(
        { length: width },
        (_, index) => named[index]?.trim() || `Column ${index + 1}`,
    );
    return { headers, rows: hasHeader ? table.slice(1) : table, hasHeader };
}

// the column holding the most valid IDs, with a nudge for an "anonymity" header
export function guessIdColumn(table: Table): number {
    let best = -1;
    let bestScore = 0;
    table.headers.forEach((header, index) => {
        const count = table.rows.filter((row) =>
            isAnonymityId(row[index] ?? ""),
        ).length;
        const score = count + (/anonym/i.test(header) ? 0.5 : 0);
        if (score > bestScore) {
            best = index;
            bestScore = score;
        }
    });
    return best;
}

export type IdList = {
    valid: string[];
    invalid: string[];
    duplicates: number;
    header: string | null;
};

const HEADER_WORDS =
    /anonym|\bids?\b|accept|reject|decision|result|status|timestamp|email|name/i;

// IDs split on spaces, commas or semicolons; a header line on top is skipped
export function parseIdPaste(text: string): IdList {
    const lines = text.split(/\r?\n/);
    const first = lines.findIndex((line) => line.trim());
    let header: string | null = null;
    let body = text;
    if (first >= 0) {
        const line = lines[first];
        const tokens = line.split(/[\s,;]+/).filter(Boolean);
        if (!tokens.some(isAnonymityId) && HEADER_WORDS.test(line)) {
            header = line.trim();
            body = lines.slice(first + 1).join("\n");
        }
    }
    const tokens = body
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map((token) => token.toUpperCase());
    const valid = new Set<string>();
    const invalid = new Set<string>();
    for (const token of tokens) (ID.test(token) ? valid : invalid).add(token);
    return {
        valid: [...valid],
        invalid: [...invalid],
        duplicates: tokens.length - new Set(tokens).size,
        header,
    };
}

const ACCEPTED = /^(accept(ed)?|admit(ted)?|yes|y|selected)$/i;
const REJECTED = /^(reject(ed)?|declined?|denied|no|n|not selected)$/i;
export const decisionOf = (value: string) =>
    ACCEPTED.test(value.trim())
        ? "accepted"
        : REJECTED.test(value.trim())
          ? "rejected"
          : null;

export function guessDecisionColumn(table: Table, idColumn: number): number {
    let best = -1;
    let bestCount = 0;
    table.headers.forEach((header, index) => {
        if (index === idColumn) return;
        const count =
            table.rows.filter((row) => decisionOf(row[index] ?? "")).length +
            (/decision|result|status/i.test(header) ? 0.5 : 0);
        if (count > bestCount) {
            best = index;
            bestCount = count;
        }
    });
    return best;
}

export type DecisionImport = {
    accepted: string[];
    rejected: string[];
    // rows whose ID isn't valid
    invalid: string[];
    // valid IDs whose decision isn't accepted or rejected
    unclear: { id: string; value: string }[];
    // IDs listed as both
    conflicts: string[];
};

export function readDecisions(
    table: Table,
    idColumn: number,
    decisionColumn: number,
): DecisionImport {
    const accepted = new Set<string>();
    const rejected = new Set<string>();
    const invalid: string[] = [];
    const unclear: { id: string; value: string }[] = [];
    if (idColumn < 0 || decisionColumn < 0)
        return { accepted: [], rejected: [], invalid, unclear, conflicts: [] };
    for (const row of table.rows) {
        const id = (row[idColumn] ?? "").trim().toUpperCase();
        const value = (row[decisionColumn] ?? "").trim();
        if (!id && !value) continue;
        if (!ID.test(id)) {
            invalid.push(id || "(blank)");
            continue;
        }
        const decision = decisionOf(value);
        if (decision === "accepted") accepted.add(id);
        else if (decision === "rejected") rejected.add(id);
        else unclear.push({ id, value });
    }
    const conflicts = [...accepted].filter((id) => rejected.has(id));
    for (const id of conflicts) {
        accepted.delete(id);
        rejected.delete(id);
    }
    return {
        accepted: [...accepted],
        rejected: [...rejected],
        invalid,
        unclear,
        conflicts,
    };
}

// same rule as the database: no links in messages sent to specific IDs
export const hasLink = (text: string) =>
    /https?:\/\/|mailto:|www\.|\]\(/i.test(text);
