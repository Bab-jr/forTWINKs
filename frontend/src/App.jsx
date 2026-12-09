import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login.jsx";
import Audits from "./pages/audits.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/home" element={<Audits />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
