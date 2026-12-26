import { lazy, Suspense, useEffect, useState } from "react";
import CampusLoader from "./components/CampusLoader";
import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ScrollToTop from "./components/ScrollToTop";
import SplashScreen from "./components/SplashScreen";
import NavigationSplashOverlay from "./components/NavigationSplashOverlay";
import ProtectedRoute, { AdminRoute, GuestOnlyRoute, OnboardingRoute } from "./components/ProtectedRoute";

import Home from "./pages/Home";
import InkThemeProvider from "./components/InkThemeProvider";
import { TerrainErosionCarve } from "./components/ui/terrain-erosion-carve";

const Auth = lazy(() => import("./pages/Auth"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const PublicStudent = lazy(() => import("./pages/PublicStudent"));
const Compare = lazy(() => import("./pages/Compare"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminStudentDetail = lazy(() => import("./pages/AdminStudentDetail"));
const ErrorPage404 = lazy(() => import("./pages/ErrorPage404"));
const About = lazy(() => import("./pages/About"));
const Terms = lazy(() => import("./pages/Terms"));
const AiMentor = lazy(() => import("./components/AiMentor"));

function DeferredMentor({ isOpen, setIsOpen }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const start = () => setReady(true);
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(start, { timeout: 1800 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(start, 500);
    return () => clearTimeout(timer);
  }, []);
  return ready || isOpen ? <Suspense fallback={null}><AiMentor isOpen={isOpen} setIsOpen={setIsOpen} /></Suspense> : null;
}

export default function App() {
  const [mentorOpen, setMentorOpen] = useState(false);
  return (
    <InkThemeProvider>
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", position: "relative" }}>
      <TerrainErosionCarve fullScreen />
      <SplashScreen />
      <NavigationSplashOverlay />
      <ScrollToTop />
      <Navbar onOpenMentor={() => setMentorOpen(true)} />

      <main style={{ flex: 1, position: "relative", zIndex: 1 }}>
        <Suspense fallback={<CampusLoader message="Loading page…" />}>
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
              <Route path="/compare" element={<Compare />} />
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
        </Suspense>
      </main>

      <DeferredMentor isOpen={mentorOpen} setIsOpen={setMentorOpen} />
      <Footer />
    </div>
    </InkThemeProvider>
  );
}
