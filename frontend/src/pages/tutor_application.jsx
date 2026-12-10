import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function getErrorMessage(data, fallback) {
  const firstError = Object.values(data)
    .flat()
    .find((message) => typeof message === "string");
  return firstError || fallback;
}

function Tutor_Application() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [classItem, setClassItem] = useState(null);
  const [qualificationFile, setQualificationFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadApplicationForm() {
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
        if (!userResponse.ok || !classesResponse.ok) {
          throw new Error("Could not load the tutor application form.");
        }

        const [currentUser, classes] = await Promise.all([
          userResponse.json(),
          classesResponse.json(),
        ]);
        if (!cancelled) {
          setUser(currentUser);
          setClassItem(classes.find((item) => item.id === Number(classId)) || null);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message || "Could not load the tutor application form.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadApplicationForm();
    return () => {
      cancelled = true;
    };
  }, [classId, navigate]);

  async function submitApplication(event) {
    event.preventDefault();
    if (!classItem) return;
    if (!user.has_tutor_qualifications && !qualificationFile) {
      setError("Upload your qualifications PDF to apply.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("requested_class", String(classItem.id));
      if (qualificationFile) {
        formData.append("qualification_file", qualificationFile);
      }

      const response = await fetch("/api/auth/tutor-applications/", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("access")}` },
        body: formData,
      });

      if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        navigate("/login", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Could not submit your application."));
      }
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || "Could not submit your application.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main className="p-8 text-slate-600">Loading tutor application...</main>;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-10">
      <section className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Tutor application</p>
        <h1 className="mt-1 text-2xl font-bold">Apply to tutor a class</h1>
        {user && (
          <p className="mt-2 text-sm text-slate-600">
            {user.name} · {user.student_number}
          </p>
        )}

        {submitted ? (
          <div className="mt-6">
            <p role="status" className="rounded-lg bg-green-50 p-4 text-sm font-medium text-green-800">
              Your tutor application is pending admin review.
            </p>
            <button
              type="button"
              className="mt-5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => navigate("/student-dashboard")}
            >
              Return to dashboard
            </button>
          </div>
        ) : !classItem ? (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            This class is unavailable for tutor applications.
          </p>
        ) : classItem.has_pending_tutor_application ? (
          <p role="status" className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            A tutor application for this class is already pending admin review.
          </p>
        ) : (
          <>
            <div className="mt-5 rounded-lg bg-slate-50 p-4">
              <p className="font-semibold">{classItem.subject}</p>
              <p className="mt-1 text-sm text-slate-600">
                {classItem.day.join(", ")} · {classItem.time.slice(0, 5)} · {classItem.venue}
              </p>
            </div>

            <form className="mt-6 space-y-5" onSubmit={submitApplication}>
              {user?.has_tutor_qualifications ? (
                <p className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
                  Your qualifications PDF is already saved and will be reused for this application.
                </p>
              ) : (
                <div>
                  <label htmlFor="qualification-file" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Qualifications PDF
                  </label>
                  <input
                    id="qualification-file"
                    type="file"
                    accept=".pdf,application/pdf"
                    required
                    onChange={(event) => setQualificationFile(event.target.files?.[0] || null)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
              )}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => navigate("/student-dashboard")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit application"}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

export default Tutor_Application;
