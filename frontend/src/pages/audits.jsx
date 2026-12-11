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

const CARD = "rounded-xl bg-base ring-2 ring-surface-1 shadow-[0_6px_0_0_var(--color-surface-2)]";

function actionColor(action) {
  if (/creat|add/i.test(action)) return "bg-green/20 text-green";
  if (/delet|remov/i.test(action)) return "bg-red/15 text-red";
  return "bg-blue/15 text-blue";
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

  const recordName = (entry) => entry.object_label || `${entry.model_name} #${entry.object_id}`;
  const actionBadge = (entry) => (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold capitalize ${actionColor(entry.action)}`}>
      {entry.action}
    </span>
  );

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl bg-base px-4 py-3 text-sm font-semibold text-red ring-2 ring-red">
          {error}
        </p>
      )}

      {loading ? (
        <p className="font-semibold text-subtext-0">Loading audit logs...</p>
      ) : (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-text">
            Activity <span className="ml-1 text-sm font-semibold text-subtext-0">({auditLogs.length})</span>
          </h2>

          {auditLogs.length === 0 ? (
            <p className={`${CARD} px-5 py-8 text-center font-semibold text-subtext-0`}>
              No database changes have been recorded.
            </p>
          ) : (
            <>
              {/* phones and tablets: one card per entry */}
              <ul className="grid gap-5 pb-1.5 lg:grid-cols-2 xl:hidden">
                {auditLogs.map((entry) => (
                  <li key={entry.id} className={`${CARD} p-5 text-sm font-semibold text-text`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words font-bold">{recordName(entry)}</p>
                      {actionBadge(entry)}
                    </div>
                    <p className="text-xs text-subtext-0">{entry.model_name}</p>
                    <p className="mt-3 break-words">{describeDetails(entry.details)}</p>
                    <p className="mt-3 text-xs text-subtext-0">
                      {entry.actor_name} · {new Date(entry.timestamp).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>

              {/* wide screens: table */}
              <div className={`${CARD} hidden overflow-x-auto xl:block`}>
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-subtext-0 [&_th]:bg-mantle">
                    <tr>
                      {["Time", "User", "Action", "Record", "Details"].map((label) => (
                        <th key={label} className="px-5 py-3 font-bold">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-surface-0">
                    {auditLogs.map((entry) => (
                      <tr key={entry.id} className="font-semibold text-text transition hover:bg-mantle/60">
                        <td className="whitespace-nowrap px-5 py-3">{new Date(entry.timestamp).toLocaleString()}</td>
                        <td className="px-5 py-3">{entry.actor_name}</td>
                        <td className="px-5 py-3">{actionBadge(entry)}</td>
                        <td className="px-5 py-3">
                          {recordName(entry)}
                          <span className="mt-0.5 block text-xs text-subtext-0">{entry.model_name}</span>
                        </td>
                        <td className="px-5 py-3">{describeDetails(entry.details)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export default Audits;
