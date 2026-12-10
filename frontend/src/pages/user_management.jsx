import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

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

  function renderTable(title, tableUsers) {
    return (
      <section className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {title} <span className="ml-1 text-sm font-medium text-slate-500">({tableUsers.length})</span>
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-5 py-3 font-semibold">Student number</th>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Class status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No {title.toLowerCase()} found.
                  </td>
                </tr>
              )}
              {tableUsers.map((user) => {
                const isEditing = editingUserId === user.id;
                return (
                  <tr key={user.id} className="text-slate-700">
                    <td className="px-5 py-3">
                      {isEditing ? (
                        <input
                          aria-label={`Name for ${user.name}`}
                          className="w-full rounded-md border border-slate-300 px-2.5 py-2"
                          value={editValues.name}
                          onChange={(event) => setEditValues({ ...editValues, name: event.target.value })}
                        />
                      ) : user.name}
                    </td>
                    <td className="px-5 py-3">
                      {isEditing ? (
                        <input
                          aria-label={`Student number for ${user.name}`}
                          className="w-full rounded-md border border-slate-300 px-2.5 py-2"
                          maxLength={9}
                          value={editValues.student_number}
                          onChange={(event) => setEditValues({ ...editValues, student_number: event.target.value })}
                        />
                      ) : user.student_number}
                    </td>
                    <td className="px-5 py-3">
                      {isEditing ? (
                        <input
                          aria-label={`Email for ${user.name}`}
                          className="w-full rounded-md border border-slate-300 px-2.5 py-2"
                          type="email"
                          value={editValues.email}
                          onChange={(event) => setEditValues({ ...editValues, email: event.target.value })}
                        />
                      ) : user.email || "—"}
                    </td>
                    <td className="px-5 py-3">
                      {user.class_statuses.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {user.class_statuses.map((classStatus) => (
                            <span key={`${classStatus.class_id}:${classStatus.status}`} className="inline-flex items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  classStatus.status === "enrolled" || classStatus.status === "tutor"
                                    ? "bg-green-50 text-green-800"
                                    : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {classStatus.subject}: {classStatus.status}
                              </span>
                              {(classStatus.status === "enrolled" || classStatus.status === "tutor") && (
                                <button
                                  type="button"
                                  disabled={removingClassStatusKey === `${user.id}:${classStatus.class_id}`}
                                  aria-label={`Remove ${user.name} from ${classStatus.subject} as ${classStatus.status}`}
                                  className="rounded px-1.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                  onClick={() => removeClassStatus(user, classStatus)}
                                >
                                  Remove
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={saving}
                              className="rounded-md bg-blue-700 px-3 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                              onClick={() => saveUser(user.id)}
                            >
                              {saving ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              className="rounded-md border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                              onClick={() => setEditingUserId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="rounded-md border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                              onClick={() => startEditing(user)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={user.is_current_user || deletingUserId === user.id}
                              title={user.is_current_user ? "You cannot delete your own admin account." : undefined}
                              className="rounded-md border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              onClick={() => deleteUser(user)}
                            >
                              {deletingUserId === user.id ? "Deleting..." : "Delete"}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (loading) {
    return <p className="text-slate-600">Loading users...</p>;
  }

  const students = users.filter((user) => !user.is_superuser);
  const admins = users.filter((user) => user.is_superuser);

  return (
    <div>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">User Management</h1>
        <p className="mt-2 text-sm text-slate-600">User stuff bla bla bla</p>
      </header>
      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {renderTable("Students", students)}
      {renderTable("Admins", admins)}
    </div>
  );
}

export default User_Management;
