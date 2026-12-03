import { lazy, Suspense } from "react";
import { AdminBootScreen, AdminOpenFailed } from "./AdminBootScreen";

// The /admin route. This small file arrives first and shows the Colophon loading screen while the admin itself
// downloads, so the admin never opens behind the website's splash and the shop's pages carry none of this code.
// If the admin's code can't download (a dropped connection, a page open across a deploy) the same screen says so.
const Dashboard = lazy(() => import("./Dashboard")
  .then(m => ({ default: m.Dashboard }))
  .catch(() => ({ default: AdminOpenFailed })));

export default function AdminOpening() {
  return <Suspense fallback={<AdminBootScreen />}><Dashboard /></Suspense>;
}
