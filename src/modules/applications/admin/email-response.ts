export type EmailFailure = { sent: number | null; failed_batch: number | null };
export type EmailResult = {
    sent: number;
    dry_run: boolean;
    recipients?: number;
};

// the function refuses these before sending anything
const notSent: Record<number, string> = {
    400: "No email was sent. Check the subject and message, then try again.",
    401: "No email was sent. Sign in again, then try again.",
    403: "No email was sent. Only this application’s admins can email viewers.",
    429: "No email was sent. Viewers were emailed a few minutes ago. Wait 10 minutes before sending again.",
};
const byCode: Record<string, string> = {
    not_found: "No email was sent. This application couldn’t be found.",
    forbidden:
        "No email was sent. Only this application’s admins can email viewers.",
    open: "No email was sent. Viewer emails are available after the application closes.",
    invalid:
        "No email was sent. Check the subject and message, then try again.",
    not_hybrid:
        "No email was sent. Only hybrid applications keep a viewer list.",
    cooldown:
        "No email was sent. Viewers were emailed less than 10 minutes ago. Wait a few minutes, then try again.",
    duplicate:
        "No email was sent. This exact email was already sent to these viewers. Change the subject or message to send something new.",
    too_few:
        "No email was sent. Fewer than 5 people viewed this application, so their emails stay hidden.",
};

// FunctionsHttpError keeps the JSON response on context. A network failure
// can't tell whether delivery happened, so it comes back as a failure.
// `rejected` means nothing was sent.
export async function readEmailResponse(
    data: unknown,
    error: unknown,
): Promise<{
    result?: EmailResult;
    failure?: EmailFailure;
    rejected?: string;
}> {
    let value = data;
    if (
        error &&
        typeof error === "object" &&
        "context" in error &&
        error.context instanceof Response
    ) {
        const status = error.context.status;
        try {
            value = await error.context.clone().json();
        } catch {
            value = null;
        }
        const field = (name: string) =>
            value && typeof value === "object" && name in value
                ? String((value as Record<string, unknown>)[name])
                : null;
        const code = field("code");
        if (code && byCode[code]) return { rejected: byCode[code] };
        // a 404 without the function's JSON comes from the gateway
        if (status === 404)
            return {
                rejected:
                    "No email was sent. The email function isn’t deployed.",
            };
        if (notSent[status]) return { rejected: notSent[status] };
        const message = field("error");
        if (status === 409)
            return {
                rejected: message
                    ? `No email was sent: ${message}`
                    : "No email was sent.",
            };
    }
    if (
        value &&
        typeof value === "object" &&
        "sent" in value &&
        Number.isSafeInteger(value.sent) &&
        Number(value.sent) >= 0
    ) {
        const payload = value as Record<string, unknown>;
        if (
            Number.isSafeInteger(payload.failed_batch) &&
            Number(payload.failed_batch) > 0
        )
            return {
                failure: {
                    sent: Number(payload.sent),
                    failed_batch: Number(payload.failed_batch),
                },
            };
        if (!error && typeof payload.dry_run === "boolean")
            return { result: payload as EmailResult };
    }
    return { failure: { sent: null, failed_batch: null } };
}
