import { supabase } from "../../../../lib/supabaseClient";

import React, { useContext, useEffect, useId, useRef, useState } from "react";

import PostEditor from "../org_admin/components/PostEditor";
import { useSnackbar } from "notistack";

import { toNewYork } from "../../../../utils/NewYorkTime";
import OrgContext from "../../../../contexts/OrgContext";
import AsyncButton from "../../../../components/ui/buttons/AsyncButton";
import { Avatar } from "radix-ui";
import UserDialog from "../../../../components/ui/overlays/UserDialog";
import MarkupDisplayer from "../../../../components/markup/MarkupDisplayer";
import { SUPPORT_EMAIL } from "../../../../config/constants";

/* This post component will serve as both the org_admin and member post. depending on role, differeing functionality */
const OrgStreamPost = ({
    content,
    editable,
    canDelete,
    onArchive,
    onDelete,
}: {
    content: Post;
    editable?: boolean;
    // site admins only; clubs archive posts instead
    canDelete?: boolean;
    onArchive?: (post: Post) => void;
    onDelete?: () => void;
}) => {
    const { enqueueSnackbar } = useSnackbar();
    const [editing, setEditing] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const organization = useContext(OrgContext);
    const bodyId = useId();
    const bodyRef = useRef<HTMLDivElement>(null);
    const [expanded, setExpanded] = useState(false);
    const [overflowing, setOverflowing] = useState(false);

    // Long posts are cut to a few lines until "Show more" is pressed.
    useEffect(() => {
        const body = bodyRef.current;
        const inner = body?.firstElementChild;
        if (!body || !inner || expanded) return;
        const measure = () =>
            setOverflowing(inner.scrollHeight > body.clientHeight + 1);
        const observer = new ResizeObserver(measure);
        observer.observe(body);
        observer.observe(inner);
        measure();
        return () => observer.disconnect();
    }, [expanded, editing]);

    const deletePost = async () => {
        const { data, error } = await supabase
            .from("posts")
            .delete()
            .eq("id", content.id)
            .select("id");

        if (error || !data?.length) {
            return enqueueSnackbar(
                `Could not delete post. Contact ${SUPPORT_EMAIL} for support`,
                { variant: "error" },
            );
        }

        if (onDelete) onDelete();
        enqueueSnackbar("Post deleted!", { variant: "success" });
    };

    const toggleArchived = async () => {
        const archived_at = content.archived_at
            ? null
            : new Date().toISOString();
        const { data, error } = await supabase
            .from("posts")
            .update({ archived_at })
            .eq("id", content.id)
            .select("id");

        if (error || !data?.length) {
            return enqueueSnackbar(
                `Could not update post. Contact ${SUPPORT_EMAIL} for support`,
                { variant: "error" },
            );
        }

        if (onArchive) onArchive({ ...content, archived_at });
        enqueueSnackbar(archived_at ? "Post archived." : "Post unarchived.", {
            variant: "success",
        });
    };

    if (editing) {
        return (
            <PostEditor
                content={content}
                orgId={content.organizations?.id as number}
                orgName={content.organizations?.name as string}
                orgPicture={content.organizations?.picture as string}
                onCancel={() => setEditing(false)}
                onSave={(newData) => {
                    const postIndex = organization.posts.findIndex(
                        (p) => p.id === newData.id,
                    );

                    if (!~postIndex)
                        return enqueueSnackbar(
                            "Could not update frontend. Refresh to see changes.",
                            { variant: "warning" },
                        );

                    if (organization.setOrg) {
                        organization.setOrg({
                            ...organization,
                            posts: [
                                ...organization.posts.slice(0, postIndex),
                                newData,
                                ...organization.posts.slice(postIndex + 1),
                            ],
                        });
                    }

                    setEditing(false);
                }}
            />
        );
    }

    const isEdited = content.created_at !== content.updated_at;
    const postTime = isEdited
        ? toNewYork(content.updated_at)
        : toNewYork(content.created_at);
    const timeStr = `${postTime.month() + 1}/${postTime.date()}/${postTime.year()}`;

    return (
        <article className="w-full relative p-1 rounded-xl h-fit border-none shadow-prominent bg-layer-1">
            <div className={"m-4 flex flex-wrap items-center gap-2"}>
                <Avatar.Root className="w-10 h-10 rounded-md overflow-hidden block">
                    <Avatar.Image
                        className="size-full object-cover"
                        src={content.organizations?.picture || ""}
                        alt={content.organizations?.name}
                    />
                    <Avatar.Fallback
                        className="text-center size-full flex items-center justify-center bg-layer-3 text-xl relative pt-1 text-typography-1"
                        delayMs={600}
                    >
                        {content.organizations?.name?.charAt(0).toUpperCase()}
                    </Avatar.Fallback>
                </Avatar.Root>

                <div className={"mt-1.5 min-w-0 flex-1"}>
                    <h4 className={"wrap-break-word"}>
                        {content.organizations?.name}
                    </h4>
                    <p>
                        {timeStr + (isEdited ? " · Edited" : "")}
                        {content.archived_at && " · Archived"}
                    </p>
                </div>
                {(editable || canDelete) && (
                    <div className="flex shrink-0 flex-wrap gap-2.5">
                        {canDelete && (
                            <AsyncButton
                                onClick={() => setConfirmingDelete(true)}
                            >
                                Delete
                            </AsyncButton>
                        )}
                        {editable && (
                            <>
                                <AsyncButton onClick={toggleArchived}>
                                    {content.archived_at
                                        ? "Unarchive"
                                        : "Archive"}
                                </AsyncButton>
                                {!content.archived_at && (
                                    <AsyncButton
                                        onClick={() => setEditing(true)}
                                    >
                                        Edit
                                    </AsyncButton>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>

            <div
                style={{
                    background:
                        "linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 255, 255, 0) 0%, rgba(143, 143, 143, 0.67) 50%, rgba(0, 0, 0, 0) 100%)",
                    width: "25vw",
                    height: "1px",
                    position: "absolute",
                    top: "0px",
                    opacity: 0.3,
                    zIndex: 40,
                }}
            ></div>

            <div className={"bg-layer-2 p-4 rounded-lg h-fit"}>
                <h3
                    className={
                        "mb-4 max-h-[2lh] text-ellipsis overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]"
                    }
                >
                    {content.title}
                </h3>

                <div
                    id={bodyId}
                    ref={bodyRef}
                    className={`w-full relative ${
                        expanded
                            ? ""
                            : "max-h-[8lh] overflow-hidden" +
                              (overflowing
                                  ? " mask-[linear-gradient(to_bottom,black_65%,transparent)]"
                                  : "")
                    }`}
                >
                    <div>
                        <MarkupDisplayer text={content.description} />
                    </div>
                </div>
                {overflowing && (
                    <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={bodyId}
                        onClick={() => setExpanded(!expanded)}
                        className="mt-2 flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-typography-1 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1"
                    >
                        {expanded ? "Show less" : "Show more"}
                        <i
                            aria-hidden="true"
                            className={`bx bx-chevron-down text-lg transition-transform ${
                                expanded ? "rotate-180" : ""
                            }`}
                        />
                    </button>
                )}
            </div>
            <UserDialog
                title="Delete this post?"
                description={`"${content.title}" will be removed for good, including for the club's leaders. This can't be undone.`}
                open={confirmingDelete}
                onClose={() => setConfirmingDelete(false)}
                onConfirm={deletePost}
                confirmText="Delete"
            />
        </article>
    );
};

export default OrgStreamPost;
