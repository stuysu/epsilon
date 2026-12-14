import { supabase } from "../../../lib/supabaseClient";
import useCachedQuery, {
    invalidate,
    unwrap,
} from "../../../lib/useCachedQuery";

export const MAX_SHARE_CLUBS = 3;

export type ShareClub = {
    id: number;
    name: string;
    url: string;
    picture: string | null;
};

export type IncomingInvite = {
    host_meeting_id: number;
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    advisor: string | null;
    outside_school?: boolean;
    room: { id: number; name: string } | null;
    host: ShareClub;
    invited_at: string;
};

export type OutgoingInvite = {
    host_meeting_id: number;
    title: string;
    start_time: string;
    end_time: string;
    outside_school?: boolean;
    room: { id: number; name: string } | null;
    club: ShareClub;
    invited_at: string;
};

export type SharePartner = {
    meeting_id: number;
    organization_id: number;
    name: string;
    url: string;
    picture: string | null;
    is_host: boolean;
};

const invitesKey = (orgId: number) => ["roomShareInvites", orgId];
const countsKey = ["roomShareCounts"];

/* a club's open invites, for its leaders */
export const useRoomShareInvites = (orgId: number | null) =>
    useCachedQuery<{ incoming: IncomingInvite[]; outgoing: OutgoingInvite[] }>(
        orgId ? invitesKey(orgId) : null,
        async () =>
            unwrap(
                await supabase.rpc("get_room_share_invites", {
                    org_id: orgId,
                }),
            ),
        { staleTime: 30_000 },
    );

/* open incoming invites per club the user leads */
export const useRoomShareCounts = (enabled: boolean) => {
    const { data } = useCachedQuery<
        { organization_id: number; invites: number }[]
    >(
        enabled ? countsKey : null,
        async () =>
            unwrap(await supabase.rpc("my_room_share_invite_counts")) ?? [],
        { staleTime: 60_000 },
    );
    return new Map(
        (data ?? []).map((row) => [row.organization_id, row.invites]),
    );
};

const usePartnerQuery = (meetingIds: (number | undefined)[]) => {
    const ids = [
        ...new Set(meetingIds.filter((id): id is number => !!id)),
    ].sort((a, b) => a - b);
    const { data, error } = useCachedQuery<SharePartner[]>(
        ids.length ? ["roomSharePartners", ids.join(",")] : null,
        async () =>
            unwrap(
                await supabase.rpc("get_room_share_partners", {
                    meeting_ids: ids,
                }),
            ) ?? [],
        { staleTime: 60_000 },
    );
    const byMeeting = new Map<number, SharePartner[]>();
    for (const partner of data ?? []) {
        const list = byMeeting.get(partner.meeting_id) ?? [];
        list.push(partner);
        byMeeting.set(partner.meeting_id, list);
    }
    return { byMeeting, loaded: !ids.length || data !== undefined, error };
};

/* the other clubs sharing each meeting, by meeting id */
export const useSharePartners = (meetingIds: (number | undefined)[]) =>
    usePartnerQuery(meetingIds).byMeeting;

/* the same, plus whether it loaded */
export const useSharePartnersState = (meetingIds: (number | undefined)[]) => {
    const { byMeeting, loaded, error } = usePartnerQuery(meetingIds);
    return { byMeeting, loaded: loaded && !error };
};

/* one meeting's partners, and whether they've loaded */
export const useMeetingPartners = (meetingId?: number) => {
    const { byMeeting, loaded, error } = usePartnerQuery([meetingId]);
    return {
        partners: byMeeting.get(meetingId ?? -1) ?? [],
        loaded: loaded && !error,
    };
};

/* "Shared with ..." for a host, "Hosted by ..." for a co-host */
export const shareLabel = (partners: SharePartner[]) => {
    const host = partners.find((partner) => partner.is_host);
    const others = partners
        .filter((partner) => !partner.is_host)
        .map((partner) => partner.name);
    if (!host) return `Shared with ${others.join(", ")}`;
    return `Hosted by ${host.name}${others.length ? ` with ${others.join(", ")}` : ""}`;
};

/* after any change, so lists, labels and badges catch up */
export const refreshRoomShares = () => {
    invalidate(["roomShareInvites"]);
    invalidate(countsKey);
    invalidate(["roomSharePartners"]);
};

export const roomShare = (body: Record<string, unknown>) =>
    supabase.functions.invoke("room-share", { body });
