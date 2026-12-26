import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import SplashScreen from "./components/SplashScreen";
import NavigationSplashOverlay from "./components/NavigationSplashOverlay";
import ProtectedRoute, { AdminRoute, GuestOnlyRoute, OnboardingRoute } from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Auth from "./pages/Auth";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import PublicStudent from "./pages/PublicStudent";
import Admin from "./pages/Admin";
import AdminStudentDetail from "./pages/AdminStudentDetail";
import ErrorPage404 from "./pages/ErrorPage404";
import About from "./pages/About";
import Terms from "./pages/Terms";
import AiMentor from "./components/AiMentor";
import InkThemeProvider from "./components/InkThemeProvider";
import { TerrainErosionCarve } from "./components/ui/terrain-erosion-carve";

export default function App() {
  return (
    <InkThemeProvider>
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", position: "relative" }}>
      <TerrainErosionCarve fullScreen />
      <SplashScreen />
      <NavigationSplashOverlay />
      <ScrollToTop />
      <Navbar />

      <main style={{ flex: 1, position: "relative", zIndex: 1 }}>
        <Routes>
          {
            // Public
          }
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/student/:sicId" element={<PublicStudent />} />

          {
            // Guest-only
          }
          <Route element={<GuestOnlyRoute />}>
            <Route path="/auth" element={<Auth />} />
          </Route>

          {
            // Authenticated, profile not yet complete
          }
          <Route element={<OnboardingRoute />}>
            <Route path="/onboarding" element={<Onboarding />} />
          </Route>

          {
            // Authenticated + onboarded students
          }
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
          </Route>

          {
            // Admins only
          }
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/students/:id" element={<AdminStudentDetail />} />
            <Route path="/admin/student/:id" element={<AdminStudentDetail />} />
          </Route>

          <Route path="*" element={<ErrorPage404 />} />
        </Routes>
      </main>

      <AiMentor />
      <Footer />
    </div>
    </InkThemeProvider>
  );
}
