import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const emptyForm = { subject: "", day: [], time: "", venue: "", max_attendees: "30" };

function Class_Management({
  courseRequest,
  onCourseRequestCancelled,
  onCourseRequestCreated,
}) {
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState(() => (
    courseRequest ? { ...emptyForm, subject: courseRequest.subject } : emptyForm
  ));
  const [isModalOpen, setIsModalOpen] = useState(Boolean(courseRequest));
  const [editingClassId, setEditingClassId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingClassId, setDeletingClassId] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function loadClasses() {
      const access = localStorage.getItem("access");
      if (!access) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch("/api/auth/classes/", {
          headers: { Authorization: `Bearer ${access}` },
        });
        if (response.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load classes. Check your admin access and try again.");
        }
        const data = await response.json();
        if (!cancelled) setClasses(data);
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || "Could not load classes.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadClasses();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  function openCreateForm() {
    setEditingClassId(null);
    setForm(emptyForm);
    setError("");
    setIsModalOpen(true);
  }

  function openEditForm(classItem) {
    setEditingClassId(classItem.id);
    setForm({
      subject: classItem.subject,
      day: classItem.day,
      time: classItem.time.slice(0, 5),
      venue: classItem.venue,
      max_attendees: String(classItem.max_attendees),
    });
    setError("");
    setIsModalOpen(true);
  }

  function closeClassForm() {
    setIsModalOpen(false);
    if (courseRequest) onCourseRequestCancelled();
  }

  async function saveClass(event) {
    event.preventDefault();
    if (form.day.length === 0) {
      setError("Select at least one day for the class.");
      return;
    }

    const isEditing = editingClassId !== null;
    const isAcceptingCourseRequest = Boolean(courseRequest);
    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        isEditing
          ? `/api/auth/classes/${editingClassId}/`
          : isAcceptingCourseRequest
            ? `/api/auth/admin/course-requests/${courseRequest.id}/decision/`
            : "/api/auth/classes/",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(isAcceptingCourseRequest ? {
            decision: "accept",
            class_data: {
              subject: form.subject.trim(),
              day: weekdays.filter((day) => form.day.includes(day)),
              time: form.time,
              venue: form.venue.trim(),
              max_attendees: Number(form.max_attendees),
            },
          } : {
            subject: form.subject.trim(),
            day: weekdays.filter((day) => form.day.includes(day)),
            time: form.time,
            venue: form.venue.trim(),
            max_attendees: Number(form.max_attendees),
          }),
        },
      );

      if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        const detail = data.detail || Object.values(data.class_data || data)
          .flat()
          .find((message) => typeof message === "string");
        throw new Error(detail || `Could not ${isEditing ? "update" : "create"} this class.`);
      }

      const savedClass = isAcceptingCourseRequest ? data.class : data;
      setClasses((currentClasses) => {
        const updatedClasses = isEditing
          ? currentClasses.map((classItem) => classItem.id === editingClassId ? savedClass : classItem)
          : [...currentClasses, savedClass];
        return updatedClasses.sort((first, second) => first.time.localeCompare(second.time));
      });
      setForm(emptyForm);
      setEditingClassId(null);
      setIsModalOpen(false);
      if (isAcceptingCourseRequest) onCourseRequestCreated();
    } catch (requestError) {
      setError(requestError.message || `Could not ${isEditing ? "update" : "create"} this class.`);
    } finally {
      setSaving(false);
    }
  }

  async function deleteClass(classItem) {
    if (!window.confirm(`Delete "${classItem.subject}"? Associated class requests will also be removed. This cannot be undone.`)) return;

    setDeletingClassId(classItem.id);
    setError("");
    try {
      const response = await fetch(`/api/auth/classes/${classItem.id}/`, {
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
        throw new Error(data.detail || "Could not delete this class.");
      }

      setClasses((currentClasses) => currentClasses.filter((item) => item.id !== classItem.id));
      if (editingClassId === classItem.id) {
        setEditingClassId(null);
        setIsModalOpen(false);
      }
    } catch (requestError) {
      setError(requestError.message || "Could not delete this class.");
    } finally {
      setDeletingClassId(null);
    }
  }

  return (
    <div>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Class Management</h1>
        <p className="mt-2 text-sm text-slate-600">Text here Lol</p>
      </header>

      {error && !isModalOpen && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p className="mt-8 text-slate-600">Loading classes...</p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((classItem) => (
            <article
              key={classItem.id}
              className="flex min-h-56 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-semibold text-slate-900">{classItem.subject}</h2>
              <dl className="mt-4 grid gap-3 text-sm">
                <div>
                  <dt className="font-medium text-slate-500">Days</dt>
                  <dd className="mt-0.5 text-slate-800">{classItem.day.join(", ")}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Time</dt>
                  <dd className="mt-0.5 text-slate-800">{classItem.time.slice(0, 5)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Venue</dt>
                  <dd className="mt-0.5 text-slate-800">{classItem.venue}</dd>
                </div>
              </dl>
              <div className="mt-auto flex justify-between gap-4 border-t border-slate-100 pt-4 text-sm">
                <p className="text-slate-600">
                  Tutor <span className="font-medium text-slate-900">{classItem.tutor_name || "Not assigned"}</span>
                </p>
                <p className="text-slate-600">
                  Attendees <span className="font-medium text-slate-900">{classItem.attendee_count}/{classItem.max_attendees}</span>
                </p>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => openEditForm(classItem)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={deletingClassId === classItem.id}
                  className="rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-50"
                  onClick={() => deleteClass(classItem)}
                >
                  {deletingClassId === classItem.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}

          <button
            type="button"
            className="flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 p-5 text-center text-blue-800 transition hover:border-blue-500 hover:bg-blue-50"
            onClick={openCreateForm}
          >
            <span className="text-4xl font-light" aria-hidden="true">+</span>
            <span className="mt-2 font-semibold">Add new class</span>
          </button>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) closeClassForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-class-heading"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
          >
            <h2 id="edit-class-heading" className="text-xl font-semibold text-slate-900">
              {courseRequest
                ? "Create class from request"
                : editingClassId === null ? "Add new class" : "Edit class"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {courseRequest
                ? `Requested by ${courseRequest.applicant_name}: ${courseRequest.reason}`
                : "Set the subject, days, time, and venue."}
            </p>
            <form className="mt-5 space-y-4" onSubmit={saveClass}>
              <div>
                <label htmlFor="class-subject" className="mb-1.5 block text-sm font-medium text-slate-700">Subject</label>
                <input
                  id="class-subject"
                  required
                  maxLength={255}
                  autoFocus
                  value={form.subject}
                  onChange={(event) => setForm({ ...form, subject: event.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <fieldset>
                  <legend className="mb-1.5 block text-sm font-medium text-slate-700">Days</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {weekdays.map((day) => (
                      <label key={day} className="flex items-center gap-2 rounded-md border border-slate-200 px-2.5 py-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.day.includes(day)}
                          onChange={(event) => {
                            const daySelection = event.target.checked
                              ? [...form.day, day]
                              : form.day.filter((selectedDay) => selectedDay !== day);
                            setForm({ ...form, day: daySelection });
                          }}
                          className="size-4 accent-blue-700"
                        />
                        {day}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div>
                <label htmlFor="class-time" className="mb-1.5 block text-sm font-medium text-slate-700">Time</label>
                <input
                  id="class-time"
                  type="time"
                  required
                  value={form.time}
                  onChange={(event) => setForm({ ...form, time: event.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label htmlFor="class-venue" className="mb-1.5 block text-sm font-medium text-slate-700">Venue</label>
                <input
                  id="class-venue"
                  required
                  maxLength={255}
                  value={form.venue}
                  onChange={(event) => setForm({ ...form, venue: event.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label htmlFor="class-max-attendees" className="mb-1.5 block text-sm font-medium text-slate-700">Maximum attendees</label>
                <input
                  id="class-max-attendees"
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={form.max_attendees}
                  onChange={(event) => setForm({ ...form, max_attendees: event.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  onClick={closeClassForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : courseRequest
                      ? "Create class and accept request"
                      : editingClassId === null ? "Create class" : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Class_Management;
