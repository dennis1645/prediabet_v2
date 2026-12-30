import React from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import AppShell from "./components/AppShell";
import { useAuth } from "./context/AuthContext";

import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import QuestionnairePage from "./pages/QuestionnairePage";
import ChatbotPage from "./pages/ChatbotPage";
import MenuListPage from "./pages/MenuListPage";
import MealPlanPage from "./pages/MealPlanPage";
import DietListPage from "./pages/DietListPage";
import ProgressTrackerPage from "./pages/ProgressTrackerPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import ProfileJournalPage from "./pages/ProfileJournalPage";

function RequireAuth({ children }) {
  const { user, token, loading } = useAuth();
  if (loading) return null;
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RequireAdmin({ children }) {
  const { user, token, loading } = useAuth();
  if (loading) return null;
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function RequireQuestionnaireCompleted({ children }) {
  const { user, token, profile, loading } = useAuth();
  if (loading) return null;
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  if (!profile) {
    return <Navigate to="/chatbot" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, token, profile, loading } = useAuth();
  if (loading) return null;
  if (token && user) {
    if (user.role === "admin") {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to={profile ? "/dashboard" : "/chatbot"} replace />;
  }
  return children;
}

export default function App() {
  const location = useLocation();

  // In Web_Pradiabet_Local:
  // 1. LandingPage ('/') has its own dedicated landing nav & dark footer.
  // 2. Auth pages ('/login', '/register') are standalone full-screen centered cards without top navbar.
  // 3. Only authenticated pages ('/dashboard', '/menu', '/diet', '/progress', '/questionnaire', '/chatbot') show base Navbar.
  const isLandingPage = location.pathname === "/";
  const isAuthPage = location.pathname === "/login" || location.pathname === "/register";

  const showAppShell = !isLandingPage && !isAuthPage;

  const routesContent = (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />

      {/* Halaman Kuesioner, Profil KTP & Pengaturan */}
      <Route path="/questionnaire" element={<RequireAuth><QuestionnairePage /></RequireAuth>} />
      <Route path="/profile" element={<RequireAuth><ProfileJournalPage initialMode="profile" /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><ProfileJournalPage initialMode="settings" /></RequireAuth>} />

      {/* Halaman Chatbot (Bisa diakses untuk Onboarding Intake saat belum ada profil, maupun Konsultasi 3J reguler) */}
      <Route path="/chatbot" element={<RequireAuth><ChatbotPage /></RequireAuth>} />

      {/* Halaman Fitur Utama: Mensyaratkan Kuesioner Profil Kesehatan Sudah Lengkap */}
      <Route path="/dashboard" element={<RequireQuestionnaireCompleted><DashboardPage /></RequireQuestionnaireCompleted>} />
      <Route path="/meal-plan" element={<RequireQuestionnaireCompleted><MealPlanPage /></RequireQuestionnaireCompleted>} />
      <Route path="/menu" element={<RequireQuestionnaireCompleted><MenuListPage /></RequireQuestionnaireCompleted>} />
      <Route path="/diet" element={<RequireQuestionnaireCompleted><DietListPage /></RequireQuestionnaireCompleted>} />
      <Route path="/progress" element={<RequireQuestionnaireCompleted><ProgressTrackerPage /></RequireQuestionnaireCompleted>} />
      <Route path="/admin" element={<RequireAdmin><AdminDashboardPage /></RequireAdmin>} />

      {/* Catch-all redirect to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900 font-sans selection:bg-[#0284C7] selection:text-white">
      {showAppShell ? <AppShell>{routesContent}</AppShell> : <main className="flex-1 flex flex-col">{routesContent}</main>}
    </div>
  );
}
