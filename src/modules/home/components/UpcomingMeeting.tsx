import React, { useState } from "react";
import MeetingPreview from "../../../components/ui/overlays/MeetingPreview";
import MeetingChips from "../../stuyactivities/orgs/components/MeetingChips";
import { Avatar } from "radix-ui";
import pressable from "../../../utils/pressable";

const UpcomingMeeting = ({
    id,
    title,
    url,
    description,
    start_time,
    end_time,
    org_name,
    org_picture,
    room_name,
    outside_school,
    advisor,
}: {
    id: number;
    url: string;
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    org_name: string;
    org_picture: string;
    room_name?: string;
    outside_school?: boolean;
    advisor: string;
    sx?: object;
}) => {
    const [open, setOpen] = useState(false);

    return (
        <div className={"w-full cursor-pointer"}>
            <div
                className="overflow-scroll scrollbar-none flex max-lg:flex-col max-lg:items-start lg:flex-wrap gap-2 justify-between items-center bg-layer-2 transition-colors sm:hover:bg-layer-3 p-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1 focus-visible:-outline-offset-2"
                aria-haspopup="dialog"
                {...pressable(() => setOpen(true))}
            >
                <div className="relative flex min-w-0 gap-3 lg:min-w-56 lg:flex-1">
                    <div className="min-w-10 w-10 h-10 rounded-md overflow-hidden relative">
                        <Avatar.Root className="size-full">
                            <Avatar.Image
                                className="size-full object-cover"
                                src={org_picture}
                                alt={org_name}
                            />
                            <Avatar.Fallback
                                className="text-center size-full flex items-center justify-center bg-layer-3 text-xl relative pt-1 text-typography-1"
                                delayMs={600}
                            >
                                {(org_name || "O").charAt(0).toUpperCase()}
                            </Avatar.Fallback>
                        </Avatar.Root>
                    </div>

                    <div className="w-full min-w-0 pt-1 wrap-anywhere">
                        <h4>{title}</h4>
                        <p>{org_name}</p>
                    </div>
                </div>

                {/* wraps under the title only when even its narrowest form won't fit; then takes the room it needs before the title */}
                <div className="pointer-events-none w-fit min-w-0 max-w-full lg:ml-auto lg:min-w-min lg:max-w-fit lg:grow-100 lg:basis-0">
                    <MeetingChips
                        endFrom="lg"
                        start_time={start_time}
                        end_time={end_time}
                        room_name={room_name}
                    />
                </div>
            </div>

            <MeetingPreview
                id={id}
                url={url}
                title={title}
                open={open}
                description={description}
                startTime={start_time}
                endTime={end_time}
                organizationPicture={org_picture}
                organizationName={org_name}
                advisor={advisor}
                roomName={room_name}
                outsideSchool={outside_school}
                onClose={() => setOpen(false)}
            />
        </div>
    );
};

export default UpcomingMeeting;
