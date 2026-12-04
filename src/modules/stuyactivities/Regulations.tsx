import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import usePageMeta from "../../utils/usePageMeta";
import AsyncButton from "../../components/ui/buttons/AsyncButton";
import { confirmRegulations } from "./regulationsConfirmed";

const ExtLink = ({ href, children }: { href: string; children: string }) => (
    <a href={href} target="_blank" rel="noreferrer">
        {children}
    </a>
);

const LINKS = {
    a601: "https://www.schools.nyc.gov/docs/default-source/default-document-library/a-601-english",
    a610: "https://www.schools.nyc.gov/docs/default-source/default-document-library/a-6103ae45a4a56ab4c6c900b3fefb4781a0e.pdf",
    chancellors:
        "https://www.schools.nyc.gov/about-us/policies/chancellors-regulations",
    socialMedia:
        "https://www.schools.nyc.gov/school-life/school-environment/digital-citizenship/social-media-guidelines-for-students",
    behavioral:
        "https://pwsblobprd.schools.nyc/prd-pws/docs/default-source/default-document-library/discipline-code-grades-6-12673a6c9353954084b0e8b4d0f7a8d84f.pdf",
    schoolPolicies:
        "https://talos.stuy.edu/cms/documents/6611/FINAL_SY26-27_SchoolPoliciesCombined_9.9.26.pdf",
    fundraising:
        "https://drive.google.com/file/d/13TR2iduHczZyA3Rj69dutsgpAgCBHdL_/view",
    treasuryMemo:
        "https://drive.google.com/file/d/1rOnFVZLkOUGFjJZcdQaIljjmwtwPYAwn/view",
};

const SECTIONS = [
    { id: "general", title: "General Guidance" },
    { id: "advisor", title: "Faculty Advisor" },
    { id: "activity", title: "Club Meetings" },
    { id: "online", title: "Online Meetings" },
    { id: "reservations", title: "Room Reservations and Usage" },
    { id: "speakers", title: "Guest Speakers" },
    { id: "funding", title: "Funding From SU Allocations" },
    { id: "finances", title: "Fundraising & Finances" },
];

const Email = ({ children }: { children: string }) => (
    <a href={`mailto:${children}`}>{children}</a>
);

const LIST_CLASS = "text mb-4 list-disc space-y-1 pl-6";

