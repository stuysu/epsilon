import React, { useContext } from "react";
import { meetingRoomName } from "../components/MeetingChips";
import { Navigate } from "react-router-dom";
import OrgContext from "../../../../contexts/OrgContext";
import UserContext from "../../../../contexts/UserContext";

import OrgMeeting from "../components/OrgMeeting";
import { sortByDate } from "../../../../utils/DataFormatters";
import LoginGate from "../../../../components/ui/content/LoginGate";
import OrgInspector from "../components/OrgInspector";
import ContentUnavailable from "../../../../components/ui/content/ContentUnavailable";
import ItemList from "../../../../components/ui/lists/ItemList";
import hasPermission from "../../../../utils/hasPermission";

const Audit = () => {
    const organization: OrgContextType = useContext(OrgContext);
    const user = useContext(UserContext);

    if (!hasPermission(user, "ADMIN", "CLUBS"))
        return <Navigate to=".." replace />;

    return (
        <LoginGate page="audit this club">
            <h1 className="sr-only">Audit</h1>
            <section className={"mt-2"}>
                <div className={"xl:hidden mb-10 w-full"}>
                    <OrgInspector />
                </div>
                {organization.meetings.length > 0 ? (
                    <ItemList
                        height={"auto"}
                        title={"Audit Meeting Records"}
                        icon={"bx-calendar"}
                    >
                        {[...organization.meetings]
                            .sort(sortByDate)
                            .map((meeting) => (
                                <OrgMeeting
                                    key={meeting.id}
                                    id={meeting.id || -1}
                                    title={meeting.title || "No Title"}
                                    description={
                                        meeting.description || "No Description"
                                    }
                                    start_time={meeting.start_time || ""}
                                    end_time={meeting.end_time || ""}
                                    room_name={
                                        meetingRoomName(meeting) || "Virtual"
                                    }
                                    outside_school={meeting.outside_school}
                                    advisor={meeting.advisor}
                                    org_name={organization.name || "No Club"}
                                    org_picture={
                                        organization.picture || undefined
                                    }
                                />
                            ))}
                    </ItemList>
                ) : (
                    <ContentUnavailable
                        icon="bx-calendar-x"
                        iconColor="text-yellow"
                        headingLevel="h2"
                        title="No Meeting Records"
                        description="This Club has not yet held any meetings. Meeting records and audit results will be displayed here when they become available."
                    />
                )}
            </section>
        </LoginGate>
    );
};

export default Audit;
