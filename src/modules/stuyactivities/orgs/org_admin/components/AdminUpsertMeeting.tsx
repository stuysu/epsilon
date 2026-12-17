import { ChangeEvent, useContext, useEffect, useState } from "react";
import ContentDialog from "../../../../../components/ui/overlays/ContentDialog";
import {
    DateField,
    TimeField,
} from "../../../../../components/ui/input/DateTimeField";
import { supabase } from "../../../../../lib/supabaseClient";
import { fetchCached, hashKey } from "../../../../../lib/queryCache";
import { unwrap, useCacheScope } from "../../../../../lib/useCachedQuery";
import OrgContext from "../../../../../contexts/OrgContext";
import UserContext from "../../../../../contexts/UserContext";
import dayjs, { Dayjs } from "dayjs";
import { useSnackbar } from "notistack";
import AsyncButton from "../../../../../components/ui/buttons/AsyncButton";
import FacultySelect, {
    FacultyOption,
} from "../../../../../components/ui/input/FacultySelect";
import { sortRooms } from "../../../../../utils/DataFormatters";
import {
    isoToWallClock,
    wallClockToISO,
} from "../../../../../utils/NewYorkTime";
import SelectField from "../../../../../components/ui/input/SelectField";
import SwitchField from "../../../../../components/ui/input/SwitchField";
import TextField from "../../../../../components/ui/input/TextField";
import CheckboxInput from "../../../../../components/ui/input/CheckboxInput";
import { functionErrorText } from "../../../../../utils/FunctionErrors";
import { SUPPORT_EMAIL } from "../../../../../config/constants";
import TagField from "../../../../../components/ui/input/TagField";
import UserDialog from "../../../../../components/ui/overlays/UserDialog";
import { useOrgList } from "../../../../../contexts/OrgListContext";
import MeetingChips, { OUTSIDE_SCHOOL } from "../../components/MeetingChips";
import OutsideSchoolNotice from "../../components/OutsideSchoolNotice";
import {
    MAX_SHARE_CLUBS,
    refreshRoomShares,
    roomShare,
    useRoomShareInvites,
    useMeetingPartners,
} from "../../roomShare";
import hasPermission from "../../../../../utils/hasPermission";

// rooms, grants and faculty rarely change; booked rooms are always fetched fresh
const LIST_STALE = 10 * 60_000;

const getDefaultStartTime = () => {
    return isoToWallClock().startOf("day").hour(15).minute(35);
};

const getDefaultEndTime = () => {
    return isoToWallClock().startOf("day").hour(17).minute(0);
};

