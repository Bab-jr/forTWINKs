import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";
import Audits from "./audits.jsx";
import Class_Management from "./class_management.jsx";
import Notifications from "./notifications.jsx";
import User_Management from "./user_management.jsx";

function Admin_Dashboard() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("users");
  const [courseRequestToCreate, setCourseRequestToCreate] = useState(null);
  const navigate = useNavigate();

  function acceptCourseRequest(courseRequest) {
    setCourseRequestToCreate(courseRequest);
    setActiveTab("classes");
  }

  function cancelCourseRequestClass() {
    setCourseRequestToCreate(null);
    setActiveTab("notifications");
  }

  useEffect(() => {
    const access = localStorage.getItem("access");
    if (!access) {
      navigate("/login", { replace: true });
      return;
    }

    fetch("/api/auth/me/", {
      headers: { Authorization: `Bearer ${access}` },
    })
      .then(async (response) => {
        if (response.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return null;
        }
        if (!response.ok) {
          throw new Error("Could not verify admin access.");
        }
        return response.json();
      })
      .then((user) => {
        if (!user) return;
        if (!user.is_superuser) {
          navigate("/student-dashboard", { replace: true });
          return;
        }
        setIsAdmin(true);
      })
      .catch((requestError) => {
        setError(requestError.message || "Could not verify admin access.");
      });
  }, [navigate]);

  if (!isAdmin) {
    if (error) {
      return (
        <main className="space-y-4 p-8">
          <p role="alert" className="text-red-600">
            {error}
          </p>
          <button
            type="button"
            className="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700"
            onClick={() => navigate("/login", { replace: true })}
          >
            Return to login
          </button>
        </main>
      );
    }
    return <p className="p-8 text-gray-700">Verifying admin access...</p>;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-5">
        <div>
          <p className="text-lg font-bold text-slate-900">forTWINKs</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Admin stuff
          </p>
        </div>
        <nav className="mt-10 space-y-2" aria-label="Admin navigation">
          <button
            type="button"
            aria-current={activeTab === "notifications" ? "page" : undefined}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${
              activeTab === "notifications"
                ? "bg-blue-50 text-blue-800"
                : "text-slate-700 hover:bg-slate-50"
            }`}
            onClick={() => setActiveTab("notifications")}
          >
            Notifications
          </button>
          <button
            type="button"
            aria-current={activeTab === "users" ? "page" : undefined}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${
              activeTab === "users"
                ? "bg-blue-50 text-blue-800"
                : "text-slate-700 hover:bg-slate-50"
            }`}
            onClick={() => setActiveTab("users")}
          >
            User Management
          </button>
          <button
            type="button"
            aria-current={activeTab === "classes" ? "page" : undefined}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${
              activeTab === "classes"
                ? "bg-blue-50 text-blue-800"
                : "text-slate-700 hover:bg-slate-50"
            }`}
            onClick={() => setActiveTab("classes")}
          >
            Class Management
          </button>
          <button
            type="button"
            aria-current={activeTab === "audits" ? "page" : undefined}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${
              activeTab === "audits"
                ? "bg-blue-50 text-blue-800"
                : "text-slate-700 hover:bg-slate-50"
            }`}
            onClick={() => setActiveTab("audits")}
          >
            Audit Logs
          </button>
        </nav>
        <button
          type="button"
          className="mt-auto rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          onClick={() => {
            localStorage.removeItem("access");
            localStorage.removeItem("refresh");
            navigate("/login", { replace: true });
          }}
        >
          Log out
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-6 md:p-10">
        {activeTab === "users" ? (
          <User_Management />
        ) : activeTab === "classes" ? (
          <Class_Management
            courseRequest={courseRequestToCreate}
            onCourseRequestCancelled={cancelCourseRequestClass}
            onCourseRequestCreated={() => setCourseRequestToCreate(null)}
          />
        ) : activeTab === "audits" ? (
          <Audits />
        ) : (
          <Notifications onAcceptCourseRequest={acceptCourseRequest} />
        )}
      </main>
    </div>
  );
}

export default Admin_Dashboard;
