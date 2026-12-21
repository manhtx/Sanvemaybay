import { createBrowserRouter, Navigate, useLocation } from "react-router";
import { Root } from "./pages/Root";

function PageLoader() {
  return <div className="min-h-screen bg-canvas" />;
}

/** Keeps the query string, so old filtered links land on the same filters. */
function Moved({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={to.includes("?") ? to : `${to}${search}`} replace />;
}

const moved = (path: string, to: string) => ({ path, Component: () => <Moved to={to} /> });

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    HydrateFallback: PageLoader,
    children: [
      { index: true, lazy: async () => ({ Component: (await import("./pages/HomePage")).HomePage }) },
      { path: "explore", lazy: async () => ({ Component: (await import("./pages/ExplorePage")).ExplorePage }) },
      { path: "route/:routePair", lazy: async () => ({ Component: (await import("./pages/RoutePage")).RoutePage }) },
      { path: "watch", lazy: async () => ({ Component: (await import("./pages/WatchPage")).WatchPage }) },
      { path: "tet-2027", lazy: async () => ({ Component: (await import("./pages/Tet2027Page")).Tet2027Page }) },
      { path: "auth", lazy: async () => ({ Component: (await import("./pages/AuthPage")).AuthPage }) },
      { path: "privacy", lazy: async () => ({ Component: (await import("./pages/PrivacyPage")).PrivacyPage }) },
      { path: "terms", lazy: async () => ({ Component: (await import("./pages/TermsPage")).TermsPage }) },
      { path: "photos", lazy: async () => ({ Component: (await import("./pages/PhotoCreditsPage")).PhotoCreditsPage }) },
      { path: "metrics", lazy: async () => ({ Component: (await import("./pages/MetricsDashboardPage")).MetricsDashboardPage }) },
      {
        path: "alerts/confirm",
        lazy: async () => {
          const { AlertActionPage } = await import("./pages/AlertActionPage");
          return { Component: () => <AlertActionPage action="confirm" /> };
        },
      },
      {
        path: "alerts/unsubscribe",
        lazy: async () => {
          const { AlertActionPage } = await import("./pages/AlertActionPage");
          return { Component: () => <AlertActionPage action="unsubscribe" /> };
        },
      },
      { path: "deals/:id", lazy: async () => ({ Component: (await import("./pages/FareRedirect")).FareRedirect }) },
      { path: "deal/:id", lazy: async () => ({ Component: (await import("./pages/FareRedirect")).FareRedirect }) },
      moved("deals", "/explore"),
      moved("search", "/explore"),
      moved("advisor", "/explore"),
      moved("historical-deals", "/explore"),
      moved("route", "/route/HAN-BKK"),
      moved("calendar", "/route/HAN-BKK"),
      moved("alerts", "/watch"),
      moved("saved", "/watch?tab=saved"),
      moved("account", "/auth"),
      { path: "*", lazy: async () => ({ Component: (await import("./pages/NotFoundPage")).NotFoundPage }) },
    ],
  },
]);
