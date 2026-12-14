/* from the Club Regulations; the edge functions email the same text */
const OutsideSchoolNotice = () => (
    <>
        For meetings outside of school, the registered faculty advisor must
        receive approval from{" "}
        <a className="underline" href="mailto:clubpub@stuysu.org">
            clubpub@stuysu.org
        </a>{" "}
        and COSA Mr. Polazzo (
        <a className="underline" href="mailto:MPolazz@schools.nyc.gov">
            MPolazz@schools.nyc.gov
        </a>
        , Room 260). Without approval, the event is not school-sponsored; and
        consequently, the school is not responsible for the event. Please see{" "}
        <a
            className="underline"
            href="/rules#activity"
            target="_blank"
            rel="noreferrer"
        >
            the Club Regulations
        </a>{" "}
        for more information.
    </>
);

export default OutsideSchoolNotice;
