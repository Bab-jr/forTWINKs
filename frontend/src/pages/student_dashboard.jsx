import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function Student_Dashboard() {
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [isCourseRequestOpen, setIsCourseRequestOpen] = useState(false);
  const [courseRequestSubject, setCourseRequestSubject] = useState("");
  const [courseRequestReason, setCourseRequestReason] = useState("");
  const [courseRequestError, setCourseRequestError] = useState("");
  const [courseRequestMessage, setCourseRequestMessage] = useState("");
  const [submittingCourseRequest, setSubmittingCourseRequest] = useState(false);
  const [error, setError] = useState("");
  const [choiceMessage, setChoiceMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      const access = localStorage.getItem("access");
      if (!access) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const headers = { Authorization: `Bearer ${access}` };
        const [userResponse, classesResponse, applicationsResponse] = await Promise.all([
          fetch("/api/auth/me/", { headers }),
          fetch("/api/auth/student/classes/", { headers }),
          fetch("/api/auth/tutor-applications/", { headers }),
        ]);

        if (
          userResponse.status === 401
          || classesResponse.status === 401
          || applicationsResponse.status === 401
        ) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        if (!userResponse.ok) {
          throw new Error("Could not load your account. Please try again.");
        }

        const currentUser = await userResponse.json();
        if (currentUser.is_superuser) {
          navigate("/admin-dashboard", { replace: true });
          return;
        }
        if (!classesResponse.ok || !applicationsResponse.ok) {
          throw new Error("Could not load your classes or tutor applications. Please try again.");
        }

        const [availableClasses, tutorApplications] = await Promise.all([
          classesResponse.json(),
          applicationsResponse.json(),
        ]);
        const applicationsByClass = new Map();
        tutorApplications.forEach((application) => {
          if (!applicationsByClass.has(application.requested_class)) {
            applicationsByClass.set(application.requested_class, application);
          }
        });
        const classesWithApplications = availableClasses.map((classItem) => {
          const application = applicationsByClass.get(classItem.id);
          return {
            ...classItem,
            tutor_application_status: application?.status || null,
            tutor_application_reapply_on: application?.reapply_on || null,
            tutor_application_can_reapply: application?.can_reapply || false,
          };
        });
        if (!cancelled) {
          setUser(currentUser);
          setClasses(classesWithApplications);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message || "Could not load the student dashboard.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function applyToClass() {
    if (!selectedClass || selectedClass.enrollment_status) return;

    setApplying(true);
    setChoiceMessage("");
    try {
      const response = await fetch(
        `/api/auth/student/classes/${selectedClass.id}/attend/`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${localStorage.getItem("access")}` },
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
        throw new Error(data.detail || "Could not join this class. Please try again.");
      }

      const updates = {
        is_attending: data.is_attending,
        enrollment_status: data.enrollment_status,
        attendee_count: data.attendee_count,
      };
      setClasses((currentClasses) => currentClasses.map((classItem) => (
        classItem.id === selectedClass.id ? { ...classItem, ...updates } : classItem
      )));
      setSelectedClass((current) => current ? { ...current, ...updates } : current);
      setChoiceMessage(
        data.enrollment_status === "waitlisted"
          ? "The class is full. You have been added to the waitlist."
          : "You have been enrolled in this class.",
      );
    } catch (requestError) {
      setChoiceMessage(requestError.message || "Could not join this class.");
    } finally {
      setApplying(false);
    }
  }

  async function withdrawFromClass() {
    if (!selectedClass || !selectedClass.enrollment_status) return;

    setWithdrawing(true);
    setChoiceMessage("");
    try {
      const response = await fetch(
        `/api/auth/student/classes/${selectedClass.id}/withdraw/`,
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

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Could not withdraw from this class. Please try again.");
      }

      const updates = {
        is_attending: false,
        enrollment_status: null,
        attendee_count: data.attendee_count,
      };
      setClasses((currentClasses) => currentClasses.map((classItem) => (
        classItem.id === selectedClass.id ? { ...classItem, ...updates } : classItem
      )));
      setSelectedClass((current) => current ? { ...current, ...updates } : current);
      setChoiceMessage("You have withdrawn from this class.");
    } catch (requestError) {
      setChoiceMessage(requestError.message || "Could not withdraw from this class.");
    } finally {
      setWithdrawing(false);
    }
  }

  async function submitCourseRequest(event) {
    event.preventDefault();
    setSubmittingCourseRequest(true);
    setCourseRequestError("");
    try {
      const response = await fetch("/api/auth/course-requests/", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject: courseRequestSubject.trim(),
          reason: courseRequestReason.trim(),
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
        throw new Error(detail || "Could not submit your class request.");
      }

      setCourseRequestMessage("Your class request has been sent to the administrators.");
      setCourseRequestSubject("");
      setCourseRequestReason("");
      setIsCourseRequestOpen(false);
    } catch (requestError) {
      setCourseRequestError(requestError.message || "Could not submit your class request.");
    } finally {
      setSubmittingCourseRequest(false);
    }
  }

  function openClassOptions(classItem) {
    setSelectedClass(classItem);
    setChoiceMessage("");
  }

  function logOut() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    navigate("/login", { replace: true });
  }

  function tutorApplicationLabel(classItem) {
    if (classItem.tutor_application_status === "pending") return "Already applied";
    if (classItem.tutor_application_status === "approved") return "Application accepted";
    if (classItem.has_pending_tutor_application) return "Another tutor application is pending";
    if (classItem.tutor_application_status === "rejected") {
      if (classItem.tutor_application_can_reapply) return "Apply again to be a tutor";
      const reapplyDate = new Date(`${classItem.tutor_application_reapply_on}T00:00:00`);
      return `Application denied - reapply after ${reapplyDate.toLocaleDateString()}`;
    }
    if (classItem.tutor_name) return "This class already has a tutor";
    if (classItem.is_attending) return "You are enrolled in this class";
    return "Apply to be a tutor";
  }

  function canApplyToTutorClass(classItem) {
    if (classItem.is_attending || classItem.tutor_name) return false;
    if (classItem.tutor_application_status === "pending"
      || classItem.tutor_application_status === "approved") {
      return false;
    }
    if (classItem.has_pending_tutor_application) return false;
    return classItem.tutor_application_status !== "rejected"
      || classItem.tutor_application_can_reapply;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Student Portal</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Student Dashboard</h1>
            {user && (
              <p className="mt-2 text-sm text-slate-600">
                {user.name} <span className="px-1 text-slate-400">·</span> {user.student_number}
              </p>
            )}
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            onClick={logOut}
          >
            Log out
          </button>
        </header>

        <section className="mt-10">
          <div className="mb-5">
            <h2 className="text-2xl font-semibold">Available Classes</h2>
            <p className="mt-1 text-sm text-slate-600">Select a class to apply to join or apply to be its tutor.</p>
          </div>

          {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {loading ? (
            <p className="text-slate-600">Loading classes...</p>
          ) : !error ? (
            <>
              {classes.length === 0 && (
                <p className="mb-5 rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
                  There are no classes available yet.
                </p>
              )}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {classes.map((classItem) => (
                <article key={classItem.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                  <button
                    type="button"
                    aria-label={`Choose an action for ${classItem.subject}`}
                    className="flex min-h-60 w-full flex-col p-5 text-left transition hover:bg-blue-50/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-600"
                    onClick={() => openClassOptions(classItem)}
                  >
                    <span className="text-lg font-semibold text-slate-900">{classItem.subject}</span>
                    <span className="mt-4 grid w-full gap-3 text-sm">
                      <span>
                        <span className="block font-medium text-slate-500">Days</span>
                        <span className="mt-0.5 block text-slate-800">{classItem.day.join(", ")}</span>
                      </span>
                      <span>
                        <span className="block font-medium text-slate-500">Time</span>
                        <span className="mt-0.5 block text-slate-800">{classItem.time.slice(0, 5)}</span>
                      </span>
                      <span>
                        <span className="block font-medium text-slate-500">Venue</span>
                        <span className="mt-0.5 block text-slate-800">{classItem.venue}</span>
                      </span>
                    </span>
                    <span className="mt-auto flex w-full justify-between gap-4 border-t border-slate-100 pt-4 text-sm">
                      <span className="text-slate-600">
                        Tutor <span className="font-medium text-slate-900">{classItem.tutor_name || "Not assigned"}</span>
                      </span>
                      <span className="text-slate-600">
                        Attendees <span className="font-medium text-slate-900">{classItem.attendee_count}/{classItem.max_attendees}</span>
                      </span>
                    </span>
                    {classItem.enrollment_status && (
                      <span className={`mt-3 self-start rounded-full px-2.5 py-1 text-xs font-semibold ${
                        classItem.enrollment_status === "enrolled"
                          ? "bg-green-50 text-green-800"
                          : "bg-amber-50 text-amber-800"
                      }`}>
                        {classItem.enrollment_status === "enrolled" ? "Enrolled" : "Waitlisted"}
                      </span>
                    )}
                  </button>
                </article>
              ))}
              <button
                type="button"
                className="flex min-h-60 flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 p-5 text-center text-blue-800 transition hover:border-blue-500 hover:bg-blue-50"
                onClick={() => {
                  setCourseRequestError("");
                  setCourseRequestMessage("");
                  setIsCourseRequestOpen(true);
                }}
              >
                <span className="text-4xl font-light" aria-hidden="true">+</span>
                <span className="mt-2 font-semibold">Request new class</span>
              </button>
            </div>
            </>
          ) : null}
          {courseRequestMessage && (
            <p role="status" className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">
              {courseRequestMessage}
            </p>
          )}
        </section>
      </div>

      {selectedClass && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !applying && !withdrawing) setSelectedClass(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-options-heading"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
          >
            <h2 id="class-options-heading" className="text-xl font-semibold text-slate-900">
              {selectedClass.subject}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {selectedClass.day.join(", ")} at {selectedClass.time.slice(0, 5)} · {selectedClass.venue}
            </p>
            <div className="mt-6 grid gap-3">
              <button
                type="button"
                disabled={!canApplyToTutorClass(selectedClass)}
                className="rounded-lg border border-blue-200 px-4 py-3 text-left font-semibold text-blue-800 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => navigate(`/tutor-application/${selectedClass.id}`)}
              >
                {tutorApplicationLabel(selectedClass)}
              </button>
              <button
                type="button"
                disabled={Boolean(selectedClass.enrollment_status) || applying || withdrawing}
                className="rounded-lg bg-blue-700 px-4 py-3 text-left font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={applyToClass}
              >
                {applying
                  ? "Applying..."
                  : withdrawing
                    ? "Withdrawing..."
                  : selectedClass.enrollment_status === "enrolled"
                    ? "Already enrolled in this class"
                    : selectedClass.enrollment_status === "waitlisted"
                      ? "Already on the waitlist"
                    : "Apply to be in this class"}
              </button>
              {selectedClass.enrollment_status && (
                <button
                  type="button"
                  disabled={applying || withdrawing}
                  className="rounded-lg border border-red-200 px-4 py-3 text-left font-semibold text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                  onClick={withdrawFromClass}
                >
                  {withdrawing ? "Withdrawing..." : "Withdraw from this class"}
                </button>
              )}
            </div>
            {choiceMessage && (
              <p role="status" className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                {choiceMessage}
              </p>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setSelectedClass(null)}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
      {isCourseRequestOpen && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submittingCourseRequest) {
              setIsCourseRequestOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-request-heading"
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
          >
            <h2 id="course-request-heading" className="text-xl font-semibold text-slate-900">
              Request a new class
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Choose an existing subject or type a new one, then tell us why it should be taught.
            </p>
            <form className="mt-5 space-y-4" onSubmit={submitCourseRequest}>
              <div>
                <label htmlFor="course-request-subject" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Subject
                </label>
                <input
                  id="course-request-subject"
                  type="text"
                  list="existing-class-subjects"
                  required
                  maxLength={255}
                  value={courseRequestSubject}
                  onChange={(event) => setCourseRequestSubject(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                <datalist id="existing-class-subjects">
                  {[...new Set(classes.map((classItem) => classItem.subject))].map((subject) => (
                    <option key={subject} value={subject} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="course-request-reason" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Why should this class be taught?
                </label>
                <textarea
                  id="course-request-reason"
                  required
                  rows={4}
                  value={courseRequestReason}
                  onChange={(event) => setCourseRequestReason(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              {courseRequestError && (
                <p role="alert" className="text-sm text-red-700">{courseRequestError}</p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={submittingCourseRequest}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  onClick={() => setIsCourseRequestOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCourseRequest}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-50"
                >
                  {submittingCourseRequest ? "Submitting..." : "Submit request"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default Student_Dashboard;
