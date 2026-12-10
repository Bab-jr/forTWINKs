import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";
import Audits from "./audits.jsx";
import Class_Management from "./class_management.jsx";
import Notifications from "./notifications.jsx";
import User_Management from "./user_management.jsx";

const TABS = [
  { id: "notifications", label: "Notifications", title: "Notifications", subtitle: "Review tutor applications and course requests." },
  { id: "users", label: "User Management", title: "User Management", subtitle: "Manage student and admin accounts." },
  { id: "classes", label: "Class Management", title: "Class Management", subtitle: "Create and manage classes." },
  { id: "audits", label: "Audit Logs", title: "Audit Logs", subtitle: "Track activity across the system." },
];

function Admin_Dashboard() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("users");
  const [courseRequestToCreate, setCourseRequestToCreate] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const current = TABS.find((tab) => tab.id === activeTab);

  function acceptCourseRequest(courseRequest) {
    setCourseRequestToCreate(courseRequest);
    setActiveTab("classes");
  }

  function cancelCourseRequestClass() {
    setCourseRequestToCreate(null);
    setActiveTab("notifications");
  }

  function logout() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    navigate("/login", { replace: true });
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

  // close the menu with Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (!isAdmin) {
    if (error) {
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-crust p-6">
          <p role="alert" className="text-center font-semibold text-red">
            {error}
          </p>
          <button
            type="button"
            className="cursor-pointer rounded-xl bg-green px-6 py-2.5 text-base font-bold tracking-wide text-crust shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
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

  const tabButtons = TABS.map(({ id, label }) => {
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => {
          setActiveTab(id);
          setMenuOpen(false);
        }}
        className={
          "w-full cursor-pointer rounded-xl px-4 py-2.5 text-left text-base font-bold tracking-wide transition " +
          (active
            ? "translate-y-1 bg-mauve text-crust shadow-none"
            : "bg-surface-0 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] hover:bg-mauve hover:text-crust hover:shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-mauve),black_30%)] active:translate-y-1 active:shadow-none")
        }
      >
        {label}
      </button>
    );
  });

  const logoutButton = (
    <button
      type="button"
      className="w-full cursor-pointer rounded-xl bg-red py-2.5 text-base font-bold tracking-wide text-crust shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
      onClick={logout}
    >
      Log out
    </button>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-crust text-text md:flex-row">
      {/* phones: top bar with burger */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-crust p-3 md:hidden">
        {menuOpen && (
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            className="fixed inset-0 -z-10 cursor-default bg-crust/70"
            onClick={() => setMenuOpen(false)}
          />
        )}

        <div>
          <p className="text-xl font-bold text-text">forTWINKs</p>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-subtext-0">Admin</p>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
          className="cursor-pointer rounded-xl bg-surface-0 p-2.5 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            {menuOpen ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>

        {menuOpen && (
          <div
            id="mobile-menu"
            className="animate-page-in absolute inset-x-3 top-full z-10 space-y-4 rounded-2xl bg-base p-4 ring-2 ring-surface-0 motion-reduce:animate-none"
          >
            <nav className="space-y-4 pb-1" aria-label="Admin navigation">
              {tabButtons}
            </nav>
            {logoutButton}
          </div>
        )}
      </header>

      {/* md and up: sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-crust p-5 md:flex">
        <div>
          <p className="text-2xl font-bold text-text">forTWINKs</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-subtext-0">Admin</p>
        </div>

        <nav className="mt-10 space-y-6" aria-label="Admin navigation">
          {tabButtons}
        </nav>

        <div className="mt-auto">{logoutButton}</div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col p-3 pt-0 md:p-3 md:pl-0">
        <header className="items-center gap-4 px-2 pb-3 pt-1 md:px-3 md:pb-4 md:pt-3">
          <h1 className="text-2xl font-bold tracking-tight text-text md:text-4xl">
            {current.title}
          </h1>
          <p className="mt-1 text-sm font-semibold text-subtext-0">
            {current.subtitle}
          </p>
        </header>

        <div className="min-h-0 flex-1 rounded-2xl border-2 border-surface-1 bg-mantle p-3 shadow-[inset_0_6px_0_0_color-mix(in_srgb,var(--color-mantle),black_12%)] sm:p-6 md:rounded-3xl md:p-10">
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
