export type Application = {
    id: number;
    public_id: string;
    slug: string;
    title: string;
    organizer: string;
    summary: string;
    description_md: string;
    form_url: string | null;
    form_id_param: string | null;
    anonymity: "full" | "hybrid";
    status: "draft" | "open" | "closed" | "results_released" | "archived";
    opens_at: string | null;
    deadline: string | null;
    results_released_at: string | null;
    created_at: string;
    color: string | null;
};
// what list cards need; no description or form link
export type ApplicationListing = Pick<
    Application,
    | "id"
    | "public_id"
    | "slug"
    | "title"
    | "organizer"
    | "summary"
    | "anonymity"
    | "status"
    | "opens_at"
    | "deadline"
    | "results_released_at"
    | "created_at"
    | "color"
>;
export type ApplicationEvent = {
    kind:
        | "submitted"
        | "additional_info"
        | "status_update"
        | "action_needed"
        | "review";
    title: string;
    body_md: string;
    created_at: string;
    is_broadcast: boolean;
};
export type Decision = "accepted" | "rejected" | "unknown";
export type ApplySettings = {
    hero_title: string | null;
    hero_subtitle: string | null;
    hero_image_path: string | null;
};
export type Broadcast = {
    kind: ApplicationEvent["kind"];
    title: string;
    body_md: string;
    created_at: string;
};
