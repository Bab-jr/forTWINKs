import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch as fetch } from "../api.js";

function describeDetails(details) {
  const changedFields = details.changed_fields || [];
  const studentNumber = details.student_number;
  const descriptions = [];

  if (changedFields.length) descriptions.push(`Fields: ${changedFields.join(", ")}`);
  if (studentNumber) descriptions.push(`Student number: ${studentNumber}`);
  return descriptions.join(" · ") || "—";
}

function Audits() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function loadAuditLogs() {
      const access = localStorage.getItem("access");
      if (!access) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await fetch("/api/auth/admin/audit-logs/", {
          headers: { Authorization: `Bearer ${access}` },
        });
        if (response.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          navigate("/login", { replace: true });
          return;
        }
        if (!response.ok) {
          throw new Error("Could not load audit logs. Check your admin access and try again.");
        }
        const data = await response.json();
        if (!cancelled) setAuditLogs(data);
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || "Could not load audit logs.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAuditLogs();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <section>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Administration</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Audit Logs</h1>
        <p className="mt-2 text-sm text-slate-600">
          Review database changes, when they occurred, and who performed them.
        </p>
      </header>

      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? (
        <p className="mt-8 text-slate-600">Loading audit logs...</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Time</th>
                <th className="px-5 py-3 font-semibold">User</th>
                <th className="px-5 py-3 font-semibold">Action</th>
                <th className="px-5 py-3 font-semibold">Record</th>
                <th className="px-5 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No database changes have been recorded.
                  </td>
                </tr>
              ) : auditLogs.map((entry) => (
                <tr key={entry.id} className="text-slate-700">
                  <td className="whitespace-nowrap px-5 py-3">
                    {new Date(entry.timestamp).toLocaleString()}
                  </td>
                  <td className="px-5 py-3">{entry.actor_name}</td>
                  <td className="px-5 py-3 capitalize">{entry.action}</td>
                  <td className="px-5 py-3">
                    <span className="font-medium">{entry.object_label || `${entry.model_name} #${entry.object_id}`}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{entry.model_name}</span>
                  </td>
                  <td className="px-5 py-3">{describeDetails(entry.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Audits;
