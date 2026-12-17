import { supabase } from "../../lib/supabaseClient";

// uploads an image for markdown and returns its public URL.
// storage policies decide who may write to each folder
export const uploadMarkdownImage = async (
    bucket: string,
    folder: string,
    file: File,
) => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type))
        throw new Error("Use a PNG, JPEG, WebP or GIF image.");
    if (file.size > 5 * 1024 * 1024)
        throw new Error("Use an image under 5 MB.");
    const extension = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${folder}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error("We couldn’t upload this image.");
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
};

export const uploadPostImage = (orgId: number) => (file: File) =>
    uploadMarkdownImage("public-files", `post-images/${orgId}`, file);

export const uploadAnnouncementImage = (file: File) =>
    uploadMarkdownImage("public-files", "announcement-images", file);
