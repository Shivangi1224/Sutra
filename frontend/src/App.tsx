import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { AppShell } from "./components/AppShell";
import { LandingPage } from "./pages/LandingPage";
import { HomePage } from "./pages/HomePage";
import { ShipmentsPage } from "./pages/ShipmentsPage";
import { ShipmentRoomPage } from "./pages/ShipmentRoomPage";
import { DirectoryPage } from "./pages/DirectoryPage";
import { QuotesPage } from "./pages/QuotesPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { ConnectionsPage } from "./pages/ConnectionsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { DriverGuestPage } from "./pages/DriverGuestPage";
import { BuyerGuestPage } from "./pages/BuyerGuestPage";

export function App() {
  return (
    <WorkspaceProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />

          <Route path="/app" element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="shipments" element={<ShipmentsPage />} />
            <Route path="shipments/:shipmentId" element={<ShipmentRoomPage />} />
            <Route path="directory" element={<DirectoryPage />} />
            <Route path="quotes" element={<QuotesPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="connections" element={<ConnectionsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="/g/:token" element={<DriverGuestPage />} />
          <Route path="/c/:token" element={<BuyerGuestPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </WorkspaceProvider>
  );
}

export default App;
