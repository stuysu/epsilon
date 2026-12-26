import { GOOGLE_DRIVE_CLIENT_ID } from "../../../config/constants";

export type DriveErrorCode =
    "popup_blocked" | "consent_denied" | "drive_unavailable" | "not_found";

// Fixed messages only: never attach OAuth responses, tokens, or Drive metadata.
export class DriveError extends Error {
    constructor(public readonly code: DriveErrorCode) {
        super(
            {
                popup_blocked: "Please allow popups and try again.",
                consent_denied:
                    "Google Drive access was not granted. Please try again.",
                drive_unavailable: "Drive unavailable. Please try again.",
                not_found: "The anonymity file could not be found.",
            }[code],
        );
        this.name = "DriveError";
    }
}

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const GIS_URL = "https://accounts.google.com/gsi/client";
let gisPromise: Promise<void> | undefined;
// set when Drive access was left unticked; the next click shows the full consent screen
let askConsent = false;

export function loadGis(): Promise<void> {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    const pending = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(
            `script[src="${GIS_URL}"]`,
        );
        const script = existing ?? document.createElement("script");
        const cleanup = () => {
            clearTimeout(timeout);
            script.removeEventListener("load", onLoad);
            script.removeEventListener("error", onError);
        };
        const onError = () => {
            cleanup();
            script.remove();
            reject(new DriveError("drive_unavailable"));
        };
        const onLoad = () => {
            if (!window.google?.accounts?.oauth2) return onError();
            cleanup();
            resolve();
        };
        const timeout = setTimeout(onError, 15_000);
        script.addEventListener("load", onLoad);
        script.addEventListener("error", onError);
        if (!existing) {
            script.src = GIS_URL;
            script.async = true;
            document.head.appendChild(script);
        }
    });
    gisPromise = pending.catch(() => {
        gisPromise = undefined;
        throw new DriveError("drive_unavailable");
    });
    return gisPromise;
}

// pickAccount shows Google's account chooser instead of using the hint
export async function requestDriveToken(
    loginHint: string,
    pickAccount = false,
): Promise<string> {
    if (!GOOGLE_DRIVE_CLIENT_ID) throw new DriveError("drive_unavailable");
    // With GIS preloaded by the provider, requestAccessToken runs during the click.
    if (!window.google?.accounts?.oauth2) await loadGis();
    return new Promise((resolve, reject) => {
        let settled = false;
        // long enough for a slow sign-in or 2FA; closing the popup ends it sooner
        const timeout = setTimeout(() => fail("drive_unavailable"), 600_000);
        const fail = (code: DriveErrorCode) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            reject(new DriveError(code));
        };
        try {
            const oauth = window.google?.accounts?.oauth2;
            if (!oauth) return fail("drive_unavailable");
            const client = oauth.initTokenClient({
                client_id: GOOGLE_DRIVE_CLIENT_ID,
                scope: DRIVE_SCOPE,
                login_hint: loginHint,
                callback: (response) => {
                    if (settled) return;
                    if (response.error) {
                        fail(
                            response.error === "access_denied"
                                ? "consent_denied"
                                : "drive_unavailable",
                        );
                    } else if (
                        !response.scope?.split(/\s+/).includes(DRIVE_SCOPE)
                    ) {
                        // a popup opened here, outside the click, would be blocked
                        askConsent = true;
                        fail("consent_denied");
                    } else if (response.access_token) {
                        askConsent = false;
                        settled = true;
                        clearTimeout(timeout);
                        resolve(response.access_token);
                    } else {
                        fail("drive_unavailable");
                    }
                },
                error_callback: ({ type }) =>
                    fail(
                        type === "popup_failed_to_open"
                            ? "popup_blocked"
                            : type === "popup_closed"
                              ? "consent_denied"
                              : "drive_unavailable",
                    ),
            });
            // the shared typings predate select_account
            (
                client as {
                    requestAccessToken(options: { prompt: string }): void;
                }
            ).requestAccessToken({
                prompt: askConsent
                    ? "consent"
                    : pickAccount
                      ? "select_account"
                      : "",
            });
        } catch {
            // Includes origin_mismatch and idpiframe_initialization_failed.
            fail("drive_unavailable");
        }
    });
}

async function driveFetch<T>(
    consume: (response: Response) => Promise<T>,
    url: string,
    options?: RequestInit,
): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
        const response = await fetch(url, {
            ...options,
            redirect: "error",
            signal: controller.signal,
        });
        if (!response.ok)
            throw new DriveError(
                response.status === 404 ? "not_found" : "drive_unavailable",
            );
        return await consume(response);
    } catch (error) {
        throw error instanceof DriveError
            ? error
            : new DriveError("drive_unavailable");
    } finally {
        clearTimeout(timeout);
    }
}

export async function readSecret(
    token: string,
    fileId: string,
): Promise<string | null> {
    try {
        const data = await driveFetch(
            (response) => response.json(),
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=appProperties`,
            { headers: { Authorization: `Bearer ${token}` } },
        );

        const secret: unknown = data?.appProperties?.anonymitySecret;
        // Old secrets are opaque, variable-length strings. Never normalize them.
        return typeof secret === "string" && secret.length > 0 ? secret : null;
    } catch (error) {
        if (error instanceof DriveError && error.code === "not_found")
            return null;
        throw new DriveError("drive_unavailable");
    }
}

export async function createSecretFile(
    token: string,
    secret: string,
): Promise<string> {
    try {
        // The asset request contains neither a token nor a secret.
        const image = await driveFetch(
            (response) => response.blob(),
            `${import.meta.env.BASE_URL}apply/anonymity-secret.png`,
        );
        // one request, so a failure never leaves a file without its secret
        const boundary = `epsilon-${crypto.randomUUID()}`;
        const metadata = {
            appProperties: { anonymitySecret: secret },
            name: "Epsilon SU Applications Anonymity Secret",
            description:
                "Used by epsilon.stuysu.org/apply. Please don't delete or modify it.",
            mimeType: "image/png",
        };
        const data = await driveFetch(
            (response) => response.json(),
            "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": `multipart/related; boundary=${boundary}`,
                },
                body: new Blob([
                    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: image/png\r\n\r\n`,
                    image,
                    `\r\n--${boundary}--`,
                ]),
            },
        );

        if (typeof data?.id !== "string" || !data.id)
            throw new DriveError("drive_unavailable");
        // a guard against edits only; the file works without it
        await driveFetch(
            (response) => response.text(),
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(data.id)}`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    contentRestrictions: [
                        {
                            readOnly: true,
                            reason: "This file holds your Epsilon SU Applications anonymity secret. Changing or deleting it will make your past Anonymity IDs unrecoverable.",
                        },
                    ],
                }),
            },
        ).catch(() => undefined);
        return data.id;
    } catch (error) {
        throw error instanceof DriveError
            ? error
            : new DriveError("drive_unavailable");
    }
}
