import { useState, useEffect, useCallback } from "react";

const API = "http://localhost:8080/api/events";

const VIOLATION_COLORS = {
  API_KEY:      { bg: "bg-red-100",    text: "text-red-700",    label: "API Key" },
  SOURCE_CODE:  { bg: "bg-orange-100", text: "text-orange-700", label: "Source Code" },
  CREDIT_CARD:  { bg: "bg-purple-100", text: "text-purple-700", label: "Credit Card" },
  SSN:          { bg: "bg-pink-100",   text: "text-pink-700",   label: "SSN" },
  PRIVATE_KEY:  { bg: "bg-yellow-100", text: "text-yellow-700", label: "Private Key" },
};

function ViolationBadge({ type }) {
  const c = VIOLATION_COLORS[type] ?? { bg: "bg-gray-100", text: "text-gray-700", label: type };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
}

function MetricCard({ label, value, icon, accent }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
      <div className={`text-3xl w-12 h-12 flex items-center justify-center rounded-lg ${accent}`}>{icon}</div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

export default function App() {
  const [events, setEvents]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [lastFetch, setLastFetch] = useState(null);

  const fetchEvents = useCallback(async () => {
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setEvents(data ?? []);
      setError(null);
      setLastFetch(new Date());
    } catch {
      setError("Cannot reach backend — is the Go server running on :8080?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 5000);
    return () => clearInterval(interval);
  }, [fetchEvents]);

  const today = new Date().toDateString();
  const todayEvents    = events.filter(e => new Date(e.timestamp).toDateString() === today);
  const uniqueDomains  = new Set(events.map(e => e.domain)).size;
  const uniqueUsers    = new Set(events.map(e => e.user_email)).size;

  const violationCounts = events.reduce((acc, e) => {
    acc[e.violation_type] = (acc[e.violation_type] || 0) + 1;
    return acc;
  }, {});
  const topViolation = Object.entries(violationCounts).sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <header className="bg-blue-700 text-white shadow">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <h1 className="text-lg font-bold leading-none">Swif.ai Shadow AI Guard</h1>
              <p className="text-blue-200 text-xs mt-0.5">IT Admin Governance Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {lastFetch && (
              <span className="text-blue-200 text-xs hidden sm:block">
                Updated {lastFetch.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={fetchEvents}
              className="bg-blue-600 hover:bg-blue-500 text-white text-sm px-3 py-1.5 rounded-lg transition"
            >
              ↻ Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <MetricCard label="Violations Today"  value={todayEvents.length} icon="🚨" accent="bg-red-50" />
          <MetricCard label="Total Events"       value={events.length}      icon="📋" accent="bg-blue-50" />
          <MetricCard label="Domains Monitored"  value={uniqueDomains}      icon="🌐" accent="bg-indigo-50" />
          <MetricCard label="Employees Flagged"  value={uniqueUsers}        icon="👥" accent="bg-amber-50" />
        </div>

        {/* Top Violation Banner */}
        {topViolation && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3 flex items-center gap-3 text-sm text-red-800">
            <span className="text-lg">⚠️</span>
            <span>
              Most common violation:{" "}
              <strong>{VIOLATION_COLORS[topViolation[0]]?.label ?? topViolation[0]}</strong>
              {" "}({topViolation[1]} {topViolation[1] === 1 ? "event" : "events"})
            </span>
          </div>
        )}

        {/* Events Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-800">DLP Event Log</h2>
            <span className="text-xs text-gray-400">{events.length} total records</span>
          </div>

          {loading && (
            <div className="p-12 text-center text-gray-400 text-sm">Loading events…</div>
          )}

          {error && (
            <div className="p-8 text-center">
              <p className="text-red-600 text-sm font-medium">{error}</p>
              <p className="text-gray-400 text-xs mt-1">
                Run:{" "}
                <code className="bg-gray-100 px-1 rounded">cd backend && ./swif-backend</code>
              </p>
            </div>
          )}

          {!loading && !error && events.length === 0 && (
            <div className="p-12 text-center text-gray-400 text-sm">
              No violations recorded yet. Try pasting a fake API key into ChatGPT.
            </div>
          )}

          {!loading && !error && events.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">ID</th>
                    <th className="px-4 py-3 text-left font-semibold">Timestamp</th>
                    <th className="px-4 py-3 text-left font-semibold">User</th>
                    <th className="px-4 py-3 text-left font-semibold">Domain</th>
                    <th className="px-4 py-3 text-left font-semibold">Violation</th>
                    <th className="px-4 py-3 text-left font-semibold">Blocked Snippet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {events.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 font-mono text-xs">#{e.id}</td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{formatTime(e.timestamp)}</td>
                      <td className="px-4 py-3 text-gray-800 font-medium">{e.user_email}</td>
                      <td className="px-4 py-3 text-gray-600">{e.domain}</td>
                      <td className="px-4 py-3"><ViolationBadge type={e.violation_type} /></td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs max-w-xs truncate" title={e.blocked_content_snippet}>
                        {e.blocked_content_snippet}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
