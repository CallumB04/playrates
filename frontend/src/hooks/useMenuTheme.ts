import { useTheme } from "../contexts/ThemeContext";

/** The classes that keep a menu hung from the header in the site's own
 *  theme: over dark art the header wears the dark one, whatever the site's. */
export const useMenuTheme = (): string => `${useTheme().theme} text-content`;
