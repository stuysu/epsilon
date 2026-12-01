import { ChangeEvent, useContext, useState } from "react";
import { useSnackbar } from "notistack";
import OrgContext from "../../../../../contexts/OrgContext";
import AsyncButton from "../../../../../components/ui/buttons/AsyncButton";
import Avatar from "../../../../../components/ui/Avatar";
import ContentDialog from "../../../../../components/ui/overlays/ContentDialog";
import TextField from "../../../../../components/ui/input/TextField";
import SwitchField from "../../../../../components/ui/input/SwitchField";
import CheckboxField from "../../../../../components/ui/input/CheckboxField";
import { toNewYork } from "../../../../../utils/NewYorkTime";
import { functionErrorText } from "../../../../../utils/FunctionErrors";
import { SUPPORT_EMAIL } from "../../../../../config/constants";
import MeetingChips from "../../components/MeetingChips";
import {
    IncomingInvite,
    refreshRoomShares,
    roomShare,
    useRoomShareInvites,
} from "../../roomShare";

const errorText = async (error: unknown, fallback: string) =>
    (await functionErrorText(error)) ||
    `${fallback} Contact ${SUPPORT_EMAIL} for support.`;

const AcceptDialog = ({
    invite,
    onClose,
}: {
    invite: IncomingInvite;
    onClose: () => void;
}) => {
    const organization = useContext(OrgContext);
    const { enqueueSnackbar } = useSnackbar();
    const [title, setTitle] = useState(invite.title);
    const [useHost, setUseHost] = useState(true);
    const [description, setDescription] = useState(invite.description);
    const [isPublic, setIsPublic] = useState(true);

    const accept = async () => {
        if (!title.trim()) {
            enqueueSnackbar("Missing meeting title.", { variant: "error" });
            return;
        }
        const { data, error } = await roomShare({
            action: "respond",
            host_meeting_id: invite.host_meeting_id,
            organization_id: organization.id,
            accept: true,
            title: title.trim(),
            description,
            is_public: isPublic,
        });
        if (error) {
            enqueueSnackbar(
                await errorText(error, "Could not accept the invite."),
                { variant: "error" },
            );
            /* it may have been withdrawn meanwhile */
            refreshRoomShares();
            onClose();
            return;
        }
        const meeting = data?.meeting as Partial<Meeting> | undefined;
        if (meeting?.id && meeting.start_time) {
            organization.setOrg?.({
                ...organization,
                meetings: [
                    ...organization.meetings,
                    { ...meeting, host_meeting_id: invite.host_meeting_id },
                ],
            });
        } else {
            organization.refetch?.();
        }
        refreshRoomShares();
        enqueueSnackbar(
            `You're sharing ${invite.room ? "the room" : "the meeting"} with ${invite.host.name}!`,
            {
                variant: "success",
            },
        );
        onClose();
    };

    return (
        <ContentDialog
            open
            onClose={onClose}
            title="Accept room share"
            actions={
                <>
                    <AsyncButton onClick={onClose}>Cancel</AsyncButton>
                    <AsyncButton isPrimary onClick={accept}>
                        Accept
                    </AsyncButton>
                </>
            }
        >
            <TextField
                value={title}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setTitle(event.target.value)
                }
                label="Title"
                fullWidth
            />
            <div className="mt-3">
                <CheckboxField
                    checked={useHost}
                    onChange={(checked) => {
                        setUseHost(checked);
                        if (checked) setDescription(invite.description);
                    }}
                    label={`Use ${invite.host.name}'s description`}
                />
            </div>
            <TextField
                value={description}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                    setDescription(event.target.value);
                    setUseHost(event.target.value === invite.description);
                }}
                label="Description"
                fullWidth
                multiline
                sx={{ marginTop: "12px" }}
            />
            <SwitchField
                checked={isPublic}
                onChange={setIsPublic}
                className="mt-2.5"
                label="Public"
            />
            <p className="mt-1 text-sm text-typography-2">
                Your members and faculty advisors are emailed about the meeting.
            </p>
        </ContentDialog>
    );
};

const ClubLine = ({
    club,
    children,
}: {
    club: { name: string; picture: string | null };
    children: React.ReactNode;
}) => (
    <div className="flex min-w-0 items-center gap-2.5">
        <Avatar src={club.picture} className="h-8! w-8! text-sm">
            {club.name.charAt(0)}
        </Avatar>
        <p className="min-w-0 text-typography-2">{children}</p>
    </div>
);

