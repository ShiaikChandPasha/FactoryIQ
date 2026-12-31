import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FolderKanban,
  Factory,
  ShieldCheck,
  Boxes,
  Wrench,
  FileText,
  Search,
  Bell,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Download,
  X,
  Check,
  Activity,
  CircleHelp,
  PanelLeftClose,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Building2,
} from "lucide-react";
import "./styles.css";

const navigation = [
  ["overview", "Overview", LayoutDashboard],
  ["projects", "Programs & projects", FolderKanban],
  ["production", "Production", Factory],
  ["quality", "Quality & compliance", ShieldCheck],
  ["inventory", "Supply chain", Boxes],
  ["service", "After-sales service", Wrench],
  ["documents", "Documents", FileText],
];
const configs = {
  projects: {
    title: "Programs & projects",
    subtitle:
      "From first concept to the factory floor. Every program, in view.",
    singular: "project",
    fields: ["stage", "progress"],
  },
  production: {
    title: "Production",
    subtitle: "Keep work orders moving across your manufacturing sites.",
    singular: "work order",
    fields: ["quantity", "progress"],
  },
  quality: {
    title: "Quality & compliance",
    subtitle:
      "Track findings, resolve issues, and maintain your quality standards.",
    singular: "quality issue",
    fields: ["severity"],
  },
  inventory: {
    title: "Supply chain",
    subtitle: "Visibility into the materials that keep production moving.",
    singular: "material",
    fields: ["quantity", "minimum"],
  },
  service: {
    title: "After-sales service",
    subtitle: "Bring every service request from intake to resolution.",
    singular: "service request",
    fields: ["severity"],
  },
  documents: {
    title: "Documents",
    subtitle:
      "A central register for specifications, revisions, and approvals.",
    singular: "document record",
    fields: ["revision"],
  },
};
const moduleStatuses = {
  projects: ["On track", "At risk", "Delayed", "Completed"],
  production: ["Open", "In progress", "At risk", "Delayed", "Completed"],
  quality: ["Open", "In progress", "Resolved"],
  inventory: ["Available", "Low stock"],
  service: ["Open", "In progress", "Resolved"],
  documents: ["In review", "Approved"],
};
const fields = {
  name: "Name / description",
  customer: "Customer",
  site: "Manufacturing site",
  owner: "Owner",
  stage: "Lifecycle stage",
  status: "Status",
  progress: "Progress (%)",
  quantity: "Quantity",
  minimum: "Minimum stock",
  severity: "Severity",
  revision: "Revision",
  due: "Target date",
};
function Icon({ name: Name, ...props }) {
  return <Name size={18} strokeWidth={1.7} {...props} />;
}
function Badge({ value }) {
  const tone = [
    "On track",
    "Completed",
    "Resolved",
    "Available",
    "Approved",
  ].includes(value)
    ? "green"
    : ["Delayed", "High"].includes(value)
      ? "red"
      : ["At risk", "Low stock", "Open", "Medium", "In review"].includes(value)
        ? "amber"
        : "blue";
  return (
    <span className={`badge ${tone}`}>
      <i />
      {value}
    </span>
  );
}
function Progress({ value }) {
  return (
    <div className="progress-wrap">
      <div className="progress">
        <i style={{ width: `${value}%` }} />
      </div>
      <span>{value}%</span>
    </div>
  );
}
function App() {
  const [locked, setLocked] = useState(false);
  const [accessInput, setAccessInput] = useState("");
  function apiFetch(url, options = {}) {
    const token = sessionStorage.getItem("factoryiq-access");
    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  }
  const [sort, setSort] = useState("default"),
    [globalSearch, setGlobalSearch] = useState(false),
    [globalQuery, setGlobalQuery] = useState("");
  const [page, setPage] = useState("overview"),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [site, setSite] = useState("All sites"),
    [filter, setFilter] = useState("All statuses"),
    [modal, setModal] = useState(null),
    [saving, setSaving] = useState(false),
    [toast, setToast] = useState(""),
    [panel, setPanel] = useState(null),
    [compact, setCompact] = useState(false);
  async function load() {
    try {
      const response = await apiFetch("/api/workspace");
      if (response.status === 401) {
        setLocked(true);
        setError(
          sessionStorage.getItem("factoryiq-access")
            ? "Access token was not accepted."
            : "",
        );
        return;
      }
      setLocked(false);
      if (!response.ok)
        throw new Error(
          ["localhost", "127.0.0.1"].includes(window.location.hostname)
            ? "Unable to reach the local API. Start it with python server.py."
            : "The workspace service is temporarily unavailable. Please retry.",
        );
      setData(await response.json());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(""), 4000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  useEffect(() => {
    function keyboard(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setGlobalSearch((v) => !v);
      }
      if (e.key === "Escape" && !saving) {
        setModal(null);
        setPanel(null);
        setGlobalSearch(false);
      }
      if (e.key === "Tab" && (modal || panel || globalSearch)) {
        const dialog = document.querySelector('[role="dialog"]');
        const nodes = dialog?.querySelectorAll(
          'button:not([disabled]),input,select,[tabindex="0"]',
        );
        if (nodes?.length) {
          const first = nodes[0],
            last = nodes[nodes.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, [saving, modal, panel, globalSearch]);
  function navigate(next) {
    setPage(next);
    setFilter("All statuses");
    setQuery("");
    setSort("default");
  }
  const filtered = useMemo(() => {
    if (!data) return {};
    return Object.fromEntries(
      Object.keys(configs).map((kind) => [
        kind,
        data[kind]
          .filter(
            (row) =>
              (site === "All sites" || row.site === site) &&
              (filter === "All statuses" || row.status === filter) &&
              Object.values(row)
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()),
          )
          .sort((a, b) =>
            sort === "name"
              ? a.name.localeCompare(b.name)
              : sort === "due"
                ? (a.due || "9999").localeCompare(b.due || "9999")
                : sort === "recent"
                  ? b.id - a.id
                  : a.id - b.id,
          ),
      ]),
    );
  }, [data, site, query, filter, sort]);
  const globalResults = data
    ? Object.keys(configs)
        .flatMap((kind) => data[kind].map((record) => ({ kind, record })))
        .filter(({ record }) =>
          Object.values(record)
            .join(" ")
            .toLowerCase()
            .includes(globalQuery.toLowerCase()),
        )
        .slice(0, 15)
    : [];
  function openNew(kind = page) {
    setModal({
      kind,
      record: {
        name: "",
        customer: "",
        site: site === "All sites" ? "Bengaluru" : site,
        owner: "",
        status:
          kind === "inventory"
            ? "Available"
            : kind === "documents"
              ? "In review"
              : kind === "projects"
                ? "On track"
                : "Open",
        stage: "R&D",
        progress: 0,
        quantity: 0,
        minimum: 0,
        severity: "Medium",
        revision: "Rev 1.0",
        due: "",
      },
    });
  }
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { kind, record } = modal;
      const res = await apiFetch(
        `/api/${kind}${record.id ? "/" + record.id : ""}`,
        {
          method: record.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
        },
      );
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      await load();
      setModal(null);
      setToast(
        record.id
          ? "Changes saved to your local database"
          : "Record created successfully",
      );
    } catch (e) {
      setToast(e.message);
    } finally {
      setSaving(false);
    }
  }
  function exportCsv(kind = page) {
    const rows = filtered[kind];
    if (!rows.length) {
      setToast("No records to export");
      return;
    }
    const keys = Object.keys(rows[0]);
    const escape = (v) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+@-]/, "'")
        .replaceAll('"', '""') +
      '"';
    const csv = [keys, ...rows.map((r) => keys.map((k) => r[k]))]
      .map((r) => r.map(escape).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `factoryiq-${kind}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("CSV export downloaded");
  }
  const projects = filtered.projects || [],
    production = filtered.production || [];
  const active = projects.filter((r) => r.status !== "Completed").length;
  const healthy = projects.length
    ? Math.round(
        (projects.filter((r) => ["On track", "Completed"].includes(r.status))
          .length /
          projects.length) *
          100,
      )
    : 0;
  const units = production.reduce((a, r) => a + r.quantity, 0);
  const issues = data
    ? data.quality.filter(
        (r) =>
          r.status !== "Resolved" && (site === "All sites" || r.site === site),
      ).length
    : 0;
  const alerts = data
    ? [
        ...data.projects
          .filter((r) => ["At risk", "Delayed"].includes(r.status))
          .map((r) => ({ ...r, kind: "projects" })),
        ...data.inventory
          .filter((r) => r.quantity < r.minimum)
          .map((r) => ({ ...r, kind: "inventory" })),
      ].filter((r) => site === "All sites" || r.site === site)
    : [];
  if (locked)
    return (
      <div className="access-screen">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sessionStorage.setItem("factoryiq-access", accessInput.trim());
            load();
          }}
        >
          <div className="brand-icon">
            <Factory size={25} />
          </div>
          <h1>FactoryIQ workspace</h1>
          <p>Enter your workspace access token to continue.</p>
          <input
            type="password"
            required
            autoFocus
            aria-label="Workspace access token"
            value={accessInput}
            onChange={(e) => setAccessInput(e.target.value)}
          />
          {error && <p>{error}</p>}
          <button className="primary">Open workspace</button>
        </form>
      </div>
    );
  return (
    <div className={`app ${compact ? "compact" : ""}`}>
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
          }}
        >
          <div className="brand-icon">
            <Factory size={25} />
          </div>
          <span>
            factory<span className="brand-iq">IQ</span>
            <small>BY NEXGILE</small>
          </span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {navigation.map(([id, label, I]) => (
            <button
              key={id}
              className={page === id ? "nav-item active" : "nav-item"}
              onClick={() => navigate(id)}
            >
              <Icon name={I} />
              <span>{label}</span>
              {id === "quality" && issues > 0 && <em>{issues}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-card">
            <span className="live-dot" />
            Local demo workspace
            <p>
              Your manufacturing world,
              <br />
              connected in one place.
            </p>
            <button onClick={() => setPanel("about")}>
              About this workspace <ArrowUpRight size={15} />
            </button>
          </div>
          <button className="nav-item" onClick={() => setPanel("help")}>
            <CircleHelp size={18} />
            <span>Help & getting started</span>
          </button>
          <div className="profile">
            <div className="avatar">CP</div>
            <div>
              <strong>Chand Pasha</strong>
              <small>Demo administrator</small>
            </div>
            <button
              aria-label="Workspace information"
              onClick={() => setPanel("about")}
            >
              <Settings2 size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              aria-label="Toggle navigation"
              onClick={() => setCompact(!compact)}
            >
              <PanelLeftClose size={19} />
            </button>
            <span className="separator" />
            Workspace <span>/</span>
            <strong>
              {page === "overview" ? "Overview" : configs[page].title}
            </strong>
          </div>
          <div className="top-actions">
            <button
              className="global-search-button"
              onClick={() => setGlobalSearch(true)}
              aria-label="Search workspace"
            >
              <Search size={16} />
              <span>Search workspace</span>
              <kbd>Ctrl K</kbd>
            </button>
            <span className="demo-tag">
              <span className="live-dot" /> LOCAL DEMO
            </span>
            <button
              className="bell"
              aria-label="Open notifications"
              onClick={() => setPanel("notifications")}
            >
              <Bell size={19} />
              {alerts.length > 0 && <i />}
            </button>
            <div className="avatar small">CP</div>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">MANUFACTURING EXCELLENCE PORTAL</div>
              <h1>
                {page === "overview"
                  ? "A clearer view. Better decisions."
                  : configs[page].title}
              </h1>
              <p>
                {page === "overview"
                  ? "Your operations, quality, and delivery — all in one place."
                  : configs[page].subtitle}
              </p>
            </div>
            <div className="heading-actions">
              <label className="site-select">
                <Building2 size={16} />
                <select
                  aria-label="Filter by site"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                >
                  {["All sites", "Bengaluru", "Pune", "Chennai"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button
                className="primary"
                onClick={() => openNew(page === "overview" ? "projects" : page)}
              >
                <Plus size={17} />
                {page === "overview"
                  ? "New project"
                  : `New ${configs[page].singular}`}
              </button>
            </div>
          </div>
          {error && (
            <div className="error-banner">
              {error}
              <button onClick={load}>Retry</button>
            </div>
          )}
          {!data && !error ? (
            <div className="loading">Loading your manufacturing workspace…</div>
          ) : (
            data && (
              <>
                {page === "overview" ? (
                  <>
                    <div className="overview-tabs">
                      <button className="selected">Operations overview</button>
                      <button onClick={() => navigate("projects")}>
                        Program portfolio <ArrowUpRight size={13} />
                      </button>
                      <span>
                        <span className="live-dot" /> Data from your local
                        workspace
                      </span>
                    </div>
                    <div className="metric-grid">
                      <Metric
                        label="Active programs"
                        value={active.toString().padStart(2, "0")}
                        detail={`${projects.length} programs in portfolio`}
                        icon={FolderKanban}
                        foot="Across R&D, NPI & production"
                      />
                      <Metric
                        label="Healthy programs"
                        value={`${healthy}%`}
                        detail="On track or completed"
                        icon={CheckCircle2}
                        foot="Calculated from program status"
                      />
                      <Metric
                        label="Planned production"
                        value={units.toLocaleString()}
                        detail={`${production.length} work orders`}
                        icon={Factory}
                        foot="Total units in current work orders"
                      />
                      <Metric
                        label="Open quality issues"
                        value={issues.toString().padStart(2, "0")}
                        detail="Needs your attention"
                        icon={ShieldCheck}
                        foot="Unresolved findings & actions"
                        amber
                      />
                    </div>
                    <div className="dashboard-grid">
                      <section className="card portfolio">
                        <CardHead
                          title="Program portfolio"
                          description="A pulse on your ongoing programs"
                          action="View all programs"
                          onClick={() => navigate("projects")}
                        />
                        <div className="portfolio-summary">
                          <span>
                            <i className="dot green-dot" />
                            {
                              projects.filter((r) => r.status === "On track")
                                .length
                            }{" "}
                            on track
                          </span>
                          <span>
                            <i className="dot amber-dot" />
                            {
                              projects.filter((r) => r.status === "At risk")
                                .length
                            }{" "}
                            at risk
                          </span>
                          <span>
                            <i className="dot red-dot" />
                            {
                              projects.filter((r) => r.status === "Delayed")
                                .length
                            }{" "}
                            delayed
                          </span>
                          <span className="muted">
                            {projects.length} total programs
                          </span>
                        </div>
                        <ProjectTable
                          rows={projects.slice(0, 5)}
                          onEdit={(r) =>
                            setModal({ kind: "projects", record: { ...r } })
                          }
                        />
                      </section>
                      <section className="card attention">
                        <CardHead
                          title="Needs attention"
                          description="Small signals. Important decisions."
                        />
                        <div className="attention-list">
                          {alerts.slice(0, 4).map((r, i) => (
                            <button
                              key={r.id}
                              onClick={() =>
                                setModal({ kind: r.kind, record: { ...r } })
                              }
                            >
                              <div
                                className={`alert-icon ${r.status === "Delayed" ? "danger" : ""}`}
                              >
                                <AlertTriangle size={17} />
                              </div>
                              <div>
                                <span className="alert-category">
                                  {r.kind === "inventory"
                                    ? "MATERIAL SHORTAGE"
                                    : r.status === "Delayed"
                                      ? "DELIVERY DELAY"
                                      : "PROGRAM RISK"}
                                </span>
                                <strong>{r.name}</strong>
                                <p>
                                  {r.kind === "inventory"
                                    ? `${r.quantity} available · minimum ${r.minimum}`
                                    : `${r.customer} · ${r.progress}% complete`}
                                </p>
                              </div>
                              <ArrowUpRight size={15} />
                            </button>
                          ))}
                          {!alerts.length && (
                            <Empty text="All clear. No flagged programs or stock shortages." />
                          )}
                        </div>
                        <button
                          className="card-footer-button"
                          onClick={() => setPanel("notifications")}
                        >
                          View all {alerts.length} alerts{" "}
                          <ArrowRight size={15} />
                        </button>
                      </section>
                      <section className="card production-card">
                        <CardHead
                          title="Production by site"
                          description="Work order completion across facilities"
                          action="Open production"
                          onClick={() => navigate("production")}
                        />
                        <div className="site-chart">
                          {["Bengaluru", "Pune", "Chennai"]
                            .filter((s) => site === "All sites" || s === site)
                            .map((s, i) => {
                              const rows = production.filter(
                                (r) => r.site === s,
                              );
                              const progress = rows.length
                                ? Math.round(
                                    rows.reduce((a, r) => a + r.progress, 0) /
                                      rows.length,
                                  )
                                : 0;
                              return (
                                <div className="site-chart-row" key={s}>
                                  <div className="site-chart-label">
                                    <span>{s}</span>
                                    <small>{rows.length} work orders</small>
                                  </div>
                                  <div className="chart-bar">
                                    <div
                                      style={{
                                        width: `${progress}%`,
                                        background: [
                                          "#287e69",
                                          "#68a392",
                                          "#a2c6b8",
                                        ][i],
                                      }}
                                    />
                                  </div>
                                  <strong>{progress}%</strong>
                                </div>
                              );
                            })}
                          <div className="chart-axis">
                            <span>0%</span>
                            <span>25%</span>
                            <span>50%</span>
                            <span>75%</span>
                            <span>100%</span>
                          </div>
                        </div>
                        <div className="chart-note">
                          <span className="dot green-dot" /> Average completion
                          of recorded work orders
                        </div>
                      </section>
                      <section className="card activity-card">
                        <CardHead
                          title="Workspace activity"
                          description="The latest changes, in one place"
                        />
                        <div className="activity-list">
                          {data.activity.slice(0, 4).map((a) => (
                            <div key={a.id}>
                              <div className="activity-symbol">
                                <Activity size={16} />
                              </div>
                              <div>
                                <p>{a.message}</p>
                                <small>
                                  {new Date(a.created).toLocaleString(
                                    undefined,
                                    {
                                      month: "short",
                                      day: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    },
                                  )}
                                </small>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="module-stats">
                      <span>
                        <strong>{filtered[page].length}</strong> records in view
                      </span>
                      <span>
                        <span className="live-dot" /> Saved locally with SQLite
                      </span>
                      {page === "documents" && (
                        <span>
                          Metadata register · file storage not enabled
                        </span>
                      )}
                    </div>
                    <section className="card records-card">
                      <div className="table-toolbar">
                        <label className="search">
                          <Search size={17} />
                          <input
                            aria-label="Search records"
                            placeholder={`Search ${configs[page].title.toLowerCase()}…`}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                          />
                          {query && (
                            <button
                              aria-label="Clear search"
                              onClick={() => setQuery("")}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </label>
                        <div>
                          <select
                            className="status-filter sort-select"
                            aria-label="Sort records"
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                          >
                            <option value="default">Default order</option>
                            <option value="name">Name A–Z</option>
                            <option value="due">Target date</option>
                            <option value="recent">Newest first</option>
                          </select>
                          <select
                            className="status-filter"
                            aria-label="Filter by status"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                          >
                            <option>All statuses</option>
                            {moduleStatuses[page].map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                          <button
                            className="secondary"
                            onClick={() => exportCsv()}
                          >
                            <Download size={16} />
                            Export CSV
                          </button>
                        </div>
                      </div>
                      {page === "projects" ? (
                        <ProjectTable
                          rows={filtered.projects}
                          onEdit={(r) =>
                            setModal({ kind: "projects", record: { ...r } })
                          }
                        />
                      ) : (
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>
                                  {page === "inventory"
                                    ? "Material"
                                    : page === "production"
                                      ? "Work order"
                                      : "Record"}
                                </th>
                                <th>Site</th>
                                <th>Owner</th>
                                <th>Status</th>
                                <th>
                                  {page === "production"
                                    ? "Completion"
                                    : page === "inventory"
                                      ? "Stock / minimum"
                                      : page === "documents"
                                        ? "Revision"
                                        : "Severity"}
                                </th>
                                <th>Target date</th>
                                <th />
                              </tr>
                            </thead>
                            <tbody>
                              {filtered[page].map((r) => (
                                <tr key={r.id}>
                                  <td>
                                    <button
                                      className="record-name"
                                      onClick={() =>
                                        setModal({
                                          kind: page,
                                          record: { ...r },
                                        })
                                      }
                                    >
                                      {r.name}
                                    </button>
                                    <small>{r.customer}</small>
                                  </td>
                                  <td>{r.site}</td>
                                  <td>{r.owner || "Unassigned"}</td>
                                  <td>
                                    <Badge value={r.status} />
                                  </td>
                                  <td>
                                    {page === "production" ? (
                                      <Progress value={r.progress} />
                                    ) : page === "inventory" ? (
                                      `${r.quantity.toLocaleString()} / ${r.minimum}`
                                    ) : page === "documents" ? (
                                      r.revision
                                    ) : (
                                      <Badge value={r.severity} />
                                    )}
                                  </td>
                                  <td className="nowrap">
                                    {formatDate(r.due)}
                                  </td>
                                  <td>
                                    <button
                                      aria-label={`Edit ${r.name}`}
                                      onClick={() =>
                                        setModal({
                                          kind: page,
                                          record: { ...r },
                                        })
                                      }
                                    >
                                      <ArrowUpRight size={16} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {!filtered[page].length && (
                            <Empty text="No records match your filters. Try another search or create a record." />
                          )}
                        </div>
                      )}
                      <div className="table-bottom">
                        Showing {filtered[page].length} records{" "}
                        <span>Click a record to view and edit its details</span>
                      </div>
                    </section>
                  </>
                )}
                <footer className="footer">
                  <span>
                    factoryIQ <i /> Manufacturing, connected.
                  </span>
                  <span>
                    <span className="live-dot" /> Local workspace · Sample data
                  </span>
                </footer>
              </>
            )
          )}
        </main>
      </div>
      {globalSearch && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGlobalSearch(false);
          }}
        >
          <section
            className="modal command-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Search workspace"
          >
            <div className="command-input">
              <Search size={20} />
              <input
                autoFocus
                aria-label="Search all modules"
                placeholder="Search programs, materials, documents…"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
              />
              <button
                onClick={() => setGlobalSearch(false)}
                aria-label="Close search"
              >
                <kbd>Esc</kbd>
              </button>
            </div>
            <div className="search-caption">
              {globalQuery ? "MATCHING RECORDS" : "EXPLORE YOUR WORKSPACE"}{" "}
              <span>All modules · All sites</span>
            </div>
            <div className="command-results">
              {globalResults.map(({ kind, record }) => (
                <button
                  key={record.id}
                  onClick={() => {
                    setGlobalSearch(false);
                    setModal({ kind, record: { ...record } });
                  }}
                >
                  <span className="command-result-icon">
                    <Icon name={navigation.find((n) => n[0] === kind)[2]} />
                  </span>
                  <span>
                    <strong>{record.name}</strong>
                    <small>
                      {configs[kind].title} · {record.customer} · {record.site}
                    </small>
                  </span>
                  <ArrowUpRight size={16} />
                </button>
              ))}
              {!globalResults.length && (
                <Empty text="No matching records. Try a customer, program, or material name." />
              )}
            </div>
            <div className="command-footer">
              Search across your entire local workspace <kbd>Ctrl K</kbd>
            </div>
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setModal(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            className="modal"
          >
            <div className="modal-header">
              <div className="eyebrow">{configs[modal.kind].title}</div>
              <button
                aria-label="Close editor"
                onClick={() => setModal(null)}
                disabled={saving}
              >
                <X size={21} />
              </button>
              <h2 id="dialog-title">
                {modal.record.id
                  ? "Record details"
                  : `New ${configs[modal.kind].singular}`}
              </h2>
              <p>Changes are saved to this computer’s local database.</p>
            </div>
            <form onSubmit={save}>
              <div className="form-grid">
                {[
                  "name",
                  "customer",
                  "site",
                  "owner",
                  "status",
                  ...configs[modal.kind].fields,
                  "due",
                ].map((key) => (
                  <label key={key} className={key === "name" ? "full" : ""}>
                    {fields[key]}
                    {["name", "customer"].includes(key) && <span> *</span>}
                    {["site", "status", "stage", "severity"].includes(key) ? (
                      <select
                        disabled={
                          modal.kind === "inventory" && key === "status"
                        }
                        title={
                          modal.kind === "inventory" && key === "status"
                            ? "Calculated from quantity and minimum stock"
                            : undefined
                        }
                        value={modal.record[key]}
                        onChange={(e) =>
                          setModal({
                            ...modal,
                            record: { ...modal.record, [key]: e.target.value },
                          })
                        }
                      >
                        {(key === "site"
                          ? ["Bengaluru", "Pune", "Chennai"]
                          : key === "status"
                            ? moduleStatuses[modal.kind]
                            : key === "stage"
                              ? ["R&D", "NPI", "Production"]
                              : ["Low", "Medium", "High"]
                        ).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        autoFocus={key === "name"}
                        required={["name", "customer"].includes(key)}
                        maxLength={200}
                        type={
                          key === "due"
                            ? "date"
                            : ["progress", "quantity", "minimum"].includes(key)
                              ? "number"
                              : "text"
                        }
                        min={0}
                        max={key === "progress" ? 100 : undefined}
                        value={modal.record[key] ?? ""}
                        onChange={(e) =>
                          setModal({
                            ...modal,
                            record: { ...modal.record, [key]: e.target.value },
                          })
                        }
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="modal-footer">
                {modal.kind === "inventory" && (
                  <small className="inventory-note">
                    Stock status is calculated from quantity and minimum.
                  </small>
                )}
                <button
                  type="button"
                  className="secondary"
                  disabled={saving}
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button className="primary" disabled={saving}>
                  <Check size={16} />
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPanel(null);
          }}
        >
          <section
            className="modal info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="panel-title"
          >
            <div className="modal-header">
              <button aria-label="Close panel" onClick={() => setPanel(null)}>
                <X size={21} />
              </button>
              <div className="eyebrow">FACTORYIQ WORKSPACE</div>
              <h2 id="panel-title">
                {panel === "notifications"
                  ? "Notifications"
                  : panel === "help"
                    ? "Make yourself at home"
                    : "Your local workspace"}
              </h2>
            </div>
            <div className="info-content">
              {panel === "notifications" ? (
                alerts.length ? (
                  alerts.map((r) => (
                    <button
                      className="notification-row"
                      key={r.id}
                      onClick={() => {
                        setPanel(null);
                        setModal({ kind: r.kind, record: { ...r } });
                      }}
                    >
                      <AlertTriangle size={18} />
                      <span>
                        <strong>{r.name}</strong>
                        <small>
                          {r.site} · {r.status}
                        </small>
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ))
                ) : (
                  <Empty text="You’re all caught up." />
                )
              ) : panel === "help" ? (
                <>
                  <p>
                    Start with the overview to see program health, work orders,
                    and issues that need attention.
                  </p>
                  <ol>
                    <li>Choose a module from the navigation.</li>
                    <li>
                      Use <strong>New</strong> to add a record, or click an
                      existing name to edit.
                    </li>
                    <li>Filter by site, status, or search text.</li>
                    <li>Export the records in view to CSV.</li>
                  </ol>
                  <p>
                    All changes persist in SQLite and appear in workspace
                    activity.
                  </p>
                </>
              ) : (
                <>
                  <div className="about-icon">
                    <Factory size={32} />
                  </div>
                  <h3>
                    Manufacturing intelligence,
                    <br />
                    closer to your operations.
                  </h3>
                  <p>
                    A working local prototype of Nexgile’s FactoryIQ portal,
                    powered by React, Python, and SQLite.
                  </p>
                  <p>
                    This workspace uses sample data. The administrator profile
                    is illustrative. Authentication, customer access controls,
                    file uploads, and external integrations are not enabled.
                  </p>
                  <div className="local-status">
                    <span className="live-dot" /> Running on your computer
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
function Metric({ label, value, detail, icon, foot, amber }) {
  return (
    <section className="metric card">
      <div className="metric-top">
        <span>{label}</span>
        <div className={`metric-icon ${amber ? "amber-icon" : ""}`}>
          <Icon name={icon} />
        </div>
      </div>
      <div className="metric-number">{value}</div>
      <div className={`metric-detail ${amber ? "amber-text" : ""}`}>
        <span className="dot" />
        {detail}
      </div>
      <div className="metric-foot">{foot}</div>
    </section>
  );
}
function CardHead({ title, description, action, onClick }) {
  return (
    <div className="card-head">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {action && (
        <button onClick={onClick}>
          {action}
          <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}
function formatDate(value) {
  return value
    ? new Date(value + "T12:00:00").toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
    : "Not set";
}
function Empty({ text }) {
  return (
    <div className="empty">
      <Boxes size={26} />
      <p>{text}</p>
    </div>
  );
}
function ProjectTable({ rows, onEdit }) {
  return (
    <div className="table-scroll">
      <table className="project-table">
        <thead>
          <tr>
            <th>Program / customer</th>
            <th>Stage</th>
            <th>Status</th>
            <th>Progress</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>
                <div className="project-cell">
                  <span className={`project-avatar color-${i % 4}`}>
                    {r.name
                      .split(" ")
                      .slice(0, 2)
                      .map((s) => s[0])
                      .join("")}
                  </span>
                  <div>
                    <button className="record-name" onClick={() => onEdit(r)}>
                      {r.name}
                    </button>
                    <small>{r.customer}</small>
                  </div>
                </div>
              </td>
              <td>
                <span className="stage">{r.stage}</span>
              </td>
              <td>
                <Badge value={r.status} />
              </td>
              <td>
                <Progress value={r.progress} />
              </td>
              <td>
                <button aria-label={`Edit ${r.name}`} onClick={() => onEdit(r)}>
                  <ArrowUpRight size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty text="No programs match this view." />}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
