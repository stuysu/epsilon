// set when someone confirms the regulations from the bottom of /rules
const KEY = "charter-regulations-confirmed";

export const isRegulationsConfirmed = () => {
    try {
        return sessionStorage.getItem(KEY) === "1";
    } catch {
        return false;
    }
};

export const confirmRegulations = () => {
    try {
        sessionStorage.setItem(KEY, "1");
    } catch {
        // storage blocked; the charter page reads the navigation state too
    }
};
