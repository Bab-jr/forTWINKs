import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login.jsx";
import Register from "./pages/register.jsx";
import Student_Dashboard from "./pages/student_dashboard.jsx";
import Admin_Dashboard from "./pages/admin_dashboard.jsx";
import Tutor_Application from "./pages/tutor_application.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/student-dashboard" element={<Student_Dashboard />} />
      <Route path="/admin-dashboard" element={<Admin_Dashboard />} />
      <Route path="/tutor-application/:classId" element={<Tutor_Application />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
