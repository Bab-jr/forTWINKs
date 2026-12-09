import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Student_Dashboard() {
  const [user, setUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [error, setError] = useState("");
  const [choiceMessage, setChoiceMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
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
        const [userResponse, classesResponse] = await Promise.all([
          fetch("/api/auth/me/", { headers }),
          fetch("/api/auth/student/classes/", { headers }),
        ]);

        if (userResponse.status === 401 || classesResponse.status === 401) {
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
        if (!classesResponse.ok) {
          throw new Error("Could not load classes. Please try again.");
        }

        const availableClasses = await classesResponse.json();
        if (!cancelled) {
          setUser(currentUser);
          setClasses(availableClasses);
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
    if (!selectedClass || selectedClass.is_attending) return;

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

      setClasses((currentClasses) => currentClasses.map((classItem) => (
        classItem.id === selectedClass.id
          ? { ...classItem, is_attending: true, attendee_count: data.attendee_count }
          : classItem
      )));
      setSelectedClass((current) => (
        current
          ? { ...current, is_attending: true, attendee_count: data.attendee_count }
          : current
      ));
      setChoiceMessage("You have been added to this class.");
    } catch (requestError) {
      setChoiceMessage(requestError.message || "Could not join this class.");
    } finally {
      setApplying(false);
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
          ) : !error && classes.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">There are no classes available yet.</p>
          ) : (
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
                        Attendees <span className="font-medium text-slate-900">{classItem.attendee_count}</span>
                      </span>
                    </span>
                    {classItem.is_attending && (
                      <span className="mt-3 self-start rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800">
                        Joined
                      </span>
                    )}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {selectedClass && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !applying) setSelectedClass(null);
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
                className="rounded-lg border border-blue-200 px-4 py-3 text-left font-semibold text-blue-800 hover:bg-blue-50"
                onClick={() => setChoiceMessage("Tutor applications are not available yet.")}
              >
                Apply to be a tutor
              </button>
              <button
                type="button"
                disabled={selectedClass.is_attending || applying}
                className="rounded-lg bg-blue-700 px-4 py-3 text-left font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={applyToClass}
              >
                {applying
                  ? "Applying..."
                  : selectedClass.is_attending
                    ? "Already attending this class"
                    : "Apply to be in this class"}
              </button>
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
    </main>
  );
}

export default Student_Dashboard;
