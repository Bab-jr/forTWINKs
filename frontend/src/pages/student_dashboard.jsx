import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

// shared styles, matching the auth form and admin panel
const BUTTON =
  "cursor-pointer rounded-xl font-bold tracking-wide transition hover:brightness-110 active:translate-y-1 active:shadow-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100";
const BUTTON_PRIMARY = `${BUTTON} bg-green text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)]`;
const BUTTON_SECONDARY = `${BUTTON} bg-surface-0 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)]`;
const BUTTON_ACCENT = `${BUTTON} bg-mauve text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-mauve),black_30%)]`;
const BUTTON_DANGER = `${BUTTON} bg-red text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)]`;

const INPUT =
  "w-full rounded-xl bg-base px-4 py-2.5 font-semibold text-text ring-2 ring-surface-1 " +
  "placeholder:text-overlay-0 focus:outline-none focus:ring-lavender";

const BACKDROP = "fixed inset-0 flex items-center justify-center bg-crust/80 p-3 sm:p-6";
const DIALOG =
  "animate-page-in motion-reduce:animate-none max-h-full w-full overflow-y-auto rounded-2xl bg-base p-6 ring-2 ring-surface-0 sm:p-8";

// one color per class letter badge, repeating (full class names so Tailwind picks them up)
const CARD_COLORS = [
  "bg-mauve", "bg-blue", "bg-peach", "bg-teal", "bg-pink", "bg-green", "bg-maroon",
  "bg-sapphire", "bg-yellow", "bg-lavender", "bg-red", "bg-sky", "bg-flamingo", "bg-rosewater",
];

