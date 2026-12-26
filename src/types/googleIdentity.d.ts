interface GoogleTokenResponse {
    access_token?: string;
    scope?: string;
    error?: string;
}

interface GoogleTokenClient {
    requestAccessToken(options: { prompt: "" | "consent" }): void;
}

interface GoogleOAuth2 {
    initTokenClient(config: {
        client_id: string;
        scope: string;
        login_hint: string;
        callback: (response: GoogleTokenResponse) => void;
        error_callback: (error: { type?: string }) => void;
    }): GoogleTokenClient;
}

interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
}
