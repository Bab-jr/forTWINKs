import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function getErrorMessage(data, fallback) {
  const firstError = Object.values(data)
    .flat()
    .find((message) => typeof message === "string");
  return firstError || fallback;
}

const BUTTON =
  "cursor-pointer rounded-xl px-4 py-2 text-sm font-bold tracking-wide transition hover:brightness-110 active:translate-y-1 active:shadow-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100";
const btnGreen = `${BUTTON} bg-green text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)]`;
const btnRed = `${BUTTON} bg-red text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-red),black_25%)]`;
const btnBlue = `${BUTTON} bg-blue text-base shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-blue),black_25%)]`;
const CARD = "rounded-xl bg-base ring-2 ring-surface-1 shadow-[0_6px_0_0_var(--color-surface-2)]";

function statusBadge(status) {
  const [label, color] = status === "approved"
    ? ["Accepted", "bg-green/20 text-green"]
    : status === "rejected"
      ? ["Denied", "bg-red/15 text-red"]
      : ["Pending", "bg-yellow/25 text-peach"];
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${color}`}>{label}</span>;
}

function Notifications({ onAcceptCourseRequest }) {
  const [applications, setApplications] = useState([]);
  const [courseRequests, setCourseRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingApplicationId, setWorkingApplicationId] = useState(null);
  const [workingCourseRequestId, setWorkingCourseRequestId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function loadApplications() {
      const access = localStorage.getItem("access");
      if (!access) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const headers = { Authorization: `Bearer ${access}` };
        const [applicationsResponse, courseRequestsResponse] = await Promise.all([
          fetch("/api/auth/admin/tutor-applications/", { headers }),
          fetch("/api/auth/admin/course-requests/", { headers }),
        ]);
        if (applicationsResponse.status === 401 || courseRequestsResponse.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        const [applicationData, courseRequestData] = await Promise.all([
          applicationsResponse.json(),
          courseRequestsResponse.json(),
        ]);
        if (!applicationsResponse.ok || !courseRequestsResponse.ok) {
          throw new Error("Could not load admin notifications.");
        }
        if (!cancelled) {
          setApplications(applicationData);
          setCourseRequests(courseRequestData);
        }
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError.message || "Could not load tutor applications.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadApplications();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function downloadCredential(application) {
    setError("");
    try {
      const response = await fetch(application.credential_url, {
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
        throw new Error(getErrorMessage(data, "Could not download this PDF."));
      }

      const fileUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = "qualifications.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (requestError) {
      setError(requestError.message || "Could not download this PDF.");
    }
  }

  async function reviewApplication(application, decision) {
    setWorkingApplicationId(application.id);
    setError("");
    try {
      const response = await fetch(
        `/api/auth/admin/tutor-applications/${application.id}/decision/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ decision }),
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
        throw new Error(getErrorMessage(data, "Could not review this application."));
      }
      setApplications((current) => current.map((item) => (
        item.id === application.id ? data : item
      )));
    } catch (requestError) {
      setError(requestError.message || "Could not review this application.");
    } finally {
      setWorkingApplicationId(null);
    }
  }

  async function denyCourseRequest(courseRequest) {
    setWorkingCourseRequestId(courseRequest.id);
    setError("");
    try {
      const response = await fetch(
        `/api/auth/admin/course-requests/${courseRequest.id}/decision/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access")}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ decision: "deny" }),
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
        throw new Error(getErrorMessage(data, "Could not deny this course request."));
      }
      setCourseRequests((current) => current.map((item) => (
        item.id === courseRequest.id ? data.course_request : item
      )));
    } catch (requestError) {
      setError(requestError.message || "Could not deny this course request.");
    } finally {
      setWorkingCourseRequestId(null);
    }
  }

  function renderActions(item, working, onAccept, onDeny) {
    if (item.status !== "pending") {
      return <span className="text-sm font-semibold text-overlay-1">Reviewed</span>;
    }
    return (
      <>
        <button type="button" disabled={working} className={btnGreen} onClick={onAccept}>
          Accept
        </button>
        <button type="button" disabled={working} className={btnRed} onClick={onDeny}>
          Deny
        </button>
      </>
    );
  }

  // cards on phones and tablets, a table on wide screens
  function renderTable({ id, title, empty, rows, columns, actions }) {
    return (
      <section id={id} className="space-y-4">
        <h2 className="text-2xl font-bold text-text">
          {title} <span className="ml-1 text-sm font-semibold text-subtext-0">({rows.length})</span>
        </h2>

        {rows.length === 0 ? (
          <p className={`${CARD} px-5 py-8 text-center font-semibold text-subtext-0`}>{empty}</p>
        ) : (
          <>
            <ul className="grid gap-5 pb-1.5 lg:grid-cols-2 xl:hidden">
              {rows.map((row) => (
                <li key={row.id} className={`${CARD} p-5`}>
                  <dl className="space-y-3 text-sm font-semibold text-text">
                    {columns.map(([label, render]) => (
                      <div key={label}>
                        <dt className="text-xs font-bold uppercase tracking-wide text-overlay-1">{label}</dt>
                        <dd className="mt-1 break-words">{render(row)}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-3 pb-1">{actions(row)}</div>
                </li>
              ))}
            </ul>

            <div className={`${CARD} hidden overflow-x-auto xl:block`}>
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-subtext-0 [&_th]:bg-mantle">
                  <tr>
                    {columns.map(([label]) => (
                      <th key={label} className="px-5 py-3 font-bold">{label}</th>
                    ))}
                    <th className="px-5 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-surface-0">
                  {rows.map((row) => (
                    <tr key={row.id} className="font-semibold text-text transition hover:bg-mantle/60">
                      {columns.map(([label, render]) => (
                        <td key={label} className="max-w-sm break-words px-5 py-3">{render(row)}</td>
                      ))}
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-3 pb-1">{actions(row)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-10">
      {error && (
        <p role="alert" className="rounded-xl bg-base px-4 py-3 text-sm font-semibold text-red ring-2 ring-red">
          {error}
        </p>
      )}

      {loading ? (
        <p className="font-semibold text-subtext-0">Loading notifications...</p>
      ) : (
        <>
          {renderTable({
            id: "tutor_applications",
            title: "Tutor Applications",
            empty: "No tutor applications have been submitted.",
            rows: applications,
            columns: [
              ["Student number", (item) => item.student_number],
              ["Applicant", (item) => item.applicant_name],
              ["Class", (item) => item.class_subject],
              ["Credentials", (item) => item.credential_url ? (
                <button type="button" className={btnBlue} onClick={() => downloadCredential(item)}>
                  Download PDF
                </button>
              ) : "Unavailable"],
              ["Submitted", (item) => new Date(item.time).toLocaleString()],
              ["Status", (item) => statusBadge(item.status)],
            ],
            actions: (item) => renderActions(
              item,
              workingApplicationId === item.id,
              () => reviewApplication(item, "accept"),
              () => reviewApplication(item, "deny"),
            ),
          })}

          {renderTable({
            id: "course_requests",
            title: "Course Requests",
            empty: "No course requests have been submitted.",
            rows: courseRequests,
            columns: [
              ["Student number", (item) => item.student_number],
              ["Requester", (item) => item.applicant_name],
              ["Subject", (item) => item.subject],
              ["Submitted", (item) => new Date(item.time).toLocaleString()],
              ["Reason", (item) => <span className="whitespace-pre-wrap">{item.reason}</span>],
              ["Status", (item) => statusBadge(item.status)],
            ],
            actions: (item) => renderActions(
              item,
              workingCourseRequestId === item.id,
              () => onAcceptCourseRequest(item),
              () => denyCourseRequest(item),
            ),
          })}
        </>
      )}
    </div>
  );
}

export default Notifications;
