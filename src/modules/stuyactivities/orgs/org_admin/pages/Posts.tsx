import React, { useContext, useState } from "react";

import OrgStreamPost from "../../components/OrgStreamPost";
import PostEditor from "../components/PostEditor";

import OrgContext from "../../../../../contexts/OrgContext";

import { sortPostByDate } from "../../../../../utils/DataFormatters";
import ContentUnavailable from "../../../../../components/ui/content/ContentUnavailable";
import useOrgRole from "../../useOrgRole";

/* create new posts */
/* existing posts can be edited or archived */
const Posts = () => {
    const organization = useContext(OrgContext);
    const { isSiteAdmin } = useOrgRole();
    const [showArchived, setShowArchived] = useState(false);

    if (!["UNLOCKED", "ADMIN"].includes(organization.state))
        return (
            <ContentUnavailable
                icon="bx-message-alt-x"
                iconColor="text-red"
                title="Cannot Create Posts"
                description="This Activity does not yet meet the requirements to post updates."
            />
        );

    const setPosts = (update: (posts: Post[]) => Post[]) => {
        if (organization.setOrg) {
            organization.setOrg({
                ...organization,
                posts: update(organization.posts),
            });
        }
    };
    const sorted = [...organization.posts].sort(sortPostByDate).reverse();
    const active = sorted.filter((p) => !p.archived_at);
    const archived = sorted.filter((p) => p.archived_at);

    const renderPost = (post: Post) => (
        <OrgStreamPost
            content={post}
            key={post.id}
            editable
            canDelete={isSiteAdmin}
            onArchive={(updated) =>
                setPosts((posts) =>
                    posts.map((p) => (p.id === updated.id ? updated : p)),
                )
            }
            onDelete={() =>
                setPosts((posts) => posts.filter((p) => p.id !== post.id))
            }
        />
    );

    return (
        <div className="flex flex-col mt-2 gap-8">
            <PostEditor
                orgId={organization.id}
                orgName={organization.name}
                orgPicture={organization.picture as string}
                onCreate={(newPost) => {
                    if (organization.setOrg) {
                        organization.setOrg({
                            ...organization,
                            posts: [...organization.posts, newPost],
                        });
                    }
                }}
            />
            {active.map(renderPost)}
            {archived.length > 0 && (
                <section aria-labelledby="archived-posts">
                    <h2 id="archived-posts">
                        <button
                            type="button"
                            aria-expanded={showArchived}
                            aria-controls="archived-posts-list"
                            onClick={() => setShowArchived((v) => !v)}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1"
                        >
                            Archived Posts
                            <i
                                aria-hidden="true"
                                className={`bx bx-chevron-down text-2xl text-typography-2 transition-transform motion-reduce:transition-none ${showArchived ? "rotate-180" : ""}`}
                            />
                        </button>
                    </h2>
                    <p className="text-typography-2">
                        Only this Activity's leaders and the Clubs & Pubs
                        Department can see these.
                    </p>
                    <div
                        id="archived-posts-list"
                        hidden={!showArchived}
                        className="mt-4 flex flex-col gap-8"
                    >
                        {archived.map(renderPost)}
                    </div>
                </section>
            )}
        </div>
    );
};

export default Posts;
