import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function getErrorMessage(data, fallback) {
  const firstError = Object.values(data)
    .flat()
    .find((message) => typeof message === "string");
  return firstError || fallback;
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

  return (
    <div className="space-y-12">
    <section id="tutor_applications">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Tutor Applications</h1>
        <p className="mt-2 text-sm text-slate-600">Review applicants and their qualifications PDF.</p>
      </header>

      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? (
        <p className="mt-8 text-slate-600">Loading tutor applications...</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Student number</th>
                <th className="px-5 py-3 font-semibold">Applicant</th>
                <th className="px-5 py-3 font-semibold">Class</th>
                <th className="px-5 py-3 font-semibold">Credentials</th>
                <th className="px-5 py-3 font-semibold">Submitted</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No tutor applications have been submitted.
                  </td>
                </tr>
              ) : applications.map((application) => (
                <tr key={application.id} className="text-slate-700">
                  <td className="px-5 py-3">{application.student_number}</td>
                  <td className="px-5 py-3">{application.applicant_name}</td>
                  <td className="px-5 py-3">{application.class_subject}</td>
                  <td className="px-5 py-3">
                    {application.credential_url ? (
                      <button
                        type="button"
                        className="font-semibold text-blue-700 hover:underline"
                        onClick={() => downloadCredential(application)}
                      >
                        Download PDF
                      </button>
                    ) : "Unavailable"}
                  </td>
                  <td className="px-5 py-3">{new Date(application.time).toLocaleString()}</td>
                  <td className="px-5 py-3 capitalize">
                    {application.status === "approved"
                      ? "Accepted"
                      : application.status === "rejected"
                        ? "Denied"
                        : "Pending"}
                  </td>
                  <td className="px-5 py-3">
                    {application.status === "pending" ? (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={workingApplicationId === application.id}
                          className="rounded-md bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                          onClick={() => reviewApplication(application, "accept")}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={workingApplicationId === application.id}
                          className="rounded-md border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          onClick={() => reviewApplication(application, "deny")}
                        >
                          Deny
                        </button>
                      </div>
                    ) : <span className="block text-right text-slate-400">Reviewed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
    <section id="course_requests">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Administration</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Course Requests</h2>
        <p className="mt-2 text-sm text-slate-600">Review requests for new classes from students.</p>
      </header>

      {loading ? (
        <p className="mt-6 text-slate-600">Loading course requests...</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Student number</th>
                <th className="px-5 py-3 font-semibold">Requester</th>
                <th className="px-5 py-3 font-semibold">Subject</th>
                <th className="px-5 py-3 font-semibold">Submitted</th>
                <th className="px-5 py-3 font-semibold">Reason</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courseRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No course requests have been submitted.
                  </td>
                </tr>
              ) : courseRequests.map((courseRequest) => (
                <tr key={courseRequest.id} className="text-slate-700">
                  <td className="px-5 py-3">{courseRequest.student_number}</td>
                  <td className="px-5 py-3">{courseRequest.applicant_name}</td>
                  <td className="px-5 py-3">{courseRequest.subject}</td>
                  <td className="px-5 py-3">{new Date(courseRequest.time).toLocaleString()}</td>
                  <td className="max-w-sm whitespace-pre-wrap px-5 py-3">{courseRequest.reason}</td>
                  <td className="px-5 py-3 capitalize">
                    {courseRequest.status === "approved"
                      ? "Accepted"
                      : courseRequest.status === "rejected"
                        ? "Denied"
                        : "Pending"}
                  </td>
                  <td className="px-5 py-3">
                    {courseRequest.status === "pending" ? (
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={workingCourseRequestId === courseRequest.id}
                          className="rounded-md bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                          onClick={() => onAcceptCourseRequest(courseRequest)}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={workingCourseRequestId === courseRequest.id}
                          className="rounded-md border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          onClick={() => denyCourseRequest(courseRequest)}
                        >
                          Deny
                        </button>
                      </div>
                    ) : <span className="block text-right text-slate-400">Reviewed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
    </div>
  );
}

export default Notifications;
