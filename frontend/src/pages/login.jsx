import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

export default function Login() {
  const [sID, setSID] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!sID || !password) {
      setError("Enter your student number and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_number: sID, password, role }),
      });

      if (res.status === 401)
        throw new Error("Invalid student number, password, or selected role.");
      if (!res.ok) throw new Error("Something went wrong. Try again.");

      const { access, refresh, user } = await res.json();
      localStorage.setItem("access", access);
      localStorage.setItem("refresh", refresh);

      navigate(user.is_superuser ? "/admin-dashboard" : "/student-dashboard", {
        replace: true,
      });
    } catch (err) {
      setError(err.message || "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white p-8 rounded-lg shadow space-y-4"
      >
        <h1 className="text-2xl font-semibold text-gray-900">Log in</h1>

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {" "}
            {error}{" "}
          </p>
        )}

        <div className="space-y-1">
          <label htmlFor="role" className="text-sm text-gray-700">
            Log in as
          </label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="student">Student</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="sID" className="text-sm text-gray-700">
            Student Number
          </label>
          <input
            id="sID"
            type="text"
            autoComplete="username"
            required
            value={sID}
            onChange={(e) => setSID(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="password" className="text-sm text-gray-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 text-white rounded py-2 font-medium hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>

        <p className="text-sm text-center text-gray-600">
          No account yet?{" "}
          <a href="/register" className="text-green-600 hover:underline">
            Register
          </a>
        </p>
      </form>
    </div>
  );
}
