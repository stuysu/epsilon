import React, { useContext, useState } from "react";
import { meetingRoomName } from "../../components/MeetingChips";
import OrgContext from "../../../../../contexts/OrgContext";
import UserContext from "../../../../../contexts/UserContext";
import AdminUpsertMeeting from "../components/AdminUpsertMeeting";

import { supabase } from "../../../../../lib/supabaseClient";
import { useSnackbar } from "notistack";
import OrgMeeting from "../../components/OrgMeeting";

import AsyncButton from "../../../../../components/ui/buttons/AsyncButton";
import ContentUnavailable from "../../../../../components/ui/content/ContentUnavailable";
import ItemList from "../../../../../components/ui/lists/ItemList";
import { MeetingRequirements } from "../../components/MeetingSideCards";
import MeetingSearch, {
    arrangeMeetings,
    MeetingFilter,
    MeetingSort,
} from "../../components/MeetingSearch";
import { SUPPORT_EMAIL } from "../../../../../config/constants";
import { functionErrorText } from "../../../../../utils/FunctionErrors";
import RoomShareRequests from "../components/RoomShareRequests";
import { refreshRoomShares, useSharePartnersState } from "../../roomShare";
import hasPermission from "../../../../../utils/hasPermission";

const Scheduler = () => {
    const organization = useContext(OrgContext);
    const user = useContext(UserContext);
    const { enqueueSnackbar } = useSnackbar();
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<MeetingSort>("newest");
    const [filter, setFilter] = useState<MeetingFilter>("all");
    const rows = arrangeMeetings(organization.meetings, query, sort, filter);
    const { byMeeting: partners, loaded: partnersLoaded } =
        useSharePartnersState(organization.meetings.map((m) => m.id));

    const [editState, setEditState] = useState<{
        id: number | undefined;
        title: string | undefined;
        description: string | undefined;
        start: string | undefined;
        end: string | undefined;
        room: number | undefined;
        outsideSchool: boolean;
        advisor: string | undefined;
        hostMeetingId?: number | null;
        editing: boolean;
    }>({
        id: undefined,
        title: undefined,
        description: undefined,
        start: undefined,
        end: undefined,
        room: undefined,
        outsideSchool: false,
        advisor: undefined,
        editing: false,
    });

    if (!["UNLOCKED", "ADMIN"].includes(organization.state))
        return (
            <ContentUnavailable
                icon="bx-no-entry"
                iconColor="text-red"
                title="Cannot Schedule Meetings"
                description="This Club does not yet meet the requirements to hold meetings."
            />
        );

    // only site admins and Clubs staff can change or delete a meeting that has ended
    const locked = (meeting: Partial<Meeting>) =>
        !hasPermission(user, "ADMIN", "CLUBS") &&
        !!meeting.end_time &&
        new Date(meeting.end_time) <= new Date();

    const renderMeeting = (meeting: Partial<Meeting>) => (
        <OrgMeeting
            key={meeting.id}
            id={meeting.id}
            title={meeting.title}
            description={meeting.description}
            start_time={meeting.start_time}
            end_time={meeting.end_time}
            room_name={meetingRoomName(meeting)}
            outside_school={meeting.outside_school}
            org_name={organization.name}
            org_picture={organization.picture || ""}
            advisor={meeting.advisor}
            shared_with={meeting.id ? partners.get(meeting.id) : undefined}
            shareUnknown={!partnersLoaded && !meeting.host_meeting_id}
            onEdit={
                locked(meeting)
                    ? undefined
                    : () =>
                          setEditState({
                              id: meeting.id,
                              title: meeting.title,
                              description: meeting.description,
                              start: meeting.start_time,
                              end: meeting.end_time,
                              room: meeting.rooms?.id,
                              outsideSchool: !!meeting.outside_school,
                              advisor: meeting.advisor,
                              hostMeetingId: meeting.host_meeting_id,
                              editing: true,
                          })
            }
            onDelete={
                locked(meeting)
                    ? undefined
                    : async (silentDelete: boolean) => {
                          const { error } = await supabase.functions.invoke(
                              "delete-meeting",
                              {
                                  body: {
                                      id: meeting.id,
                                      silent: silentDelete,
                                  },
                              },
                          );

                          if (error) {
                              return enqueueSnackbar(
                                  (await functionErrorText(error)) ||
                                      `Error deleting meeting. Contact ${SUPPORT_EMAIL} for support.`,
                                  { variant: "error" },
                              );
                          }

                          organization.setOrg?.({
                              ...organization,
                              meetings: organization.meetings.filter(
                                  (m) => m.id !== meeting.id,
                              ),
                          });
                          refreshRoomShares();

                          enqueueSnackbar("Deleted Meeting!", {
                              variant: "success",
                          });
                      }
            }
        />
    );

    return (
        <div className={"w-full flex flex-col"}>
            <header className={"mb-6 mt-2"}>
                <section
                    className={
                        "mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
                    }
                >
                    <h1>Scheduler</h1>
                    <AsyncButton
                        isPrimary
                        onClick={() =>
                            setEditState({
                                id: undefined,
                                title: undefined,
                                description: undefined,
                                start: undefined,
                                end: undefined,
                                room: undefined,
                                outsideSchool: false,
                                advisor: undefined,
                                editing: true,
                            })
                        }
                    >
                        New Meeting
                    </AsyncButton>
                </section>
                <p>
                    Manage your meetings here. Meeting records must be kept up
                    to date in order to secure funding and avoid receiving
                    strikes.
                </p>
            </header>
            <RoomShareRequests />
            {organization.meetings.length === 0 ? (
                <ContentUnavailable
                    icon="bx-calendar"
                    iconColor="text-blue"
                    title="No Meetings Scheduled"
                    description="You have not scheduled any meetings yet. Use New Meeting to create one."
                />
            ) : (
                <>
                    <MeetingSearch
                        query={query}
                        onQueryChange={setQuery}
                        sort={sort}
                        onSortChange={setSort}
                        filter={filter}
                        onFilterChange={setFilter}
                    />
                    <ItemList height={"auto"}>
                        {rows.length === 0 && (
                            <p
                                className={
                                    "bg-layer-2 px-4 py-3 text-typography-2"
                                }
                            >
                                No meetings match your search.
                            </p>
                        )}
                        {rows.map(renderMeeting)}
                    </ItemList>
                </>
            )}
            <div className={"mt-8 xl:hidden"}>
                <MeetingRequirements />
            </div>

            {editState.editing && (
                <AdminUpsertMeeting
                    id={editState.id}
                    title={editState.title}
                    description={editState.description}
                    room_id={editState.room}
                    outside_school={editState.outsideSchool}
                    start={editState.start}
                    end={editState.end}
                    advisor={editState.advisor}
                    hostMeetingId={editState.hostMeetingId}
                    open={editState.editing}
                    onClose={() => {
                        setEditState({
                            id: undefined,
                            title: undefined,
                            description: undefined,
                            start: undefined,
                            end: undefined,
                            room: undefined,
                            outsideSchool: false,
                            advisor: undefined,
                            editing: false,
                        });
                    }}
                    onSave={(
                        saveState: Partial<Meeting>,
                        isInsert: boolean,
                    ) => {
                        if (isInsert) {
                            organization.setOrg?.({
                                ...organization,
                                meetings: [...organization.meetings, saveState],
                            });
                        } else {
                            organization.setOrg?.({
                                ...organization,
                                meetings: [
                                    ...organization.meetings.filter(
                                        (m) => m.id !== saveState.id,
                                    ),
                                    saveState,
                                ],
                            });
                        }
                    }}
                />
            )}
        </div>
    );
};

export default Scheduler;
