import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/home" element={<div> Home (placeholder)</div>} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
