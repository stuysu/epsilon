import { useCallback, useEffect, useState } from "react";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import { supabase } from "../../../lib/supabaseClient";
import { LoadError, PageLoading } from "../components/common";
import { ActionError, TextField, useAction, useAdminLoad } from "./shared";
import { useUnsavedPrompt } from "../components/UnsavedPrompt";
export default function Settings() {
    const loader = useCallback(async () => {
        const { data, error } = await supabase
            .from("apply_settings")
            .select("hero_title,hero_subtitle,hero_image_path")
            .eq("id", 1)
            .single();
        if (error || !data) throw new Error();
        return data;
    }, []);
    const query = useAdminLoad(loader);
    const { busy, run } = useAction();
    const [title, setTitle] = useState("");
    const [subtitle, setSubtitle] = useState("");
    const [image, setImage] = useState("");
    const [baseline, setBaseline] = useState({
        title: "",
        subtitle: "",
        image: "",
    });
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState("");
    useEffect(() => {
        if (query.data) {
            // fills the form once the saved settings arrive
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setTitle(query.data.hero_title ?? "");
            setSubtitle(query.data.hero_subtitle ?? "");
            setImage(query.data.hero_image_path ?? "");
            setBaseline({
                title: query.data.hero_title ?? "",
                subtitle: query.data.hero_subtitle ?? "",
                image: query.data.hero_image_path ?? "",
            });
        }
    }, [query.data]);
    const saved = baseline.image;
    const saveSettings = () =>
        run(async () => {
            if (uploading)
                throw new ActionError("Wait for the upload to finish.");
            const { data, error } = await supabase
                .from("apply_settings")
                .update({
                    hero_title: title.trim() || null,
                    hero_subtitle: subtitle.trim() || null,
                    hero_image_path: image || null,
                })
                .eq("id", 1)
                .select("id")
                .single();
            if (error || !data) throw new Error();
            const previous = saved;
            setBaseline({ title, subtitle, image });
            if (previous && previous !== image)
                void supabase.storage.from("apply").remove([previous]);
        }, "Banner saved.");
    const dirty =
        !!query.data &&
        (title !== baseline.title ||
            subtitle !== baseline.subtitle ||
            image !== saved);
    const unsavedPrompt = useUnsavedPrompt(
        dirty,
        saveSettings,
        JSON.stringify([title, subtitle, image]),
    );
    if (query.loading) return <PageLoading />;
    if (query.error) return <LoadError retry={query.reload} />;
    const upload = async (file: File) => {
        if (
            !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
            file.size > 5 * 1024 * 1024
        ) {
            setUploadError(
                "Choose a PNG, JPEG or WebP image no larger than 5 MB.",
            );
            return;
        }
        setUploading(true);
        setUploadError("");
        try {
            const extension = {
                "image/png": "png",
                "image/jpeg": "jpg",
                "image/webp": "webp",
            }[file.type];
            const path = `heroes/${crypto.randomUUID()}.${extension}`;
            const { error } = await supabase.storage
                .from("apply")
                .upload(path, file, { contentType: file.type, upsert: false });
            if (error) throw new Error();
            // an upload that was never saved is dropped when replaced
            if (image && image !== saved)
                void supabase.storage.from("apply").remove([image]);
            setImage(path);
        } catch {
            setUploadError(
                "We couldn’t upload this image. Check the apply bucket and try again.",
            );
        } finally {
            setUploading(false);
        }
    };
    return (
        <form
            className="space-y-6"
            onSubmit={(event) => {
                event.preventDefault();
                void saveSettings();
            }}
        >
            {unsavedPrompt}
            <div>
                <h2 className="text-lg font-bold text-typography-1">
                    Recruiting banner
                </h2>
            </div>
            <TextField
                label="Title"
                value={title}
                fullWidth
                onChange={(event) => setTitle(event.target.value)}
            />
            <TextField
                label="Text (optional)"
                value={subtitle}
                multiline
                rows={3}
                fullWidth
                onChange={(event) => setSubtitle(event.target.value)}
            />
            <div className="space-y-3">
                <p className="text-sm font-semibold text-typography-1">
                    Image (optional)
                </p>
                {image ? (
                    <div className="relative overflow-hidden rounded-xl border border-divider">
                        <img
                            className="max-h-72 w-full object-cover"
                            src={
                                supabase.storage
                                    .from("apply")
                                    .getPublicUrl(image).data.publicUrl
                            }
                            alt="Banner image preview"
                        />
                        {image !== saved && (
                            <span className="absolute left-3 top-3 rounded-full bg-layer-2 px-3 py-1 text-xs font-semibold text-yellow">
                                Not saved yet
                            </span>
                        )}
                    </div>
                ) : (
                    saved && (
                        <p className="text-sm text-yellow">
                            Image removed. Save to take it off the page.
                        </p>
                    )
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <label
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-divider px-4 py-2 text-sm font-semibold text-typography-1 hover:bg-layer-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${uploading || busy ? "pointer-events-none opacity-50" : ""}`}
                    >
                        <i
                            className="bx bx-upload text-lg"
                            aria-hidden="true"
                        />
                        {image ? "Replace image" : "Upload image"}
                        <input
                            className="sr-only"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={uploading || busy}
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) void upload(file);
                                event.target.value = "";
                            }}
                        />
                    </label>
                    {image && (
                        <button
                            type="button"
                            className="text-sm text-typography-2 underline hover:text-typography-1"
                            disabled={busy || uploading}
                            onClick={() => setImage("")}
                        >
                            Remove
                        </button>
                    )}
                    <span className="text-xs text-typography-2">
                        PNG, JPEG or WebP, up to 5 MB
                    </span>
                </div>
                {uploading && (
                    <p role="status" className="text-sm">
                        Uploading…
                    </p>
                )}
                {uploadError && (
                    <p role="alert" className="text-sm text-red">
                        {uploadError}
                    </p>
                )}
            </div>
            <AsyncButton disabled={busy || uploading} type="submit">
                Save
            </AsyncButton>
        </form>
    );
}