const RoomShareRequests = () => {
    const organization = useContext(OrgContext);
    const { enqueueSnackbar } = useSnackbar();
    const { data } = useRoomShareInvites(organization.id);
    const [accepting, setAccepting] = useState<IncomingInvite | null>(null);

    const incoming = data?.incoming ?? [];
    const outgoing = data?.outgoing ?? [];
    if (!incoming.length && !outgoing.length) return null;

    const decline = async (invite: IncomingInvite) => {
        const { error } = await roomShare({
            action: "respond",
            host_meeting_id: invite.host_meeting_id,
            organization_id: organization.id,
            accept: false,
        });
        if (error) {
            enqueueSnackbar(
                await errorText(error, "Could not decline the invite."),
                { variant: "error" },
            );
            refreshRoomShares();
            return;
        }
        refreshRoomShares();
        enqueueSnackbar("Invite declined.", { variant: "success" });
    };

    const withdraw = async (hostMeetingId: number, orgId: number) => {
        const { error } = await roomShare({
            action: "remove",
            host_meeting_id: hostMeetingId,
            organization_id: orgId,
            invite_only: true,
        });
        if (error) {
            enqueueSnackbar(
                await errorText(error, "Could not withdraw the invite."),
                { variant: "error" },
            );
            refreshRoomShares();
            return;
        }
        refreshRoomShares();
        enqueueSnackbar("Invite withdrawn.", { variant: "success" });
    };

    return (
        <section className="mb-8" aria-labelledby="room-share-requests">
            <div className="mb-3 flex items-center gap-2">
                <h3 id="room-share-requests">Room share requests</h3>
                {incoming.length > 0 && (
                    <span
                        aria-label={`${incoming.length} waiting`}
                        className="flex h-6 min-w-6 items-center justify-center rounded-full bg-layer-2 px-1.5 text-sm text-typography-2"
                    >
                        {incoming.length}
                    </span>
                )}
            </div>
            <div className="flex flex-col gap-px overflow-hidden rounded-xl">
                {incoming.map((invite) => (
                    <article
                        key={`in-${invite.host_meeting_id}`}
                        className="flex flex-col gap-3 bg-layer-2 px-4 py-3.5"
                    >
                        <ClubLine club={invite.host}>
                            <span className="font-semibold text-typography-1">
                                {invite.host.name}
                            </span>{" "}
                            invited you to share their{" "}
                            {invite.room ? "room" : "meeting"}
                        </ClubLine>
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                            <div className="min-w-0 flex-1 basis-56">
                                <h4 className="wrap-break-word">
                                    {invite.title}
                                </h4>
                                <p className="text-sm text-typography-2">
                                    {toNewYork(invite.start_time).format(
                                        "dddd, MMMM D",
                                    )}
                                </p>
                            </div>
                            <MeetingChips
                                start_time={invite.start_time}
                                end_time={invite.end_time}
                                room_name={invite.room?.name}
                            />
                        </div>
                        {invite.description && (
                            <p className="line-clamp-3 whitespace-pre-line text-sm text-typography-2">
                                {invite.description}
                            </p>
                        )}
                        <div className="flex flex-wrap justify-end gap-2">
                            <AsyncButton onClick={() => decline(invite)}>
                                Decline
                            </AsyncButton>
                            <AsyncButton
                                isPrimary
                                onClick={() => setAccepting(invite)}
                            >
                                Accept
                            </AsyncButton>
                        </div>
                    </article>
                ))}
                {outgoing.map((invite) => (
                    <article
                        key={`out-${invite.host_meeting_id}-${invite.club.id}`}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-layer-2 px-4 py-3"
                    >
                        <ClubLine club={invite.club}>
                            Waiting on{" "}
                            <span className="font-semibold text-typography-1">
                                {invite.club.name}
                            </span>{" "}
                            for &ldquo;{invite.title}&rdquo;,{" "}
                            {toNewYork(invite.start_time).format("MMM D")}
                        </ClubLine>
                        <AsyncButton
                            onClick={() =>
                                withdraw(invite.host_meeting_id, invite.club.id)
                            }
                        >
                            Withdraw
                        </AsyncButton>
                    </article>
                ))}
            </div>
            {accepting && (
                <AcceptDialog
                    invite={accepting}
                    onClose={() => setAccepting(null)}
                />
            )}
        </section>
    );
};

export default RoomShareRequests;
