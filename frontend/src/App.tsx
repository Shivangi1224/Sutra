import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { AppShell } from "./components/AppShell";
import { LandingPage } from "./pages/LandingPage";
import { ExporterHomePage } from "./pages/ExporterHomePage";
import { ShipmentRoomPage } from "./pages/ShipmentRoomPage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { SettingsPage } from "./pages/SettingsPage";
import { DriverGuestPage } from "./pages/DriverGuestPage";
import { BuyerGuestPage } from "./pages/BuyerGuestPage";

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            <Route
              path="/app"
              element={
                <AppShell>
                  <ExporterHomePage />
                </AppShell>
              }
            />
            <Route
              path="/app/shipments/:shipmentId"
              element={
                <AppShell>
                  <ShipmentRoomPage />
                </AppShell>
              }
            />
            <Route
              path="/app/discover"
              element={
                <AppShell>
                  <DiscoverPage />
                </AppShell>
              }
            />
            <Route
              path="/app/settings"
              element={
                <AppShell>
                  <SettingsPage />
                </AppShell>
              }
            />

            <Route path="/g/:token" element={<DriverGuestPage />} />
            <Route path="/c/:token" element={<BuyerGuestPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </WorkspaceProvider>
    </MotionConfig>
  );
}

export default App;