function Logo() {
  return <img src="/favicon2.svg" alt="" className="size-12 shrink-0 md:size-14" />;
}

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
    <div className=" flex min-h-dvh flex-col bg-crust text-text">
      <header className="flex flex-col gap-4 p-3 sm:flex-row sm:items-center sm:justify-between md:p-5">
        <div className="flex px-5 items-center gap-3">
          <Logo />
          <p className="text-2xl font-bold text-text md:text-3xl">forTWINKs</p>
        </div>

        {/* user card */}
        <div className="flex items-center gap-3 rounded-2xl bg-base p-3 ring-2 ring-surface-0">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lavender text-lg font-bold uppercase text-base"
          >
            {user?.name?.charAt(0) || "?"}
          </span>
          <div className="min-w-0 flex-1 sm:mr-3">
            <p className="truncate font-bold text-text">{user?.name || "Student"}</p>
            <p className="truncate text-xs font-semibold text-subtext-0">{user?.student_number}</p>
          </div>
          <button type="button" className={`${BUTTON_DANGER} shrink-0 px-4 py-2 text-sm`} onClick={logOut}>
            Log out
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col p-3 pt-0 md:p-5 md:pt-0">
        <section
          aria-label="Available classes"
          className="flex-1 rounded-2xl border-2 border-surface-2 bg-surface-0 p-3 shadow-[inset_0_6px_0_0_var(--color-surface-2)] sm:p-6 md:rounded-3xl md:p-10"
        >
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-text md:text-3xl">
              Available Classes
            </h1>
            <p className="mt-1 text-sm font-semibold text-subtext-0">
              Select a class to join or apply to be its tutor.
            </p>
          </div>

          {courseRequestMessage && (
            <p role="status" className="mb-5 rounded-xl bg-base px-4 py-3 text-sm font-semibold text-green ring-2 ring-green">
              {courseRequestMessage}
            </p>
          )}
          {error && (
            <p role="alert" className="mb-5 rounded-xl bg-base px-4 py-3 text-sm font-semibold text-red ring-2 ring-red">
              {error}
            </p>
          )}

          {loading ? (
            <p className="animate-page-in motion-reduce:animate-none font-semibold text-subtext-0">
              Loading classes...
            </p>
          ) : !error ? (
            <>
              {classes.length === 0 && (
                <p className="mb-5 rounded-2xl bg-base p-6 font-semibold text-subtext-0 ring-2 ring-surface-1">
                  No classes yet. Be the first to request one! 🌱
                </p>
              )}
              <div className="animate-page-in motion-reduce:animate-none grid grid-cols-1 gap-5 pb-1 md:grid-cols-2 xl:grid-cols-3">
                {classes.map((classItem, index) => (
                  <button
                    key={classItem.id}
                    type="button"
                    aria-label={`Choose an action for ${classItem.subject}`}
                    className={`${BUTTON} flex min-h-60 w-full flex-col bg-base p-5 text-left text-text ring-2 ring-surface-1 shadow-[0_6px_0_0_var(--color-surface-2)] hover:-translate-y-1 motion-reduce:hover:translate-y-0`}
                    onClick={() => openClassOptions(classItem)}
                  >
                    <span className="flex w-full items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block break-words text-xl font-bold">{classItem.subject}</span>
                        {classItem.enrollment_status && (
                          <span className={`mt-2 inline-block rounded-lg px-2.5 py-1 text-xs font-bold text-base ${
                            classItem.enrollment_status === "enrolled" ? "bg-green" : "bg-peach"
                          }`}>
                            {classItem.enrollment_status === "enrolled" ? "Enrolled" : "Waitlisted"}
                          </span>
                        )}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex size-12 shrink-0 items-center justify-center rounded-xl text-2xl font-bold uppercase text-crust ${CARD_COLORS[index % CARD_COLORS.length]}`}
                      >
                        {classItem.subject.trim().charAt(0)}
                      </span>
                    </span>
                    <span className="mb-4 mt-4 grid w-full gap-3 text-sm">
                      {[
                        ["Days", classItem.day.join(", "), "text-blue"],
                        ["Time", classItem.time.slice(0, 5), "text-peach"],
                        ["Venue", classItem.venue, "text-teal"],
                      ].map(([label, value, color]) => (
                        <span key={label}>
                          <span className={`block text-xs font-bold uppercase ${color}`}>{label}</span>
                          <span className="mt-0.5 block font-semibold">{value}</span>
                        </span>
                      ))}
                    </span>
                    <span className="mt-auto flex w-full flex-wrap justify-between gap-2 border-t-2 border-surface-0 pt-4 text-sm font-semibold text-subtext-0">
                      <span>
                        Tutor <span className="text-text">{classItem.tutor_name || "Not assigned"}</span>
                      </span>
                      <span>
                        Attendees <span className="text-text">{classItem.attendee_count}/{classItem.max_attendees}</span>
                      </span>
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  className={`${BUTTON} flex min-h-60 flex-col items-center justify-center border-2 border-dashed border-mauve p-5 text-center text-mauve hover:bg-base`}
                  onClick={() => {
                    setCourseRequestError("");
                    setCourseRequestMessage("");
                    setIsCourseRequestOpen(true);
                  }}
                >
                  <span className="text-4xl" aria-hidden="true">+</span>
                  <span className="mt-2">Request new class</span>
                </button>
              </div>
            </>
          ) : null}
        </section>
      </main>

      {selectedClass && (
        <div
          className={`${BACKDROP} z-10`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !applying && !withdrawing) setSelectedClass(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-options-heading"
            className={`${DIALOG} max-w-md`}
          >
            <h2 id="class-options-heading" className="text-2xl font-bold text-text">
              {selectedClass.subject}
            </h2>
            <p className="mt-1 text-sm font-semibold text-subtext-0">
              {selectedClass.day.join(", ")} at {selectedClass.time.slice(0, 5)} · {selectedClass.venue}
            </p>
            <div className="mt-6 grid gap-4">
              <button
                type="button"
                disabled={Boolean(selectedClass.enrollment_status) || applying || withdrawing}
                className={`${BUTTON_PRIMARY} px-4 py-3`}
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
              <button
                type="button"
                disabled={!canApplyToTutorClass(selectedClass)}
                className={`${BUTTON_ACCENT} px-4 py-3`}
                onClick={() => navigate(`/tutor-application/${selectedClass.id}`)}
              >
                {tutorApplicationLabel(selectedClass)}
              </button>
              {selectedClass.enrollment_status && (
                <button
                  type="button"
                  disabled={applying || withdrawing}
                  className={`${BUTTON_DANGER} px-4 py-3`}
                  onClick={withdrawFromClass}
                >
                  {withdrawing ? "Withdrawing..." : "Withdraw from this class"}
                </button>
              )}
            </div>
            {choiceMessage && (
              <p role="status" className="mt-5 rounded-lg border border-surface-0 bg-mantle px-4 py-3 text-sm font-semibold text-text">
                {choiceMessage}
              </p>
            )}
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                className={`${BUTTON_SECONDARY} px-4 py-2 text-sm`}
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
          className={`${BACKDROP} z-20`}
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
            className={`${DIALOG} max-w-lg`}
          >
            <h2 id="course-request-heading" className="text-2xl font-bold text-text">
              Request a new class
            </h2>
            <p className="mt-1 text-sm font-semibold text-subtext-0">
              Choose an existing subject or type a new one, then tell us why it should be taught.
            </p>
            <form className="mt-6 space-y-5" onSubmit={submitCourseRequest}>
              <div>
                <label htmlFor="course-request-subject" className="mb-2 block text-sm font-bold text-text">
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
                  className={INPUT}
                />
                <datalist id="existing-class-subjects">
                  {[...new Set(classes.map((classItem) => classItem.subject))].map((subject) => (
                    <option key={subject} value={subject} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="course-request-reason" className="mb-2 block text-sm font-bold text-text">
                  Why should this class be taught?
                </label>
                <textarea
                  id="course-request-reason"
                  required
                  rows={4}
                  value={courseRequestReason}
                  onChange={(event) => setCourseRequestReason(event.target.value)}
                  className={INPUT}
                />
              </div>
              {courseRequestError && (
                <p role="alert" className="text-sm font-semibold text-red">{courseRequestError}</p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={submittingCourseRequest}
                  className={`${BUTTON_SECONDARY} px-4 py-2 text-sm`}
                  onClick={() => setIsCourseRequestOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCourseRequest}
                  className={`${BUTTON_PRIMARY} px-4 py-2 text-sm`}
                >
                  {submittingCourseRequest ? "Submitting..." : "Submit request"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Student_Dashboard;
