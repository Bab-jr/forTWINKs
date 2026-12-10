import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";
import Audits from "./audits.jsx";
import Class_Management from "./class_management.jsx";
import Notifications from "./notifications.jsx";
import User_Management from "./user_management.jsx";

const TABS = [
  { id: "notifications", label: "Notifications" },
  { id: "users", label: "User Management" },
  { id: "classes", label: "Class Management" },
  { id: "audits", label: "Audit Logs" },
];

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
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-crust p-6">
          <p role="alert" className="font-semibold text-red">
            {error}
          </p>
          <button
            type="button"
            className="cursor-pointer rounded-xl bg-green px-6 py-2.5 text-base font-bold tracking-wide shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
            onClick={() => navigate("/login", { replace: true })}
          >
            Return to login
          </button>
        </main>
      );
    }

    return (
      <main className="flex min-h-dvh items-center justify-center bg-crust p-6">
        <p className="animate-page-in font-semibold text-subtext-0">Verifying admin access...</p>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh bg-crust text-text">
      <aside className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col border-surface-0 bg-crust p-5">
        <div>
          <p className="text-2xl font-bold text-text">forTWINKs</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-subtext-0">
            Admin
          </p>
        </div>

        <nav className="mt-10 space-y-6" aria-label="Admin navigation">
          {TABS.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveTab(id)}
               className={
                  "w-full cursor-pointer rounded-xl px-4 py-2.5 text-left text-base font-bold tracking-wide transition " +
                  (active
                    ? "translate-y-1 bg-mauve text-base shadow-none"
                    : "bg-surface-0 hover:text-base text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] hover:shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-mauve),black_30%)] hover:bg-mauve active:translate-y-1 active:shadow-none")
                }
              >
                {label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="mt-auto w-full cursor-pointer rounded-xl bg-red py-2.5 text-base font-bold tracking-wide text-crust shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
          onClick={() => {
            localStorage.removeItem("access");
            localStorage.removeItem("refresh");
            navigate("/login", { replace: true });
          }}
        >
          Log out
        </button>
      </aside>

      <main className="min-w-0 flex-1 p-3 pl-0">
        <div className="min-h-[calc(100dvh-1.5rem)] rounded-3xl border-3 border-surface-1 bg-mantle p-6 shadow-[inset_0_6px_0_0_color-mix(in_srgb,var(--color-mantle),black_12%)] md:p-10">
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
        </div>
      </main>
    </div>
  );
}

export default Admin_Dashboard;
