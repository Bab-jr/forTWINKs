import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

const BUTTON =
  "cursor-pointer rounded-xl px-4 py-2 text-sm font-bold tracking-wide transition hover:brightness-110 active:translate-y-1 active:shadow-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100";
const btnNeutral = `${BUTTON} bg-surface-0 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)]`;
const btnGreen = `${BUTTON} bg-green text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)]`;
const btnRed = `${BUTTON} bg-red text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)]`;
const CARD = "rounded-xl bg-base ring-2 ring-surface-1 shadow-[0_6px_0_0_var(--color-surface-2)]";

const inputClass = "w-full rounded-xl bg-base px-3 py-2 text-sm font-semibold text-text ring-2 ring-surface-1 placeholder:text-overlay-0 focus:outline-none focus:ring-lavender";

const FIELDS = [
  { key: "name", label: "Name" },
  { key: "student_number", label: "Student number", inputProps: { maxLength: 9 } },
  { key: "email", label: "Email", inputProps: { type: "email" } },
];

function User_Management() {
  const [users, setUsers] = useState([]);
  const [editingUserId, setEditingUserId] = useState(null);
  const [editValues, setEditValues] = useState({ name: "", student_number: "", email: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [removingClassStatusKey, setRemovingClassStatusKey] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      const access = localStorage.getItem("access");
      if (!access) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch("/api/auth/users/", {
          headers: { Authorization: `Bearer ${access}` },
        });
        if (response.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load users. Check your admin access and try again.");
        }
        const data = await response.json();
        if (!cancelled) setUsers(data);
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message || "Could not load users.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  function startEditing(user) {
    setEditingUserId(user.id);
    setEditValues({
      name: user.name,
      student_number: user.student_number,
      email: user.email || "",
    });
    setError("");
  }

  async function saveUser(userId) {
    if (!editValues.name.trim() || !editValues.student_number.trim()) {
      setError("Name and student number are required.");
      return;
    }
    if (editValues.student_number.trim().length > 9) {
      setError("Student number must be 9 characters or fewer.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/users/${userId}/`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: editValues.name.trim(),
          student_number: editValues.student_number.trim(),
          email: editValues.email.trim(),
        }),
      });

      if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        const detail = data.detail || Object.values(data)
          .flat()
          .find((message) => typeof message === "string");
        throw new Error(detail || "Could not update this account.");
      }

      setUsers((currentUsers) => currentUsers.map((user) => user.id === userId ? data : user));
      setEditingUserId(null);
    } catch (requestError) {
      setError(requestError.message || "Could not update this account.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Delete ${user.name}'s account? This cannot be undone.`)) return;

    setDeletingUserId(user.id);
    setError("");
    try {
      const response = await fetch(`/api/auth/users/${user.id}/`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("access")}` },
      });

      if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Could not delete this account.");
      }

      setUsers((currentUsers) => currentUsers.filter((item) => item.id !== user.id));
      if (editingUserId === user.id) setEditingUserId(null);
    } catch (requestError) {
      setError(requestError.message || "Could not delete this account.");
    } finally {
      setDeletingUserId(null);
    }
  }

  async function removeClassStatus(user, classStatus) {
    const statusLabel = classStatus.status === "tutor" ? "tutor" : "enrolled student";
    if (!window.confirm(`Remove ${user.name} from ${classStatus.subject} as ${statusLabel}?`)) return;

    const statusKey = `${user.id}:${classStatus.class_id}`;
    setRemovingClassStatusKey(statusKey);
    setError("");
    try {
      const response = await fetch(
        `/api/auth/users/${user.id}/class-status/${classStatus.class_id}/`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${localStorage.getItem("access")}` },
        },
      );

      if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }
      if (!response.ok) {
        const data = await response.json();
        const detail = data.detail || Object.values(data)
          .flat()
          .find((message) => typeof message === "string");
        throw new Error(detail || "Could not remove this class status.");
      }

      const refreshResponse = await fetch("/api/auth/users/", {
        headers: { Authorization: `Bearer ${localStorage.getItem("access")}` },
      });
      if (refreshResponse.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }
      if (!refreshResponse.ok) {
        throw new Error("The class status was removed, but the user list could not be refreshed.");
      }
      setUsers(await refreshResponse.json());
    } catch (requestError) {
      setError(requestError.message || "Could not remove this class status.");
    } finally {
      setRemovingClassStatusKey(null);
    }
  }

  // shared pieces, used by both the card layout and the table layout

  function renderField(user, { key, label, inputProps }) {
    if (editingUserId !== user.id) return user[key] || "—";
    return (
      <input
        aria-label={`${label} for ${user.name}`}
        className={inputClass}
        value={editValues[key]}
        onChange={(event) => setEditValues({ ...editValues, [key]: event.target.value })}
        {...inputProps}
      />
    );
  }

  function renderClassStatuses(user) {
    if (user.class_statuses.length === 0) return "—";
    return (
      <div className="flex flex-wrap gap-2">
        {user.class_statuses.map((classStatus) => (
          <span key={`${classStatus.class_id}:${classStatus.status}`} className="inline-flex items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                classStatus.status === "enrolled" || classStatus.status === "tutor"
                  ? "bg-green/20 text-green"
                  : "bg-yellow/25 text-peach"
              }`}
            >
              {classStatus.subject}: {classStatus.status}
            </span>
            {(classStatus.status === "enrolled" || classStatus.status === "tutor") && (
              <button
                type="button"
                disabled={removingClassStatusKey === `${user.id}:${classStatus.class_id}`}
                aria-label={`Remove ${user.name} from ${classStatus.subject} as ${classStatus.status}`}
                className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-red ring-2 ring-red transition hover:bg-red/15 disabled:opacity-50"
                onClick={() => removeClassStatus(user, classStatus)}
              >
                Remove
              </button>
            )}
          </span>
        ))}
      </div>
    );
  }

  function renderActions(user) {
    if (editingUserId === user.id) {
      return (
        <>
          <button type="button" disabled={saving} className={btnGreen} onClick={() => saveUser(user.id)}>
            {saving ? "Saving..." : "Save"}
          </button>
          <button type="button" disabled={saving} className={btnNeutral} onClick={() => setEditingUserId(null)}>
            Cancel
          </button>
        </>
      );
    }
    return (
      <>
        <button type="button" className={btnNeutral} onClick={() => startEditing(user)}>
          Edit
        </button>
        <button
          type="button"
          disabled={user.is_current_user || deletingUserId === user.id}
          title={user.is_current_user ? "You cannot delete your own admin account." : undefined}
          className={btnRed}
          onClick={() => deleteUser(user)}
        >
          {deletingUserId === user.id ? "Deleting..." : "Delete"}
        </button>
      </>
    );
  }

  function renderTable(title, tableUsers) {
    const heading = (
      <h2 className="text-2xl font-bold text-text">
        {title} <span className="ml-1 text-sm font-semibold text-subtext-0">({tableUsers.length})</span>
      </h2>
    );

    if (tableUsers.length === 0) {
      return (
        <section className="space-y-4">
          {heading}
          <p className={`${CARD} px-5 py-8 text-center font-semibold text-subtext-0`}>
            No {title.toLowerCase()} found.
          </p>
        </section>
      );
    }

    return (
      <section className="space-y-4">
        {heading}

        {/* phones and tablets: one card per user */}
        <ul className="grid gap-5 pb-1.5 lg:grid-cols-2 xl:hidden">
          {tableUsers.map((user) => (
            <li key={user.id} className={`${CARD} p-5`}>
              <dl className="space-y-3 text-sm font-semibold text-text">
                {FIELDS.map((field) => (
                  <div key={field.key}>
                    <dt className="text-xs font-bold uppercase tracking-wide text-overlay-1">{field.label}</dt>
                    <dd className="mt-1 break-words">{renderField(user, field)}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-overlay-1">Class status</dt>
                  <dd className="mt-1">{renderClassStatuses(user)}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-3 pb-1">{renderActions(user)}</div>
            </li>
          ))}
        </ul>

        {/* wide screens: table */}
        <div className={`${CARD} hidden overflow-x-auto xl:block`}>
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-subtext-0 [&_th]:bg-mantle">
              <tr>
                {FIELDS.map((field) => (
                  <th key={field.key} className="px-5 py-3 font-bold">{field.label}</th>
                ))}
                <th className="px-5 py-3 font-bold">Class status</th>
                <th className="px-5 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-surface-0">
              {tableUsers.map((user) => (
                <tr key={user.id} className="font-semibold text-text transition hover:bg-mantle/60">
                  {FIELDS.map((field) => (
                    <td key={field.key} className="px-5 py-3">{renderField(user, field)}</td>
                  ))}
                  <td className="px-5 py-3">{renderClassStatuses(user)}</td>
                  <td className="px-5 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-3 pb-1">{renderActions(user)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (loading) {
    return <p className="font-semibold text-subtext-0">Loading users...</p>;
  }

  const students = users.filter((user) => !user.is_superuser);
  const admins = users.filter((user) => user.is_superuser);

  return (
    <div className="space-y-10">
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-base px-4 py-3 text-sm font-semibold text-red ring-2 ring-red"
        >
          {error}
        </p>
      )}
      {renderTable("Students", students)}
      {renderTable("Admins", admins)}
    </div>
  );
}

export default User_Management;
