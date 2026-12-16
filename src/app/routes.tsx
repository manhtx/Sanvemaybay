import { createBrowserRouter, Navigate } from "react-router";
import { Root } from "./pages/Root";

function PageLoader() {
  return (
    <div className="min-h-screen bg-stone-50 pt-32 text-center text-stone-500">
      Đang tải…
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    HydrateFallback: PageLoader,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import("./pages/HomePage")).HomePage }),
      },
      {
        path: "deals",
        lazy: async () => ({ Component: (await import("./pages/DealsPage")).DealsPage }),
      },
      {
        path: "deals/:id",
        lazy: async () => ({
          Component: (await import("./pages/DealDetailPage")).DealDetailPage,
        }),
      },
      {
        path: "deal/:id",
        lazy: async () => ({
          Component: (await import("./pages/DealDetailPage")).DealDetailPage,
        }),
      },
      {
        path: "route",
        Component: () => <Navigate to="/route/HAN-SGN" replace />,
      },
      {
        path: "route/:routePair",
        lazy: async () => ({
          Component: (await import("./pages/RouteCalendarPage")).RouteCalendarPage,
        }),
      },
      {
        path: "tet-2027",
        lazy: async () => ({
          Component: (await import("./pages/Tet2027Page")).Tet2027Page,
        }),
      },
      {
        path: "metrics",
        lazy: async () => ({
          Component: (await import("./pages/MetricsDashboardPage")).MetricsDashboardPage,
        }),
      },
      {
        path: "historical-deals",
        Component: () => <Navigate to="/deals" replace />,
      },
      {
        path: "explore",
        lazy: async () => ({ Component: (await import("./pages/ExplorePage")).ExplorePage }),
      },
      {
        path: "calendar",
        lazy: async () => ({
          Component: (await import("./pages/TravelCalendarPage")).TravelCalendarPage,
        }),
      },
      {
        path: "search",
        lazy: async () => ({ Component: (await import("./pages/SearchPage")).SearchPage }),
      },
      {
        path: "alerts",
        Component: () => <Navigate to="/watch" replace />,
      },
      {
        path: "watch",
        lazy: async () => ({ Component: (await import("./pages/WatchPage")).WatchPage }),
      },
      {
        path: "saved",
        lazy: async () => ({ Component: (await import("./pages/SavedDealsPage")).SavedDealsPage }),
      },
      {
        path: "auth",
        lazy: async () => ({ Component: (await import("./pages/AuthPage")).AuthPage }),
      },
      {
        path: "advisor",
        lazy: async () => ({
          Component: (await import("./pages/TripAdvisorPage")).TripAdvisorPage,
        }),
      },
      {
        path: "privacy",
        lazy: async () => ({ Component: (await import("./pages/PrivacyPage")).PrivacyPage }),
      },
      {
        path: "terms",
        lazy: async () => ({ Component: (await import("./pages/TermsPage")).TermsPage }),
      },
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
      {
        path: "*",
        lazy: async () => ({ Component: (await import("./pages/NotFoundPage")).NotFoundPage }),
      },
    ],
  },
]);
