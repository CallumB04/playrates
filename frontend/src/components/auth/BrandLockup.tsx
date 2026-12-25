import { Link } from "react-router-dom";
import Wordmark from "../ui/Wordmark";

/** The logo in white over the art, as the way home. */
const BrandLockup = () => (
    <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-sm lift hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content-on-media"
    >
        <Wordmark onMedia className="mt-1 h-8" />
    </Link>
);

export default BrandLockup;
