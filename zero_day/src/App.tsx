import { Navigate, Route, Routes } from "react-router-dom";
import IntroScreen from "./components/IntroScreen";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import Chat from "./pages/Chat";

export default function App() {
  return <Routes>
    <Route path="/" element={<IntroScreen />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/home" element={<Home />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/chat" element={<Chat />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}