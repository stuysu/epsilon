import { useCallback, useEffect, useState } from "react";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import { supabase } from "../../../lib/supabaseClient";
import { LoadError, PageLoading } from "../components/common";
import { TextField, useAction, useAdminLoad } from "./shared";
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
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState("");
    useEffect(() => {
        if (query.data) {
            // fills the form once the saved settings arrive
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setTitle(query.data.hero_title ?? "");
            setSubtitle(query.data.hero_subtitle ?? "");
            setImage(query.data.hero_image_path ?? "");
        }
    }, [query.data]);
    const saved = query.data?.hero_image_path ?? "";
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
            if (image && image !== query.data?.hero_image_path)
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
                void run(async () => {
                    const { error } = await supabase
                        .from("apply_settings")
                        .update({
                            hero_title: title.trim() || null,
                            hero_subtitle: subtitle.trim() || null,
                            hero_image_path: image || null,
                        })
                        .eq("id", 1);
                    if (error) throw new Error();
                    const previous = query.data?.hero_image_path;
                    if (previous && previous !== image)
                        void supabase.storage.from("apply").remove([previous]);
                    query.reload();
                }, "Application settings saved.");
            }}
        >
            <h2 className="text-2xl">Recruiting band</h2>
            <p className="max-w-[75ch]">
                The page always opens with “Welcome to SU Applications”. With a
                title set, students who haven’t started an application see this
                band in place of their empty My Applications section, with the
                setup prompt below it when they still need setup. An image
                without a title shows above the empty slots. Save after
                uploading to publish the image.
            </p>
            <TextField
                label="Band title"
                value={title}
                fullWidth
                onChange={(event) => setTitle(event.target.value)}
            />
            <TextField
                label="Band text"
                value={subtitle}
                multiline
                rows={3}
                fullWidth
                onChange={(event) => setSubtitle(event.target.value)}
            />
            <label className="block space-y-3">
                <span>Band image (PNG, JPEG or WebP; up to 5 MB)</span>
                <input
                    className="block max-w-full text-sm text-typography-1"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading || busy}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void upload(file);
                    }}
                />
            </label>
            {uploading && <p role="status">Uploading image…</p>}
            {uploadError && (
                <p role="alert" className="text-red">
                    {uploadError}
                </p>
            )}
            {saved && saved !== image && (
                <figure className="space-y-2">
                    <img
                        className="max-h-48 w-full rounded-xl object-contain"
                        src={
                            supabase.storage.from("apply").getPublicUrl(saved)
                                .data.publicUrl
                        }
                        alt="Published recruiting image"
                    />
                    <figcaption className="text-sm">
                        Published now.{" "}
                        {image
                            ? "Save to replace it with the new image below."
                            : "Save to remove it."}
                    </figcaption>
                </figure>
            )}
            {image && (
                <div className="space-y-4">
                    {image !== saved && (
                        <p className="text-sm text-yellow">
                            Not published yet. Save settings to publish.
                        </p>
                    )}
                    <img
                        className="max-h-72 w-full rounded-xl object-contain"
                        src={
                            supabase.storage.from("apply").getPublicUrl(image)
                                .data.publicUrl
                        }
                        alt="Recruiting image preview"
                    />
                    <AsyncButton
                        disabled={busy || uploading}
                        onClick={() => setImage("")}
                    >
                        Remove image
                    </AsyncButton>
                </div>
            )}
            <AsyncButton disabled={busy || uploading} type="submit">
                Save settings
            </AsyncButton>
        </form>
    );
}
