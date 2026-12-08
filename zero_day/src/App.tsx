import { Navigate, Route, Routes } from "react-router-dom";
import IntroScreen from "./components/IntroScreen";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import Chat from "./pages/Chat";
import Members from "./pages/Members";
import Profile from "./pages/Profile";
import CommunityChat from "./pages/CommunityChat";
import Shop from "./pages/Shop";
import Academy from "./pages/Academy";
import CyberHub from "./pages/CyberHub";
import Tools from "./pages/Tools";
import CasesRoom from "./pages/CasesRoom";
import News from "./pages/News";
import Reels from "./pages/Reels";
import ZeroApp from "./pages/ZeroApp";
import Challenges from "./pages/Challenges";
import ZeroCourses from "./pages/ZeroCourses";
import ZeroDayCourses from "./pages/ZeroDayCourses";

export default function App() {
  return <Routes>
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
      <Route path="/zero-courses" element={<ZeroCourses />} />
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
  </Routes>;
}