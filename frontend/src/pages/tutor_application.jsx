import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function getErrorMessage(data, fallback) {
  const firstError = Object.values(data)
    .flat()
    .find((message) => typeof message === "string");
  return firstError || fallback;
}

const BUTTON =
  "cursor-pointer rounded-xl font-bold tracking-wide transition hover:brightness-110 active:translate-y-1 active:shadow-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100";
const BUTTON_PRIMARY = `${BUTTON} bg-green text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)]`;
const BUTTON_SECONDARY = `${BUTTON} bg-surface-0 text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)]`;

const PAGE = "app-background flex min-h-dvh flex-col items-center justify-center gap-6 bg-crust p-3 text-text sm:p-6";
const NOTICE = "rounded-xl bg-mantle px-4 py-3 text-sm font-semibold ring-2";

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
    return (
      <main className={PAGE}>
        <p className="animate-page-in motion-reduce:animate-none font-semibold text-subtext-0">
          Loading tutor application...
        </p>
      </main>
    );
  }

  return (
    <main className={PAGE}>
      <img src="/logo.svg" alt="forTWINKs" className="h-auto w-50" />

      <section className="animate-page-in motion-reduce:animate-none w-full max-w-md space-y-6 rounded-2xl bg-base p-6 ring-2 ring-surface-0 sm:p-10">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Apply to tutor</h1>
          {user && (
            <p className="mt-1 text-sm font-semibold text-subtext-0">
              {user.name} · {user.student_number}
            </p>
          )}
        </div>

        {submitted ? (
          <>
            <p role="status" className={`${NOTICE} text-green ring-green`}>
              Your tutor application is pending admin review.
            </p>
            <button type="button" className={`${BUTTON_PRIMARY} w-full py-2.5`} onClick={() => navigate("/student-dashboard")}>
              Return to dashboard
            </button>
          </>
        ) : !classItem || classItem.has_pending_tutor_application ? (
          <>
            {!classItem ? (
              <p role="alert" className={`${NOTICE} text-red ring-red`}>
                This class is unavailable for tutor applications.
              </p>
            ) : (
              <p role="status" className={`${NOTICE} text-peach ring-peach`}>
                A tutor application for this class is already pending admin review.
              </p>
            )}
            <button type="button" className={`${BUTTON_SECONDARY} w-full py-2.5`} onClick={() => navigate("/student-dashboard")}>
              Return to dashboard
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4 rounded-xl bg-mantle p-4">
              <span
                aria-hidden="true"
                className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-mauve text-2xl font-bold uppercase text-crust"
              >
                {classItem.subject.trim().charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="break-words text-lg font-bold">{classItem.subject}</p>
                <p className="text-sm font-semibold text-subtext-0">
                  {classItem.day.join(", ")} · {classItem.time.slice(0, 5)} · {classItem.venue}
                </p>
              </div>
            </div>

            <form className="space-y-6" onSubmit={submitApplication}>
              {user?.has_tutor_qualifications ? (
                <p className={`${NOTICE} text-blue ring-blue`}>
                  Your qualifications PDF is already saved and will be reused for this application.
                </p>
              ) : (
                <div>
                  <label htmlFor="qualification-file" className="mb-2 block text-sm font-bold">
                    Qualifications PDF
                  </label>
                  <input
                    id="qualification-file"
                    type="file"
                    accept=".pdf,application/pdf"
                    required
                    onChange={(event) => setQualificationFile(event.target.files?.[0] || null)}
                    className="w-full cursor-pointer rounded-xl border-2 border-dashed border-mauve p-3 text-sm font-semibold text-subtext-0 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-mauve file:px-3 file:py-2 file:font-bold file:text-crust"
                  />
                </div>
              )}
              {error && <p role="alert" className={`${NOTICE} text-red ring-red`}>{error}</p>}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  className={`${BUTTON_SECONDARY} px-4 py-2.5 text-sm`}
                  onClick={() => navigate("/student-dashboard")}
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className={`${BUTTON_PRIMARY} px-4 py-2.5 text-sm`}>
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
