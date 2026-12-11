import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const emptyForm = { subject: "", day: [], time: "", venue: "", max_attendees: "30" };

const BUTTON =
  "cursor-pointer rounded-xl font-bold tracking-wide transition hover:brightness-110 active:translate-y-1 active:shadow-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100";

const BUTTON_PRIMARY = `${BUTTON} bg-green text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)]`;
const BUTTON_SECONDARY = `${BUTTON} bg-surface-0 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)]`;
const BUTTON_DANGER = `${BUTTON} bg-red text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)]`;

const INPUT =
  "w-full rounded-xl bg-base px-4 py-2.5 font-semibold text-text ring-2 ring-surface-1 " +
  "placeholder:text-overlay-0 focus:outline-none focus:ring-lavender";

const BACKDROP = "fixed inset-0 flex items-center justify-center bg-crust/80 p-3 sm:p-6";
const DIALOG =
  "animate-page-in motion-reduce:animate-none max-h-full w-full overflow-y-auto rounded-2xl bg-base p-6 ring-2 ring-surface-0 sm:p-8";

const CARD_COLORS = [
  "bg-mauve", "bg-blue", "bg-peach", "bg-teal", "bg-pink", "bg-green", "bg-maroon",
  "bg-sapphire", "bg-yellow", "bg-lavender", "bg-red", "bg-sky", "bg-flamingo", "bg-rosewater",
];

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
      {error && !isModalOpen && (
        <p role="alert" className="mb-5 rounded-xl bg-base px-4 py-3 text-sm font-semibold text-red ring-2 ring-red">
          {error}
        </p>
      )}

      {loading ? (
        <p className="font-semibold text-subtext-0">Loading classes...</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 pb-1 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((classItem, index) => (
            <article
              key={classItem.id}
              className="flex min-h-60 flex-col rounded-xl bg-base p-5 text-text shadow-[0_6px_0_0_var(--color-surface-2)] ring-2 ring-surface-1"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words text-xl font-bold">{classItem.subject}</h2>
                <span
                  aria-hidden="true"
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl font-bold uppercase text-crust ${CARD_COLORS[index % CARD_COLORS.length]}`}
                >
                  {classItem.subject.trim().charAt(0)}
                </span>
              </div>
              <dl className="mb-4 mt-4 grid gap-3 text-sm">
                {[
                  ["Days", classItem.day.join(", "), "text-blue"],
                  ["Time", classItem.time.slice(0, 5), "text-peach"],
                  ["Venue", classItem.venue, "text-teal"],
                ].map(([label, value, color]) => (
                  <div key={label}>
                    <dt className={`text-xs font-bold uppercase ${color}`}>{label}</dt>
                    <dd className="mt-0.5 font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto flex flex-wrap justify-between gap-2 border-t-2 border-surface-0 pt-4 text-sm font-semibold text-subtext-0">
                <p>
                  Tutor <span className="text-text">{classItem.tutor_name || "Not assigned"}</span>
                </p>
                <p>
                  Attendees <span className="text-text">{classItem.attendee_count}/{classItem.max_attendees}</span>
                </p>
              </div>
              <div className="mt-4 flex justify-end gap-3 pb-1">
                <button type="button" className={`${BUTTON_SECONDARY} px-4 py-2 text-sm`} onClick={() => openEditForm(classItem)}>
                  Edit
                </button>
                <button
                  type="button"
                  disabled={deletingClassId === classItem.id}
                  className={`${BUTTON_DANGER} px-4 py-2 text-sm`}
                  onClick={() => deleteClass(classItem)}
                >
                  {deletingClassId === classItem.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}

          <button
            type="button"
            className={`${BUTTON} flex min-h-60 flex-col items-center justify-center border-2 border-dashed border-mauve p-5 text-center text-mauve hover:bg-base`}
            onClick={openCreateForm}
          >
            <span className="text-4xl" aria-hidden="true">+</span>
            <span className="mt-2">Add new class</span>
          </button>
        </div>
      )}

      {isModalOpen && (
        <div
          className={`${BACKDROP} z-40`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) closeClassForm();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-class-heading"
            className={`${DIALOG} max-w-lg`}
          >
            <h2 id="edit-class-heading" className="text-2xl font-bold text-text">
              {courseRequest
                ? "Create class from request"
                : editingClassId === null ? "Add new class" : "Edit class"}
            </h2>
            <p className="mt-1 text-sm font-semibold text-subtext-0">
              {courseRequest
                ? `Requested by ${courseRequest.applicant_name}: ${courseRequest.reason}`
                : "Set the subject, days, time, and venue."}
            </p>
            <form className="mt-6 space-y-5" onSubmit={saveClass}>
              <div>
                <label htmlFor="class-subject" className="mb-2 block text-sm font-bold text-text">Subject</label>
                <input
                  id="class-subject"
                  required
                  maxLength={255}
                  autoFocus
                  value={form.subject}
                  onChange={(event) => setForm({ ...form, subject: event.target.value })}
                  className={INPUT}
                />
              </div>
              <div>
                <fieldset>
                  <legend className="mb-2 block text-sm font-bold text-text">Days</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {weekdays.map((day) => (
                      <label key={day} className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-text ring-2 ring-surface-1 has-checked:bg-mauve/15 has-checked:ring-mauve">
                        <input
                          type="checkbox"
                          checked={form.day.includes(day)}
                          onChange={(event) => {
                            const daySelection = event.target.checked
                              ? [...form.day, day]
                              : form.day.filter((selectedDay) => selectedDay !== day);
                            setForm({ ...form, day: daySelection });
                          }}
                          className="size-4 shrink-0 accent-mauve"
                        />
                        {day}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div>
                <label htmlFor="class-time" className="mb-2 block text-sm font-bold text-text">Time</label>
                <input
                  id="class-time"
                  type="time"
                  required
                  value={form.time}
                  onChange={(event) => setForm({ ...form, time: event.target.value })}
                  className={INPUT}
                />
              </div>
              <div>
                <label htmlFor="class-venue" className="mb-2 block text-sm font-bold text-text">Venue</label>
                <input
                  id="class-venue"
                  required
                  maxLength={255}
                  value={form.venue}
                  onChange={(event) => setForm({ ...form, venue: event.target.value })}
                  className={INPUT}
                />
              </div>
              <div>
                <label htmlFor="class-max-attendees" className="mb-2 block text-sm font-bold text-text">Maximum attendees</label>
                <input
                  id="class-max-attendees"
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={form.max_attendees}
                  onChange={(event) => setForm({ ...form, max_attendees: event.target.value })}
                  className={INPUT}
                />
              </div>
              {error && <p role="alert" className="text-sm font-semibold text-red">{error}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  className={`${BUTTON_SECONDARY} px-4 py-2 text-sm`}
                  onClick={closeClassForm}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`${BUTTON_PRIMARY} px-4 py-2 text-sm`}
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
