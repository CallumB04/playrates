import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ImportFrameContext } from "./importFrame";

/** What goes at the foot of an import that fills the screen, and nowhere in
 *  a popup. */
const ImportFoot = ({ children }: { children: ReactNode }) => {
    const foot = useContext(ImportFrameContext)?.foot;
    return foot ? createPortal(children, foot) : null;
};

export default ImportFoot;
