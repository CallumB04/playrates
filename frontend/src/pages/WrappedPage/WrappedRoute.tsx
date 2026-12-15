import { lazy } from "react";

/* A step between the route table and the page, so the app's first load
   lists one file for Wrapped rather than the fifty the story needs: they
   are listed here instead, read only by someone opening one. A component,
   not the lazy page itself: App.tsx lazy-loads this file, and React refuses
   a lazy component whose module hands back another. */
const WrappedPage = lazy(() => import("./WrappedPage"));

const WrappedRoute = () => <WrappedPage />;

export default WrappedRoute;
