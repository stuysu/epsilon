export const ANONYMITY_ID_PATTERN = /^[0-9A-F]{8}$/;

export async function deriveAnonymityId(
    publicId: string,
    secret: string,
): Promise<string> {
    const bytes = new TextEncoder().encode(publicId + secret);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 8)
        .toUpperCase();
}

export function generateSecret(): string {
    return Array.from(crypto.getRandomValues(new Uint32Array(5)))
        .map((n) => n.toString(16).padStart(8, "0"))
        .join("");
}

export function parseIdList(raw: string): {
    valid: string[];
    invalid: string[];
} {
    const valid = new Set<string>();
    const invalid = new Set<string>();
    for (const token of raw.split(/[\s,;]+/)) {
        if (!token) continue;
        const id = token.toUpperCase();
        (ANONYMITY_ID_PATTERN.test(id) ? valid : invalid).add(id);
    }
    return { valid: [...valid], invalid: [...invalid] };
}
