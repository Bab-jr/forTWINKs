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
          <p role="alert" className="text-red">
            {error}
          </p>
          <button
            type="button"
            className="rounded bg-green px-4 py-2 font-medium text-base hover:bg-green"
            onClick={() => navigate("/login", { replace: true })}
          >
            Return to login
          </button>
        </main>
      );
    }

    return <p className="p-8 text-teal">Verifying admin access...</p>;
  }

  return (
    <div className="flex min-h-screen bg-mantle text-tex">
      <aside className="flex w-64 shrink-0 flex-col border-r border-surface-0 bg-base p-5">

        <div>
          <p className="text-lg font-bold text-text">forTWINKs</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-text">
            Admin stuff
          </p>
        </div>

        <nav className="mt-10 space-y-2" aria-label="Admin navigation">
          <button
            type="button"
            aria-current={activeTab === "notifications" ? "page" : undefined}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold ${
              activeTab === "notifications"
                ? "bg-crust text-sapphire"
                : "text-lavender hover:bg-mantle"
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
                ? "bg-crust text-sapphire"
                : "text-lavender hover:bg-mantle"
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
                ? "bg-crust text-sapphire"
                : "text-lavender hover:bg-mantle"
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
                ? "bg-crust text-sapphire"
                : "text-lavender hover:bg-mantle"
            }`}
            onClick={() => setActiveTab("audits")}
          >
            Audit Logs
          </button>
        </nav>
        <button
          type="button"
          className="mt-auto w-full cursor-pointer rounded-xl bg-green py-2.5 text-base font-bold tracking-wide text-crust shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none disabled:opacity-50 sm:text-lg"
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