const AdminUpsertMeeting = ({
    id,
    title,
    description,
    room_id,
    outside_school,
    start,
    end,
    open,
    advisor,
    hostMeetingId,
    onClose,
    onSave,
}: {
    id?: number;
    title?: string;
    description?: string;
    room_id?: number;
    outside_school?: boolean;
    start?: string;
    end?: string;
    open: boolean;
    advisor?: string;
    hostMeetingId?: number | null;
    onClose: () => void;
    onSave: (saveState: Partial<Meeting>, isInsert: boolean) => void;
}) => {
    const { enqueueSnackbar } = useSnackbar();
    const scope = useCacheScope();
    const organization = useContext(OrgContext);
    const user = useContext(UserContext);

    const [meetingTitle, setMeetingTitle] = useState(title || "");
    const [meetingDesc, setMeetingDesc] = useState(description || "");
    const [roomId, setRoomId] = useState(room_id);
    const [outsideSchool, setOutsideSchool] = useState(!!outside_school);
    const [meetingAdvisor, setMeetingAdvisor] = useState(advisor || "");

    const [advisorNeeded, setAdvisorNeeded] = useState<boolean>(false);

    /* date inputs */
    const [startTime, setStartTime] = useState<Dayjs | null>(
        start ? isoToWallClock(start) : getDefaultStartTime(),
    );
    const [endTime, setEndTime] = useState<Dayjs | null>(
        end ? isoToWallClock(end) : getDefaultEndTime(),
    );
    // cleared times come back on this day, not today
    const [day, setDay] = useState<Dayjs>(
        () => startTime ?? endTime ?? dayjs(),
    );
    const onDay = (t: Dayjs | null) =>
        t && t.year(day.year()).month(day.month()).date(day.date());

    const [virtualConfirmed, setVirtualConfirmed] = useState(false);
    const [virtualTouched, setVirtualTouched] = useState(false);
    const [outsideConfirmed, setOutsideConfirmed] = useState(false);
    const [outsideTouched, setOutsideTouched] = useState(false);
    const [notifyMembers, setNotifyMembers] = useState(true);

    /* room shares: a co-host meeting follows its host's room and time */
    const isCoHost = !!hostMeetingId;
    const { orgs } = useOrgList();
    const { partners, loaded: partnersLoaded } = useMeetingPartners(id);
    const hostClub = partners.find((partner) => partner.is_host);
    const coHosts = partners.filter((partner) => !partner.is_host);
    const { data: invites, error: invitesError } = useRoomShareInvites(
        id && !isCoHost ? organization.id : null,
    );
    /* the picker waits for the current shares, so the slots are right */
    const sharesLoaded =
        !id || (partnersLoaded && invites !== undefined && !invitesError);
    const started = !!start && new Date(start) <= new Date();
    const pending = (invites?.outgoing ?? []).filter(
        (invite) => invite.host_meeting_id === id,
    );
    const [shareWith, setShareWith] = useState<string[]>([]);
    const shareSlots = MAX_SHARE_CLUBS - coHosts.length - pending.length;
    const taken = new Set([
        organization.id,
        ...coHosts.map((club) => club.organization_id),
        ...pending.map((invite) => invite.club.id),
    ]);
    /* only clubs that can schedule meetings */
    const shareable = (orgs ?? []).filter(
        (club) =>
            !taken.has(club.id) &&
            ["UNLOCKED", "ADMIN"].includes(club.state ?? ""),
    );
    const shareNames = shareWith
        .filter((name) => shareable.some((club) => club.name === name))
        .slice(0, Math.max(shareSlots, 0));
    const shareIds = shareNames
        .map((name) => shareable.find((club) => club.name === name)?.id)
        .filter((clubId): clubId is number => !!clubId);
    const clubName = (clubId: number) =>
        orgs?.find((club) => club.id === clubId)?.name ?? "a club";
    const [confirmRemove, setConfirmRemove] = useState<{
        id: number;
        name: string;
    } | null>(null);

    /* inviteOnly: a Withdraw never cancels a club that already accepted */
    const removeShare = async (
        orgId: number,
        name: string,
        inviteOnly = false,
    ) => {
        const { error } = await roomShare({
            action: "remove",
            host_meeting_id: id,
            organization_id: orgId,
            invite_only: inviteOnly,
        });
        refreshRoomShares();
        if (error) {
            enqueueSnackbar(
                (await functionErrorText(error)) ||
                    `Could not remove ${name}. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }
        enqueueSnackbar(
            inviteOnly ? `Withdrew ${name}'s invite.` : `Removed ${name}.`,
            { variant: "success" },
        );
    };

    const [faculty, setFaculty] = useState<
        (FacultyOption & { firstName: string; lastName: string })[]
    >([]);
    const [facultyLoaded, setFacultyLoaded] = useState(false);
    const [facultyFailed, setFacultyFailed] = useState(false);
    const [advisorTouched, setAdvisorTouched] = useState(false);
    const unregisteredAdvisor =
        facultyLoaded &&
        meetingAdvisor !== "" &&
        !faculty.some((member) => member.name === meetingAdvisor);
    const advisorInvalid =
        advisorNeeded &&
        (meetingAdvisor.trim() === "" || !facultyLoaded || unregisteredAdvisor);
    const clubAdvisorIds = new Set(
        (organization.memberships || [])
            .filter((member) => member.role === "ADVISOR" && member.active)
            .map((member) => member.users?.id),
    );
    const charterAdvisorEmail = (organization.faculty_email || "")
        .trim()
        .toLowerCase();
    const isClubAdvisor = (member: { id: number; email: string }) =>
        clubAdvisorIds.has(member.id) ||
        (charterAdvisorEmail !== "" &&
            member.email?.trim().toLowerCase() === charterAdvisorEmail);
    const sortedFaculty = [...faculty].sort(
        (a, b) =>
            a.lastName.localeCompare(b.lastName, undefined, {
                sensitivity: "base",
            }) ||
            a.firstName.localeCompare(b.firstName, undefined, {
                sensitivity: "base",
            }),
    );
    const groupedFaculty: FacultyOption[] = sortedFaculty.some((member) =>
        isClubAdvisor(member),
    )
        ? [
              ...sortedFaculty
                  .filter((member) => isClubAdvisor(member))
                  .map((member) => ({
                      ...member,
                      group: "Advisors of this club",
                  })),
              ...sortedFaculty
                  .filter((member) => !isClubAdvisor(member))
                  .map((member) => ({ ...member, group: "All faculty" })),
          ]
        : sortedFaculty;
    const advisorOptions: FacultyOption[] = unregisteredAdvisor
        ? [{ id: -1, name: meetingAdvisor, email: "" }, ...groupedFaculty]
        : groupedFaculty;
    const [allRooms, setAllRooms] = useState<Room[]>([]);
    const [roomGrants, setRoomGrants] = useState<
        { room_id: number; organization_id: number }[]
    >([]);
    const [availableRooms, setAvailableRooms] = useState<Room[]>([]);

    // fixes select menu item bug where it is trying to map over undefined rooms
    const [loading, setLoading] = useState(true);

    /* Filtering out rooms that are taken for that day */
    useEffect(() => {
        const fetchRooms = async () => {
            const data = await fetchCached(
                hashKey(scope, ["rooms"]),
                async () => unwrap(await supabase.from("rooms").select()),
                LIST_STALE,
            );

            if (!data) {
                enqueueSnackbar(
                    `Error fetching rooms. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            const grantsData = await fetchCached(
                hashKey(scope, ["roomGrants"]),
                async () =>
                    unwrap(
                        await supabase
                            .from("room_grants")
                            .select("room_id, organization_id"),
                    ),
                LIST_STALE,
            );

            if (!grantsData) {
                enqueueSnackbar(
                    `Error fetching rooms. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            setRoomGrants(grantsData || []);
            setAllRooms(() => {
                setLoading(false);
                return [...(data as Room[])].sort(sortRooms);
            });
        };

        fetchRooms();
    }, [scope, enqueueSnackbar]);

    useEffect(() => {
        const fetchFaculty = async () => {
            const data = await fetchCached(
                hashKey(scope, ["faculty"]),
                async () =>
                    unwrap(
                        await supabase
                            .from("users")
                            .select("id, first_name, last_name, email")
                            .eq("is_faculty", true)
                            .order("last_name")
                            .returns<
                                Pick<
                                    User,
                                    "id" | "first_name" | "last_name" | "email"
                                >[]
                            >(),
                    ),
                LIST_STALE,
            );

            if (!data) {
                setFacultyFailed(true);
                enqueueSnackbar(
                    `Error fetching faculty. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            setFaculty(
                data.map((user) => ({
                    id: user.id,
                    name: `${user.first_name} ${user.last_name}`.trim(),
                    email: user.email,
                    firstName: user.first_name,
                    lastName: user.last_name,
                })),
            );
            setFacultyLoaded(true);
        };

        fetchFaculty();
    }, [scope, enqueueSnackbar]);

    useEffect(() => {
        let stale = false;
        const filterRooms = async () => {
            if (isCoHost) {
                setAvailableRooms(
                    allRooms.filter((room) => room.id === room_id),
                );
                return;
            }
            if (!startTime || !endTime) return; // can't filter without these bounds

            /*
      get ids of rooms that are booked.
      there is a special case when we fetch an existing booked room from save
      */
            type RoomMeta = {
                room_id: number;
                meeting_id: number;
            };

            const [
                { data: bookedRoomsRaw, error },
                { data: blocks, error: blocksError },
            ] = await Promise.all([
                supabase
                    .rpc("get_booked_rooms", {
                        meeting_start: wallClockToISO(startTime),
                        meeting_end: wallClockToISO(endTime),
                    })
                    .returns<RoomMeta[]>(),
                supabase
                    .from("room_blocks")
                    .select("room_id")
                    .gte("blocked_on", startTime.format("YYYY-MM-DD"))
                    .lte(
                        "blocked_on",
                        endTime.subtract(1, "minute").format("YYYY-MM-DD"),
                    ),
            ]);
            if (stale) return;

            if (error || blocksError) {
                enqueueSnackbar(
                    `Error fetching booked rooms. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            const bookedRooms: RoomMeta[] = Array.isArray(bookedRoomsRaw)
                ? bookedRoomsRaw
                : [];

            const filteredBookedRooms = id
                ? bookedRooms.filter((meta) => meta.meeting_id !== id)
                : bookedRooms;

            /*
            room is available if:
            - it does not exist in booked rooms
            - the day of the start time (mon-fri) is included within the room's available days
            */
            const days: Room["available_days"] = [
                "SUNDAY",
                "MONDAY",
                "TUESDAY",
                "WEDNESDAY",
                "THURSDAY",
                "FRIDAY",
                "SATURDAY",
            ];

            /* a meeting keeps its own room (blocked, Force Reserved or on a
            day that became AIS) while it stays on the same days, like the server */
            const keepsRoom = (roomIdToCheck: number) =>
                !!id &&
                roomIdToCheck === room_id &&
                !!start &&
                !!end &&
                !startTime.isBefore(isoToWallClock(start), "day") &&
                !endTime
                    .subtract(1, "minute")
                    .isAfter(isoToWallClock(end).subtract(1, "minute"), "day");

            const blockedRoomIds = (blocks ?? [])
                .map((block) => block.room_id)
                .filter((blockedId) => !keepsRoom(blockedId));

            const availRooms = allRooms.filter((room) => {
                if (blockedRoomIds.includes(room.id)) return false;
                if (
                    ~filteredBookedRooms.findIndex(
                        (meta) => meta.room_id === room.id,
                    )
                ) {
                    return false;
                }
                if (keepsRoom(room.id)) return true;

                const hasGrant = roomGrants.some(
                    (grant) =>
                        grant.room_id === room.id &&
                        grant.organization_id === organization.id,
                );

                const day = days[startTime!.day()];
                if (day === "SATURDAY" || day === "SUNDAY") return false;

                return (
                    (hasGrant || room.available_days.includes(day)) &&
                    !room.ais_days?.includes(days[startTime!.day()])
                );
            });

            // check if the currently selected room id is no longer valid
            /* NOTE: if a meeting is invalid because of some update on the backend,
            it'll still show the room but once u click into it, it'll only show virtual.
            */
            if (
                !loading &&
                roomId &&
                !~availRooms.findIndex((meta) => meta.id === roomId)
            ) {
                setRoomId(undefined);
                enqueueSnackbar(
                    "That room isn't free at this time, so the meeting is now virtual. Pick another room or change the time.",
                    { variant: "warning" },
                );
            }

            setAvailableRooms(availRooms);
        };

        filterRooms();
        return () => {
            stale = true;
        };
    }, [
        loading,
        allRooms,
        id,
        roomId,
        startTime,
        endTime,
        enqueueSnackbar,
        roomGrants,
        organization.id,
        room_id,
        start,
        end,
        isCoHost,
    ]);

    useEffect(() => {
        let stale = false;
        const checkAdvisorNeeded = async () => {
            if (!roomId || isCoHost) {
                setAdvisorNeeded(false);
                return;
            }

            const { data, error } = await supabase
                .from("rooms")
                .select("id, approval_required")
                .eq("id", roomId)
                .single();

            if (stale) return;
            if (error || !data) {
                return enqueueSnackbar("Error checking room floor.", {
                    variant: "error",
                });
            }

            setAdvisorNeeded(data.approval_required === true);
        };

        checkAdvisorNeeded();
        return () => {
            stale = true;
        };
    }, [roomId, isCoHost, enqueueSnackbar]);

    const handleSave = async () => {
        let supabaseReturn;

        let isInsert = false;

        if (!meetingTitle.trim()) {
            enqueueSnackbar("Missing meeting title.", { variant: "error" });
            return;
        }

        if (!startTime) {
            enqueueSnackbar("Missing start time for meeting.", {
                variant: "error",
            });
            return;
        }

        if (!endTime) {
            enqueueSnackbar("Missing end time for meeting.", {
                variant: "error",
            });
            return;
        }

        /* compare real instants, the picker values are New York wall clock times */
        const startInstant = dayjs(wallClockToISO(startTime));
        const endInstant = dayjs(wallClockToISO(endTime));

        if (endInstant.isBefore(startInstant)) {
            enqueueSnackbar(
                "Meeting start time cannot be after meeting end time.",
                { variant: "error" },
            );
            return;
        }

        if (endInstant.diff(startInstant, "minute") < 30) {
            enqueueSnackbar("Meeting duration must be at least 30 minutes.", {
                variant: "error",
            });
            return;
        }

        const keepsStartOfRunningMeeting =
            !!id &&
            !!start &&
            startInstant.isSame(dayjs(start)) &&
            endInstant.isAfter(dayjs());

        if (
            !isCoHost &&
            !hasPermission(user, "ADMIN", "CLUBS") &&
            !keepsStartOfRunningMeeting &&
            startInstant.isBefore(dayjs())
        ) {
            enqueueSnackbar("Meeting cannot be scheduled in the past.", {
                variant: "error",
            });
            return;
        }

        if (!isCoHost && outsideSchool && !outsideConfirmed) {
            setOutsideTouched(true);
            enqueueSnackbar(
                "Confirm that the advisor will get approval for this outside-of-school meeting.",
                { variant: "error" },
            );
            return;
        }

        if (!isCoHost && !roomId && !outsideSchool && !virtualConfirmed) {
            setVirtualTouched(true);
            enqueueSnackbar(
                "Confirm that this virtual meeting won't be held in person.",
                { variant: "error" },
            );
            return;
        }

        if (advisorNeeded && !facultyLoaded) {
            enqueueSnackbar(
                facultyFailed
                    ? "The faculty list could not be loaded, so this room cannot be booked right now. Reopen this window to try again."
                    : "The faculty list is still loading. Try again in a moment.",
                { variant: "error" },
            );
            return;
        }

        if (advisorInvalid) {
            setAdvisorTouched(true);
            enqueueSnackbar(
                "Meeting in this room requires a faculty advisor. Choose one from the list.",
                {
                    variant: "error",
                },
            );
            return;
        }

        if (id) {
            // update; a co-host's room, time and advisor come from its host
            supabaseReturn = await supabase.functions.invoke("edit-meeting", {
                body: {
                    organization_id: organization.id,
                    id,
                    title: meetingTitle.trim(),
                    description: meetingDesc,
                    ...(isCoHost
                        ? {}
                        : {
                              room_id: roomId || null,
                              outside_school: outsideSchool,
                              start_time: wallClockToISO(startTime),
                              end_time: wallClockToISO(endTime),
                              advisor: meetingAdvisor.trim(),
                          }),
                    silent: !notifyMembers,
                },
            });
        } else {
            // create
            isInsert = true;
            supabaseReturn = await supabase.functions.invoke("create-meeting", {
                body: {
                    organization_id: organization.id,
                    title: meetingTitle.trim(),
                    description: meetingDesc,
                    room_id: roomId || null,
                    outside_school: outsideSchool,
                    start_time: wallClockToISO(startTime),
                    end_time: wallClockToISO(endTime),
                    advisor: meetingAdvisor.trim(),
                    silent: !notifyMembers,
                    share_with: shareIds,
                },
            });
        }
        if (supabaseReturn.error) {
            const error = await functionErrorText(supabaseReturn.error);
            let message = `Contact ${SUPPORT_EMAIL} for support.`;
            if (error) {
                message = error;
            }
            enqueueSnackbar(
                (isInsert
                    ? "Error creating meeting. "
                    : "Error saving meeting. ") + message,
                {
                    variant: "error",
                },
            );
            return;
        }

        let shareError: string | null =
            supabaseReturn.data?.share_error ?? null;
        let invited: number[] = supabaseReturn.data?.invited ?? [];
        /* invites added to a meeting that already exists */
        if (!isInsert && !isCoHost && shareIds.length) {
            const { data, error } = await roomShare({
                action: "invite",
                host_meeting_id: id,
                organization_ids: shareIds,
            });
            if (error) {
                shareError =
                    (await functionErrorText(error)) ||
                    "The invites could not be sent.";
            }
            invited = data?.invited ?? [];
        }
        // pending invites show this meeting's title and time
        refreshRoomShares();

        if (shareError) {
            enqueueSnackbar(
                `${isInsert ? "Meeting created" : "Meeting updated"}, but: ${shareError}`,
                { variant: "warning" },
            );
        } else if (invited.length) {
            enqueueSnackbar(
                `${isInsert ? "Meeting created" : "Meeting updated"}! Invites sent to ${invited.map(clubName).join(", ")}.`,
                { variant: "success" },
            );
        } else if (isInsert) {
            enqueueSnackbar("Meeting created!", { variant: "success" });
        } else {
            enqueueSnackbar("Meeting updated!", { variant: "success" });
        }

        onSave(
            {
                ...(supabaseReturn.data as Partial<Meeting>),
                host_meeting_id: hostMeetingId ?? null,
            },
            isInsert,
        );
        onClose();
    };

    return (
        <ContentDialog
            open={open}
            onClose={onClose}
            title={`${id ? "Update" : "Create"} Meeting`}
            actions={
                <>
                    <AsyncButton onClick={onClose}>Cancel</AsyncButton>
                    <AsyncButton onClick={handleSave}>Save</AsyncButton>
                </>
            }
        >
            <div className="w-full flex flex-col gap-3 pt-2 pb-3 sm:flex-row sm:items-center sm:gap-2.5 sm:py-0 sm:h-[80px]">
                <TextField
                    value={meetingTitle}
                    onChange={(event: ChangeEvent<HTMLInputElement>) =>
                        setMeetingTitle(event.target.value)
                    }
                    label="Title"
                    sx={{ width: "100%", height: "60px" }}
                />
                {!isCoHost && (
                    <div className="w-full shrink-0 sm:w-48">
                        <SelectField
                            value={
                                loading
                                    ? ""
                                    : outsideSchool
                                      ? "outside"
                                      : String(roomId)
                            }
                            label="Room"
                            onChange={(next) => {
                                setOutsideSchool(next === "outside");
                                setRoomId(Number(next) || undefined);
                            }}
                            options={[
                                { value: "undefined", label: "Virtual" },
                                { value: "outside", label: OUTSIDE_SCHOOL },
                                ...availableRooms.map((room) => ({
                                    value: String(room.id),
                                    label: room.name,
                                })),
                            ]}
                            sx={{ width: "100%", height: "60px" }}
                        />
                    </div>
                )}
            </div>

            {isCoHost && (
                <div className="mb-3 rounded-lg bg-layer-2 px-3 py-3">
                    <p className="mb-2 text-sm text-typography-2">
                        <i aria-hidden="true" className="bx bx-group mr-1" />
                        {hostClub
                            ? `${hostClub.name} is sharing this ${room_id ? "room" : "meeting"} with you. Only ${hostClub.name} can change the room, time or advisor.`
                            : `This ${room_id ? "room" : "meeting"} is shared by another club. Only that club can change the room, time or advisor.`}
                    </p>
                    {start && end && (
                        <MeetingChips
                            start_time={start}
                            end_time={end}
                            room_name={
                                outside_school
                                    ? OUTSIDE_SCHOOL
                                    : allRooms.find(
                                          (room) => room.id === room_id,
                                      )?.name
                            }
                            align="start"
                        />
                    )}
                </div>
            )}

            {!isCoHost && !roomId && !outsideSchool && !loading && (
                <div className="mb-3">
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-layer-2 px-3 py-2.5">
                        <span className="mt-0.5 shrink-0">
                            <CheckboxInput
                                checked={virtualConfirmed}
                                onChange={(checked) => {
                                    setVirtualConfirmed(checked);
                                    setVirtualTouched(true);
                                }}
                                label="Confirm this meeting is virtual"
                            />
                        </span>
                        <span className="text-sm text-black/60 scheme-dark:text-white/70">
                            I confirm this meeting is virtual. The Club will not
                            meet in or list a room or location that isn&apos;t
                            virtual, unless otherwise approved by faculty or
                            administration. Doing so will result in a strike.
                        </span>
                    </label>
                    {virtualTouched && !virtualConfirmed && (
                        <p
                            role="alert"
                            className="mx-3.5 mt-[3px] text-[0.75rem] leading-[1.66] text-[#d32f2f] scheme-dark:text-[#f44336]"
                        >
                            Required for virtual meetings.
                        </p>
                    )}
                </div>
            )}

            {!isCoHost && outsideSchool && !loading && (
                <div className="mb-3">
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-layer-2 px-3 py-2.5">
                        <span className="mt-0.5 shrink-0">
                            <CheckboxInput
                                checked={outsideConfirmed}
                                onChange={(checked) => {
                                    setOutsideConfirmed(checked);
                                    setOutsideTouched(true);
                                }}
                                label="Confirm the advisor will get approval"
                            />
                        </span>
                        <span className="text-sm text-black/60 scheme-dark:text-white/70">
                            <OutsideSchoolNotice />
                        </span>
                    </label>
                    {outsideTouched && !outsideConfirmed && (
                        <p
                            role="alert"
                            className="mx-3.5 mt-[3px] text-[0.75rem] leading-[1.66] text-[#d32f2f] scheme-dark:text-[#f44336]"
                        >
                            Required for meetings outside of school.
                        </p>
                    )}
                </div>
            )}

            {!isCoHost && (
                <>
                    <FacultySelect
                        label="Faculty Advisor Present"
                        options={advisorOptions}
                        value={meetingAdvisor}
                        onChange={setMeetingAdvisor}
                        required={advisorNeeded}
                        error={advisorTouched && advisorInvalid}
                        helperText={
                            advisorTouched && advisorInvalid && facultyLoaded
                                ? "Choose a faculty advisor from the list."
                                : advisorNeeded && facultyFailed
                                  ? "The faculty list could not be loaded."
                                  : advisorNeeded && !facultyLoaded
                                    ? "Loading the faculty list..."
                                    : unregisteredAdvisor
                                      ? "This advisor is not a registered faculty member. Choose one from the list."
                                      : advisorNeeded
                                        ? "A faculty advisor is required for this room."
                                        : undefined
                        }
                    />

                    <DateField
                        label="Meeting Day"
                        value={startTime ?? endTime ?? day}
                        onChange={(next) => {
                            if (!next?.isValid()) return;
                            const move = (t: Dayjs | null) =>
                                t &&
                                t
                                    .year(next.year())
                                    .month(next.month())
                                    .date(next.date());
                            setDay(next);
                            setStartTime(move(startTime));
                            setEndTime(move(endTime));
                        }}
                        sx={{
                            width: "100%",
                            marginTop: "10px",
                            marginBottom: "10px",
                        }}
                    />
                    <div className="grid w-full grid-cols-2 gap-2.5">
                        <TimeField
                            label="Start"
                            value={startTime}
                            onChange={(t) => setStartTime(onDay(t))}
                        />

                        <TimeField
                            label="End"
                            value={endTime}
                            onChange={(t) => setEndTime(onDay(t))}
                        />
                    </div>
                </>
            )}
            <TextField
                value={meetingDesc}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                    setMeetingDesc(event.target.value)
                }
                label="Description"
                fullWidth
                multiline
                sx={{ marginTop: "16px" }}
            />
            {!isCoHost && (
                <div className="mt-4">
                    {(coHosts.length > 0 || pending.length > 0) && (
                        <ul className="mb-3 flex flex-col gap-px overflow-hidden rounded-lg">
                            {[
                                ...coHosts.map((club) => ({
                                    id: club.organization_id,
                                    name: club.name,
                                    status: "Sharing",
                                    action: "Remove",
                                })),
                                ...pending.map((invite) => ({
                                    id: invite.club.id,
                                    name: invite.club.name,
                                    status: "Invited",
                                    action: "Withdraw",
                                })),
                            ].map((club) => (
                                <li
                                    key={club.id}
                                    className="flex items-center justify-between gap-3 bg-layer-2 px-3 py-2"
                                >
                                    <span className="min-w-0 truncate">
                                        {club.name}{" "}
                                        <span className="text-sm text-typography-2">
                                            · {club.status}
                                        </span>
                                    </span>
                                    <AsyncButton
                                        aria-label={`${club.action} ${club.name}`}
                                        onClick={() =>
                                            club.action === "Remove"
                                                ? setConfirmRemove(club)
                                                : removeShare(
                                                      club.id,
                                                      club.name,
                                                      true,
                                                  )
                                        }
                                    >
                                        {club.action}
                                    </AsyncButton>
                                </li>
                            ))}
                        </ul>
                    )}
                    {shareSlots > 0 && sharesLoaded && !started && (
                        <TagField
                            label={
                                roomId
                                    ? "Share this room with"
                                    : "Share this meeting with"
                            }
                            value={shareNames}
                            onChange={(next) =>
                                setShareWith(next.slice(0, shareSlots))
                            }
                            options={shareable.map((club) => club.name)}
                            helperText={`Up to ${MAX_SHARE_CLUBS} clubs. Each gets a request on its Scheduler page and, if it accepts, its own meeting at the same time. Only your club can change the room or time.`}
                        />
                    )}
                </div>
            )}
            <UserDialog
                title={`Remove ${confirmRemove?.name ?? "club"}?`}
                description={`${confirmRemove?.name ?? "The club"}'s meeting will be cancelled and its members emailed. Its attendance for this meeting is deleted.`}
                open={!!confirmRemove}
                onClose={() => setConfirmRemove(null)}
                onConfirm={async () => {
                    if (confirmRemove) {
                        await removeShare(confirmRemove.id, confirmRemove.name);
                    }
                    setConfirmRemove(null);
                }}
                confirmText="Remove"
            />
            <SwitchField
                checked={notifyMembers}
                onChange={setNotifyMembers}
                className="mt-2.5"
                label="Notify members"
            />
            <p className="mt-1 text-sm text-typography-2">
                Faculty advisors are always notified.
            </p>
        </ContentDialog>
    );
};

export default AdminUpsertMeeting;
