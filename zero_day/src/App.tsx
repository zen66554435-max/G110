import { Navigate, Route, Routes } from "react-router-dom";
import IntroScreen from "./components/IntroScreen";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import Chat from "./pages/Chat";
import Members from "./pages/Members";
import PublicProfile from "./pages/PublicProfile";
import PublicChat from "./pages/PublicChat";
import CodeLab from "./pages/CodeLab";
import SecurityCenter from "./pages/SecurityCenter";
import Policies from "./pages/Policies";
import SearchPage from "./pages/SearchPage";

export default function App() {
  return <Routes>
    <Route path="/" element={<IntroScreen />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/home" element={<Home />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/chat" element={<Chat />} />
      <Route path="/chat/public" element={<PublicChat />} />
      <Route path="/members" element={<Members />} />
      <Route path="/u/:username" element={<PublicProfile />} />
      <Route path="/lab" element={<CodeLab />} />
      <Route path="/security" element={<SecurityCenter />} />
      <Route path="/policies" element={<Policies />} />
      <Route path="/search" element={<SearchPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}