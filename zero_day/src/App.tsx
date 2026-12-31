import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Snowfall from "./components/Snowfall";

const IntroScreen = lazy(() => import("./components/IntroScreen"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Home = lazy(() => import("./pages/Home"));
const Admin = lazy(() => import("./pages/Admin"));
const Chat = lazy(() => import("./pages/Chat"));
const Members = lazy(() => import("./pages/Members"));
const Profile = lazy(() => import("./pages/Profile"));
const CommunityChat = lazy(() => import("./pages/CommunityChat"));
const Shop = lazy(() => import("./pages/Shop"));
const Academy = lazy(() => import("./pages/Academy"));
const CyberHub = lazy(() => import("./pages/CyberHub"));
const Tools = lazy(() => import("./pages/Tools"));
const CasesRoom = lazy(() => import("./pages/CasesRoom"));
const News = lazy(() => import("./pages/News"));
const Reels = lazy(() => import("./pages/Reels"));
const ZeroApp = lazy(() => import("./pages/ZeroApp"));
const Challenges = lazy(() => import("./pages/Challenges"));
const ZeroDayCourses = lazy(() => import("./pages/ZeroDayCourses"));

export default function App() {
  return (
    <>
      <Snowfall />
      <Suspense fallback={<div role="status" style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#050b16", color: "#8bd5ff" }}>جارٍ تحميل الصفحة…</div>}>
        <Routes>
          <Route path="/" element={<IntroScreen />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/home" element={<Home />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/group" element={<CommunityChat />} />
            <Route path="/members" element={<Members />} />
            <Route path="/store" element={<Shop />} />
            <Route path="/academy" element={<Academy />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/zero-day-courses" element={<ZeroDayCourses />} />
            <Route path="/cyber-hub" element={<CyberHub />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/cases" element={<CasesRoom />} />
            <Route path="/news" element={<News />} />
            <Route path="/reels" element={<Reels />} />
            <Route path="/reels/:username" element={<Reels />} />
            <Route path="/zero-app" element={<ZeroApp />} />
            <Route path="/profile/:username" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
