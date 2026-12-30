/* The welcome ends on the bell: the first page after it opens with the
   notifications up, where a newcomer's own are waiting. */

const KEY = "pr_open_bell";

export const askForBell = (): void => {
    try {
        sessionStorage.setItem(KEY, "1");
    } catch {
        // Private browsing: the count on the bell still says.
    }
};

export const bellAsked = (): boolean => {
    try {
        return sessionStorage.getItem(KEY) !== null;
    } catch {
        return false;
    }
};

export const bellOpened = (): void => {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // As above.
    }
};