const Regulations = () => {
    usePageMeta(
        "StuySU Clubs & Pubs Regulations - Epsilon",
        "Official regulations for clubs at Stuyvesant High School, including guidelines for meetings, funding, and room usage.",
    );
    const navigate = useNavigate();
    // opened from the charter page, which waits for this confirmation
    const [searchParams] = useSearchParams();
    const confirming = searchParams.get("confirm") === "1";

    return (
        <div className={"p-10 max-sm:mb-32"}>
            <div
                className={
                    "flex sm:justify-center items-center w-full h-48 sm:h-96"
                }
            >
                <h1
                    className={
                        "w-2/3 bg-blend-color-dodge sm:text-8xl text-4xl sm:text-center font-light"
                    }
                >
                    Clubs & Pubs
                    <br />
                    Regulations
                </h1>
            </div>
            <div className={"flex flex-row sm:mx-5 justify-center"}>
                <div className={"w-1/4 sticky top-20 h-96 sm:block hidden"}>
                    <h4 className={"mb-3"}>Table of Contents</h4>
                    {/* 24px tall links, for touch */}
                    <ul
                        className={"space-y-1 [&_a]:inline-block [&_a]:min-h-6"}
                    >
                        {SECTIONS.map((section) => (
                            <li key={section.id}>
                                <p>
                                    <a href={`#${section.id}`}>
                                        {section.title}
                                    </a>
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
                <div
                    className={
                        "w-full sm:w-3/4 max-w-3xl pl-0 sm:pl-7 md:pl-14"
                    }
                >
                    <h4 className={"mb-3"} id={"general"}>
                        General Guidance
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            For any issues or difficulties with Epsilon, visit
                            the{" "}
                            <a
                                href="/activities-support"
                                target="_blank"
                                rel="noreferrer"
                            >
                                support page
                            </a>{" "}
                            or consult directly with a Student Union (SU)
                            representative.
                        </p>
                        <p className={"mb-4"}>
                            A club can operate only after its charter is
                            submitted to and approved by the Clubs & Pubs
                            administrators, Coordinator of Student Activities
                            (COSA), and the school administration.
                        </p>
                        <ul className={LIST_CLASS}>
                            <li>
                                Charters are reviewed on a fixed day each week
                                and may be approved only between September 1 and
                                January 31. Once a charter is approved, it
                                becomes visible on the Epsilon site and the club
                                leaders receive email confirmation.
                            </li>
                            <li>
                                Every club must have at least two leaders—either
                                two co‑presidents or a president and
                                vice‑president—and must meet at least once per
                                month, in person or online, with each meeting
                                registered on Epsilon.
                            </li>
                            <li>
                                Clubs inactive for more than one month risk
                                suspension or revocation of their charter.
                            </li>
                            <li>
                                The SU may merge clubs with substantially
                                similar missions, may suspend any club that
                                violates its charter, and requires that all
                                charter changes receive prior approval from the
                                Clubs & Pubs department.
                            </li>
                        </ul>
                        <p className={"mb-4"}>
                            Clubs are school-sponsored, which requires them to
                            follow the rules and regulations as specified by the
                            NYCPS and Stuyvesant High School. Every club must
                            comply with:
                        </p>
                        <ul className={LIST_CLASS}>
                            <li>
                                <ExtLink href={LINKS.a601}>
                                    Chancellor’s Regulation A‑601
                                </ExtLink>{" "}
                                and all other{" "}
                                <ExtLink href={LINKS.chancellors}>
                                    Chancellor’s Regulations
                                </ExtLink>
                            </li>
                            <li>
                                <ExtLink href={LINKS.socialMedia}>
                                    NYCPS Social Media Guidelines for Students
                                </ExtLink>
                            </li>
                            <li>
                                <ExtLink href={LINKS.behavioral}>
                                    Citywide Behavioral Expectations
                                </ExtLink>
                            </li>
                            <li>
                                <ExtLink href={LINKS.schoolPolicies}>
                                    Stuyvesant School Policies
                                </ExtLink>
                            </li>
                        </ul>
                        <p className={"mb-4"}>
                            It is the responsibility of the club (its leaders
                            and members) to adhere to the rules and regulations
                            stipulated above for all club meetings, both in
                            person and online. Any events, in person and online,
                            that cause disruption, misrepresent Stuyvesant High
                            School, and/or are not approved or supported by the
                            school will result in a strike and/or violation,
                            which could lead to immediate suspension or
                            revocation of the club charter. The Clubs & Pubs
                            administrators, Coordinator of Student Activities
                            (COSA), and the school administration will determine
                            appropriate action to be taken in response to a
                            violation(s) by the club.
                        </p>
                        <p className={"mb-4"}>
                            Clubs should be particularly mindful of posting on
                            social media including photos of members, other
                            students, or staff without media consent, posts that
                            do not comply with the{" "}
                            <ExtLink href={LINKS.socialMedia}>
                                NYCPS Social Media Guidelines for Students
                            </ExtLink>{" "}
                            and other NYCPS and Stuyvesant rules and regulations
                            stipulated above, and/or posts that may cause
                            substantial disruptions to the educational
                            environment.
                        </p>
                        <p className={"mb-4"}>
                            Finally, every club must maintain at least ten
                            official, active members, not counting faculty
                            advisors, after each Club Pub fair. Features such as
                            scheduling meetings and creating posts are only
                            available to clubs with at least ten members.
                        </p>
                        <p>
                            Any violation of the Clubs & Pubs Regulations may
                            result in a strike unless otherwise noted; three
                            strikes—regardless of cause—revoke the charter and
                            cannot be appealed.
                        </p>
                    </div>

                    <h4 className={"mb-3"} id={"advisor"}>
                        Faculty Advisor
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            Every club must have a faculty advisor as per{" "}
                            <ExtLink href={LINKS.a601}>
                                Chancellor’s Regulation A‑601
                            </ExtLink>
                            . The faculty advisor provides support and guidance
                            for the club and its events. A faculty advisor must
                            be identified and confirmed each school year via
                            notification and agreement to serve as advisor for
                            the club. Notification and agreement to serve as the
                            club advisor must be provided each year to the Clubs
                            & Pubs administrators, Coordinator of Student
                            Activities (COSA), and the school administration via
                            a charter renewal form (available in Spring).
                        </p>
                        <p>
                            If a club has difficulty identifying and securing a
                            faculty advisor, the club leadership should consult
                            with the Clubs & Pubs administrators and the
                            Coordinator of Student Activities (COSA) to
                            determine possible options. The COSA will work with
                            the school administration to determine possible next
                            steps if a faculty advisor cannot be secured.
                        </p>
                    </div>

                    <h4 className={"mb-3"} id={"activity"}>
                        Club Meetings
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            All meetings are subject to audit by an SU Auditor,
                            who reports to the directors of the SU Clubs & Pubs
                            department.
                        </p>
                        <p className={"mb-4"}>
                            Meetings must remain orderly and respectful.
                            Complaints by staff or SU Auditors concerning
                            inappropriate behavior—such as fighting,
                            roughhousing, discriminatory remarks, or any breach
                            of Chancellor’s Regulations, Citywide Behavioral
                            Expectations, NYCPS Social Media Guidelines for
                            Students, or Stuyvesant School Policies—will result
                            in a violation, which could lead to the suspension
                            or revocation of the club charter.
                        </p>
                        <p className={"mb-4"}>
                            For events or meetings off school premises, the
                            registered faculty advisor must contact{" "}
                            <Email>clubpub@stuysu.org</Email> and COSA Mr.
                            Polazzo (<Email>MPolazz@schools.nyc.gov</Email>,
                            Room 260) at least one week in advance with full
                            event details and must attend the entire event
                            alongside the faculty advisor for the club. The
                            correspondence should detail the date, location,
                            paperwork, number of people attending, club
                            leader(s) and faculty advisor names for the event.{" "}
                            <span className={"important"}>
                                REMINDER: Without approval, the event is not
                                school-sponsored; and consequently, the school
                                is not responsible for the event.
                            </span>
                        </p>
                        <p>
                            Clubs must vacate the building by 5:00 PM unless
                            direct supervision is being provided by a registered
                            faculty advisor. SMARTBoards may not be used during
                            meetings, and media carts may be borrowed only when
                            a faculty advisor signs them in and out. Flyers or
                            advertisements may not be posted until a charter is
                            approved; all flyers must be removed within a week
                            after the event, and any flyer deemed
                            inappropriate—or placed on or near escalators—will
                            be removed without notice.
                        </p>
                    </div>

                    <h4 className={"mb-3"} id={"online"}>
                        Online Meetings
                    </h4>
                    <p className={"mb-10"}>
                        Official meetings may be hosted online provided that
                        links and schedules for every meeting are posted on
                        Epsilon and that meetings occur between 3:45 PM and 8:00
                        PM. If uninvited guests appear, or if any participant
                        engages in disrespectful comments, bullying, or other
                        misconduct that violates Chancellor’s Regulations,
                        Stuyvesant School Policies, or the Citywide Behavioral
                        Expectations, the meeting must end immediately and the
                        incident must be reported to{" "}
                        <Email>MPolazz@schools.nyc.gov</Email> and{" "}
                        <Email>clubpub@stuysu.org</Email>. Failure to report
                        such incidents may result in immediate charter
                        revocation.
                    </p>

                    <h4 className={"mb-3"} id={"reservations"}>
                        Room Reservations and Usage
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            All clubs must reserve a room to be able to hold a
                            meeting. Rooms must be reserved on Epsilon, which
                            operates on a first‑come, first‑served basis.
                            <span className={"important"}>
                                {" "}
                                No club is guaranteed a particular room.
                            </span>
                        </p>
                        <p className={"mb-4"}>
                            Long‑term reservations require an email request to{" "}
                            <Email>clubpub@stuysu.org</Email> explaining the
                            need, and excessive room bookings will be monitored.
                        </p>
                        <p className={"mb-4"}>
                            Rooms must be restored to their original condition
                            after each meeting; staff or Auditor complaints
                            about cleanliness or damage may result in strikes or
                            suspension.
                        </p>
                        <p>
                            Clubs must use the specific room indicated on
                            Epsilon, cancel reservations at least 24 hours in
                            advance if plans change, and email{" "}
                            <Email>clubpub@stuysu.org</Email> or consult an SU
                            representative if no suitable room is available. Any
                            club found not using a room that has been reserved
                            or has not had its reservation cancelled at least 24
                            hours in advance will receive a strike. Reserving
                            non‑classroom facilities—such as the cafeteria,
                            auditorium, or lecture halls—requires the faculty
                            advisor to email <Email>clubpub@stuysu.org</Email>{" "}
                            and Mr. Polazzo at least one week ahead with full
                            justification and logistics.
                        </p>
                    </div>

                    <h4 className={"mb-3"} id={"speakers"}>
                        Guest Speakers
                    </h4>
                    <p className={"mb-10"}>
                        Clubs seeking to host a guest speaker must have the
                        approval of their faculty advisor. A faculty advisor
                        must be present for speakers or lectures at any and all
                        times, and must sign visitors into and out of the
                        building. A faculty advisor must also be present for
                        speakers or lectures or for any off‑site event with
                        members present, and whenever SU funding is requested.
                    </p>

                    <h4 className={"mb-3"} id={"funding"}>
                        Funding From SU Allocations
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            The SU manages club funding for SU Club Allocations.
                            Requests will be denied if they involve unapproved
                            trips, unapproved supplies or services (including
                            guest speakers), personal items that members keep,
                            faculty‑advisor compensation, computer systems or
                            software, food or beverages, or apparel. Two funding
                            rounds occur each year—one in Fall and one in
                            Spring. Prior to each round, clubs receive a budget
                            application and rules. Only clubs needing funds
                            should apply, and compliant applicants are scheduled
                            for a meeting with the SU Budget Committee. At least
                            one club leader and the faculty advisor must attend;
                            failure to do so results in automatic denial, while
                            legitimate conflicts must be emailed in advance to{" "}
                            <Email>clubpub@stuysu.org</Email> and{" "}
                            <Email>budget@stuysu.org</Email>.
                        </p>
                        <p>
                            The advisor must sign the “Advisor/COSA” field on
                            forms for purchases made with Clubs & Pubs
                            allocations. Clubs that have accumulated three
                            strikes may reapply for a charter after suspension
                            the following school year under different student
                            leadership; if reinstated, a faculty advisor must
                            attend all meetings until the SU states otherwise.
                        </p>
                    </div>

                    <h4 className={"mb-3"} id={"finances"}>
                        Fundraising & Finances
                    </h4>
                    <div className={"mb-10"}>
                        <p className={"mb-4"}>
                            Before undertaking any fundraising, consult the
                            complete{" "}
                            <ExtLink href={LINKS.fundraising}>
                                Stuy Fundraising Guidelines
                            </ExtLink>{" "}
                            and{" "}
                            <ExtLink href={LINKS.treasuryMemo}>
                                Staff Treasury Memo
                            </ExtLink>{" "}
                            and be familiar with{" "}
                            <ExtLink href={LINKS.a610}>
                                Chancellor’s Regulation A-610
                            </ExtLink>
                            . Clubs wishing to have a fundraiser are required to
                            meet with Ms. Ingram (
                            <Email>ringram3@schools.nyc.gov</Email>) to go over
                            permission, authorization, supervision, and purpose
                            of the fundraiser. Clubs who have unauthorized
                            fundraisers on or off school grounds risk having
                            their club charter revoked.
                        </p>
                        <p className={"mb-4"}>
                            Where possible, equipment, supplies, and services
                            must be purchased through FAMIS and ShopDOE in
                            accordance with NYC DOE Standard Operating
                            Procedures; certain items may be purchased with
                            General School Funds only after written approval
                            from the Business Manager, APO, and Principal.
                            Personal funds cannot be used without prior written
                            approval from the Principal, APO or Business Manager
                            as reimbursements are otherwise prohibited and tax
                            is never reimbursed. Expenditure requests must be
                            filed on the official “Request for Expenditure”
                            form, accompanied by invoices (not quotes or order
                            confirmations) within two weeks of delivery or
                            payment. All requests require supporting documents,
                            including a list of student names benefitting from
                            the purchase, meeting flyer or agendas, attendance
                            sheets, trip approval forms, and/or signed packing
                            slips.
                        </p>
                        <p>
                            Deposits are accepted only by the School Business
                            Manager, Ms. Ingram, in Room 105 or 273C on Tuesdays
                            and Thursdays. Cash and checks must be separated by
                            denomination; checks must be payable to Stuyvesant
                            High School and include the student’s name and OSIS
                            on the memo line. The “Authorization to Collect
                            General School Funds” form must be completed before
                            collecting any money, and only faculty advisors or
                            designated staff may oversee the process—students
                            may never handle funds directly. All fundraising
                            requires prior written approval on this form, and
                            every event must complete a “Final Statement at
                            Conclusion of Revenue Producing Activity” reporting
                            all sales and profits or losses. Funds must be
                            deposited immediately after the event or within
                            three days and never stored off campus or with
                            students. Only cash and checks may be deposited,
                            although the school website may be used for large
                            electronic payments. All forms for financial
                            transactions are available in Room 105, and checks
                            are processed twice weekly on Tuesdays and
                            Thursdays.
                        </p>
                    </div>

                    <p className={"mb-10"}>
                        ANY CLUB THAT DOES NOT COMPLY WITH THESE RULES WILL NOT
                        BE CHARTERED. THE STUYVESANT STUDENT UNION RESERVES THE
                        RIGHT TO SUSPEND, ISSUE STRIKES TO, OR REVOKE THE
                        CHARTER OF ANY CLUB THAT FAILS TO FOLLOW THESE
                        REGULATIONS WITHOUT PRIOR NOTICE.
                    </p>

                    {confirming && (
                        <div className="mb-10 flex flex-col items-start gap-3">
                            <p>
                                By confirming, you agree that your club will
                                follow these regulations.
                            </p>
                            <AsyncButton
                                isPrimary
                                onClick={() => {
                                    confirmRegulations();
                                    navigate("/charter", {
                                        state: {
                                            regulationsConfirmed: true,
                                            restoreScroll: true,
                                        },
                                    });
                                }}
                            >
                                I have read and agree to these regulations
                            </AsyncButton>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Regulations;
