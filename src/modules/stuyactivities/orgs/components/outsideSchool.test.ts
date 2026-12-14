import { describe, expect, it } from "vitest";
import { meetingRoomName, OUTSIDE_SCHOOL } from "./MeetingChips";
import { arrangeMeetings } from "./MeetingSearch";

const meetings = [
    { title: "Trip", outside_school: true, rooms: null },
    { title: "Call", outside_school: false, rooms: null },
    { title: "Club", outside_school: false, rooms: { name: "303" } },
];

describe("outside of school meetings", () => {
    it("are labelled instead of shown as virtual", () => {
        expect(meetingRoomName(meetings[0])).toBe(OUTSIDE_SCHOOL);
        expect(meetingRoomName(meetings[1])).toBeUndefined();
        expect(meetingRoomName(meetings[2])).toBe("303");
    });

    it("count as in person", () => {
        const titles = (filter: "inPerson" | "virtual") =>
            arrangeMeetings(meetings, "", "name", filter).map((m) => m.title);
        expect(titles("inPerson")).toEqual(["Club", "Trip"]);
        expect(titles("virtual")).toEqual(["Call"]);
    });
});
