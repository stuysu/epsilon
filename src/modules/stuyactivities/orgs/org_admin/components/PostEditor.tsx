import { uploadPostImage } from "../../../../../components/markup/uploadImage";
import useOnChange from "../../../../../utils/useOnChange";
import { ChangeEvent, useState } from "react";

import { supabase } from "../../../../../lib/supabaseClient";
import { useSnackbar } from "notistack";
import AsyncButton from "../../../../../components/ui/buttons/AsyncButton";
import SwitchField from "../../../../../components/ui/input/SwitchField";
import TextField from "../../../../../components/ui/input/TextField";
import MarkupEditor from "../../../../../components/markup/MarkupEditor";
import isBlankMarkdown from "../../../../../components/markup/isBlankMarkdown";
import { SUPPORT_EMAIL } from "../../../../../config/constants";

/* if content is null, then it is creating post */
const PostEditor = ({
    content,
    orgId,
    orgName,
    orgPicture,
    onSave,
    onCancel,
    onCreate,
}: {
    content?: Post;
    orgId?: number;
    orgName?: string;
    orgPicture?: string;
    onSave?: (newData: Post) => void;
    onCancel?: () => void;
    onCreate?: (newData: Post) => void;
}) => {
    const { enqueueSnackbar } = useSnackbar();
    const [notifyMembers, setNotifyMembers] = useState(true);
    const [editorKey, setEditorKey] = useState(0);

    const [postData, setPostData] = useState<Partial<Post>>(
        () =>
            content ?? {
                id: undefined,
                organizations: {
                    id: orgId,
                    name: orgName,
                    picture: orgPicture,
                },
                title: "",
                description: "",
                created_at: undefined,
                updated_at: undefined,
            },
    );
    useOnChange(content, (next) => {
        if (next) setPostData(next);
    });

    const onChange = (event: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;

        setPostData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const createPost = async () => {
        if (!postData.title) {
            return enqueueSnackbar("Missing post title.", { variant: "error" });
        }
        if (isBlankMarkdown(postData.description ?? "")) {
            return enqueueSnackbar("Missing post description.", {
                variant: "error",
            });
        }

        const payload = {
            title: postData.title,
            description: postData.description,
            organization_id: orgId,
            silent: !notifyMembers,
        };

        const { data, error } = await supabase.functions.invoke("create-post", {
            body: payload,
        });

        if (error || !data) {
            return enqueueSnackbar(
                `Could not create post. Please contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
        }

        // reset values
        setNotifyMembers(true);
        setEditorKey((k) => k + 1);
        setPostData({
            id: undefined,
            organizations: {
                id: orgId,
                name: orgName,
                picture: orgPicture,
            },
            title: "",
            description: "",
            created_at: undefined,
            updated_at: undefined,
        });

        data.organizations = {
            id: orgId,
            name: orgName,
            picture: orgPicture,
        };

        if (onCreate) onCreate(data as Post);
        enqueueSnackbar("Post created!", { variant: "success" });
    };

    const savePost = async () => {
        if (!postData.title?.trim()) {
            return enqueueSnackbar("Missing post title.", { variant: "error" });
        }
        if (isBlankMarkdown(postData.description ?? "")) {
            return enqueueSnackbar("Missing post description.", {
                variant: "error",
            });
        }

        const payload = {
            title: postData.title,
            description: postData.description,
        };

        // There is no need for .limits(1) since id is primary_key/unique
        const { data, error } = await supabase
            .from("posts")
            .update(payload)
            .eq("id", postData.id)
            .select()
            .single();

        if (error) {
            return enqueueSnackbar(
                `Could not update post. Please contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
        }

        data.organizations = {
            id: orgId,
            name: orgName,
            picture: orgPicture,
        };

        if (onSave) onSave(data as Post);
        enqueueSnackbar("Post updated!", { variant: "success" });
    };

    return (
        <div className={"bg-layer-1 p-5 pl-7 pb-8 rounded-xl shadow-prominent"}>
            <h1>{content ? "Update Post" : "Create Post"}</h1>
            <div className="my-2.5">
                <TextField
                    value={postData["title"]}
                    name={"title"}
                    label="Title"
                    onChange={onChange}
                    fullWidth
                />

                <div className="mt-2.5">
                    <MarkupEditor
                        key={`${content?.id ?? "new"}-${editorKey}`}
                        markdown={content?.description ?? ""}
                        onChange={(description) =>
                            setPostData((prev) => ({ ...prev, description }))
                        }
                        label="Description"
                        placeholder="Write your post"
                        tall
                        rich
                        uploadImage={orgId ? uploadPostImage(orgId) : undefined}
                    />
                </div>
            </div>
            {content ? (
                <>
                    <AsyncButton onClick={savePost}>Save</AsyncButton>
                    <AsyncButton onClick={onCancel} sx={{ marginLeft: "10px" }}>
                        Cancel
                    </AsyncButton>
                </>
            ) : (
                <AsyncButton onClick={createPost}>Create</AsyncButton>
            )}{" "}
            {!content && (
                <SwitchField
                    checked={notifyMembers}
                    onChange={setNotifyMembers}
                    label="Notify members"
                    style={{ marginLeft: "10px" }}
                />
            )}
        </div>
    );
};

export default PostEditor;
