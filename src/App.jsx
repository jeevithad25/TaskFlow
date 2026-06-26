import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabaseClient";

// ─── CONSTANTS ───────────────────────────────────────────────────────────────
const PRIORITIES = { HIGH: "HIGH", MEDIUM: "MEDIUM", LOW: "LOW" };
const STATUS = { TODO: "TODO", IN_PROGRESS: "IN_PROGRESS", DONE: "DONE" };
const PRIORITY_META = {
  HIGH:   { label: "High",   color: "#EF4444", bg: "#FEF2F2" },
  MEDIUM: { label: "Medium", color: "#F59E0B", bg: "#FFFBEB" },
  LOW:    { label: "Low",    color: "#10B981", bg: "#F0FDF4" },
};
const STATUS_META = {
  TODO:        { label: "To Do",       color: "#6366F1", bg: "#EEF2FF" },
  IN_PROGRESS: { label: "In Progress", color: "#F59E0B", bg: "#FFFBEB" },
  DONE:        { label: "Done",        color: "#10B981", bg: "#F0FDF4" },
};

// ─── UTILS ───────────────────────────────────────────────────────────────────
const fmt = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const isOverdue = (dueDate) => dueDate && new Date(dueDate) < new Date() && new Date(dueDate).toDateString() !== new Date().toDateString();
const daysLeft = (dueDate) => {
  if (!dueDate) return null;
  return Math.ceil((new Date(dueDate) - new Date()) / 86400000);
};
const initials = (email) => (email || "U").slice(0, 2).toUpperCase();

// ─── STYLES ──────────────────────────────────────────────────────────────────
const S = {
  app: { fontFamily: "'Inter', system-ui, sans-serif", background: "#F1F5F9", minHeight: "100vh", color: "#0F172A" },
  sidebar: (open) => ({
    position: "fixed", top: 0, left: 0, bottom: 0, width: 240,
    background: "#0F1729", color: "#CBD5E1", display: "flex", flexDirection: "column",
    transition: "transform 0.25s ease", zIndex: 100,
    transform: open ? "translateX(0)" : "translateX(-100%)",
  }),
  sidebarDesktop: { position: "fixed", top: 0, left: 0, bottom: 0, width: 240, background: "#0F1729", color: "#CBD5E1", display: "flex", flexDirection: "column", zIndex: 100 },
  main: (mobile) => ({ marginLeft: mobile ? 0 : 240, minHeight: "100vh", display: "flex", flexDirection: "column" }),
  topbar: { background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "0 24px", height: 60, display: "flex", alignItems: "center", gap: 12, position: "sticky", top: 0, zIndex: 50 },
  content: { padding: "24px", flex: 1 },
  logo: { padding: "20px 20px 16px", borderBottom: "1px solid #1E293B", marginBottom: 8 },
  navItem: (active) => ({
    display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", margin: "2px 8px",
    borderRadius: 8, cursor: "pointer", fontSize: 14, fontWeight: active ? 600 : 400,
    color: active ? "#fff" : "#94A3B8", background: active ? "#1E3A5F" : "transparent",
    border: "none", width: "calc(100% - 16px)", textAlign: "left", transition: "all 0.15s",
  }),
  card: { background: "#fff", borderRadius: 12, boxShadow: "0 1px 3px rgba(0,0,0,0.08)", padding: 20 },
  taskCard: (priority) => ({
    background: "#fff", borderRadius: 10, boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
    padding: "14px 16px", cursor: "pointer", transition: "box-shadow 0.15s",
    borderLeft: `3px solid ${PRIORITY_META[priority]?.color || "#94A3B8"}`,
    marginBottom: 10,
  }),
  btn: (variant = "primary", size = "md") => ({
    display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", border: "none",
    borderRadius: 8, fontWeight: 600, fontFamily: "inherit", transition: "all 0.15s",
    fontSize: size === "sm" ? 12 : 14,
    padding: size === "sm" ? "5px 10px" : "9px 16px",
    ...(variant === "primary" && { background: "#2563EB", color: "#fff" }),
    ...(variant === "danger" && { background: "#EF4444", color: "#fff" }),
    ...(variant === "ghost" && { background: "transparent", color: "#64748B", padding: size === "sm" ? "5px 8px" : "9px 12px" }),
    ...(variant === "outline" && { background: "#fff", color: "#374151", border: "1px solid #D1D5DB" }),
    ...(variant === "success" && { background: "#10B981", color: "#fff" }),
  }),
  input: { width: "100%", padding: "9px 12px", border: "1px solid #D1D5DB", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", color: "#0F172A", background: "#fff", boxSizing: "border-box" },
  label: { fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 4, display: "block" },
  select: { width: "100%", padding: "9px 12px", border: "1px solid #D1D5DB", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", color: "#0F172A", background: "#fff", cursor: "pointer" },
  badge: (color, bg) => ({ display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 20, fontSize: 11, fontWeight: 600, color, background: bg }),
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 },
  modal: { background: "#fff", borderRadius: 16, padding: 28, width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" },
  statCard: (accent) => ({ background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.08)", borderTop: `3px solid ${accent}` }),
  tag: { display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 500, background: "#EEF2FF", color: "#4338CA", marginRight: 4 },
};

// ─── ICONS ───────────────────────────────────────────────────────────────────
const Icon = ({ name, size = 16 }) => {
  const icons = {
    dashboard: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
    tasks: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
    kanban: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="5" height="18"/><rect x="10" y="3" width="5" height="12"/><rect x="17" y="3" width="5" height="8"/></svg>,
    plus: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14"/></svg>,
    edit: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
    trash: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>,
    search: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>,
    menu: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>,
    close: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>,
    calendar: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>,
    check: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>,
    logout: <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  };
  return icons[name] || null;
};

// ─── AUTH SCREEN ─────────────────────────────────────────────────────────────
function AuthScreen() {
  const [mode, setMode] = useState("login"); // login | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      else setInfo("Account created! Check your email to confirm, then log in.");
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0F1729", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', system-ui, sans-serif", padding: 16 }}>
      <div style={{ background: "#fff", borderRadius: 16, padding: 36, width: "100%", maxWidth: 400, boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
          <div style={{ width: 36, height: 36, background: "linear-gradient(135deg, #2563EB, #7C3AED)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="tasks" size={18} />
          </div>
          <div style={{ fontWeight: 800, fontSize: 20 }}>TaskFlow</div>
        </div>

        <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700 }}>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <p style={{ margin: "0 0 24px", color: "#64748B", fontSize: 14 }}>{mode === "login" ? "Log in to access your tasks" : "Start organizing your work"}</p>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={S.label}>Email</label>
            <input style={S.input} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div>
            <label style={S.label}>Password</label>
            <input style={S.input} type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
          </div>

          {error && <div style={{ background: "#FEF2F2", color: "#EF4444", padding: "10px 12px", borderRadius: 8, fontSize: 13 }}>{error}</div>}
          {info && <div style={{ background: "#F0FDF4", color: "#10B981", padding: "10px 12px", borderRadius: 8, fontSize: 13 }}>{info}</div>}

          <button type="submit" style={{ ...S.btn("primary"), justifyContent: "center", padding: "11px", marginTop: 6 }} disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Log In" : "Sign Up"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 20, fontSize: 13, color: "#64748B" }}>
          {mode === "login" ? "Don't have an account? " : "Already have an account? "}
          <span style={{ color: "#2563EB", fontWeight: 600, cursor: "pointer" }} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setInfo(""); }}>
            {mode === "login" ? "Sign up" : "Log in"}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── TASK FORM MODAL ─────────────────────────────────────────────────────────
function TaskModal({ task, onSave, onClose }) {
  const isEdit = !!task?.id;
  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    status: task?.status || STATUS.TODO,
    priority: task?.priority || PRIORITIES.MEDIUM,
    due_date: task?.due_date || "",
    tags: task?.tags?.join(", ") || "",
  });
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSave = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    const tags = form.tags.split(",").map((t) => t.trim()).filter(Boolean);
    await onSave({ ...task, ...form, tags, title: form.title.trim(), due_date: form.due_date || null });
    setSaving(false);
    onClose();
  };

  return (
    <div style={S.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={S.modal}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{isEdit ? "Edit Task" : "New Task"}</h2>
          <button style={S.btn("ghost", "sm")} onClick={onClose}><Icon name="close" /></button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={S.label}>Title *</label>
            <input style={S.input} value={form.title} onChange={set("title")} placeholder="What needs to be done?" autoFocus />
          </div>
          <div>
            <label style={S.label}>Description</label>
            <textarea style={{ ...S.input, minHeight: 80, resize: "vertical" }} value={form.description} onChange={set("description")} placeholder="Add details..." />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={S.label}>Status</label>
              <select style={S.select} value={form.status} onChange={set("status")}>
                {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>Priority</label>
              <select style={S.select} value={form.priority} onChange={set("priority")}>
                {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label style={S.label}>Due Date</label>
            <input type="date" style={S.input} value={form.due_date} onChange={set("due_date")} />
          </div>
          <div>
            <label style={S.label}>Tags <span style={{ fontWeight: 400, color: "#94A3B8" }}>(comma separated)</span></label>
            <input style={S.input} value={form.tags} onChange={set("tags")} placeholder="e.g. UI, Backend, Testing" />
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 24, justifyContent: "flex-end" }}>
          <button style={S.btn("outline")} onClick={onClose}>Cancel</button>
          <button style={S.btn("primary")} onClick={handleSave} disabled={!form.title.trim() || saving}>
            <Icon name="check" size={14} /> {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Task"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── TASK DETAIL MODAL ───────────────────────────────────────────────────────
function TaskDetailModal({ task, onEdit, onDelete, onStatusChange, onClose }) {
  const pm = PRIORITY_META[task.priority];
  const sm = STATUS_META[task.status];
  const dl = daysLeft(task.due_date);

  return (
    <div style={S.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={S.modal}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span style={S.badge(sm.color, sm.bg)}>{sm.label}</span>
            <span style={S.badge(pm.color, pm.bg)}>{pm.label} Priority</span>
          </div>
          <button style={S.btn("ghost", "sm")} onClick={onClose}><Icon name="close" /></button>
        </div>

        <h2 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{task.title}</h2>
        {task.description && <p style={{ color: "#475569", lineHeight: 1.6, margin: "0 0 20px", fontSize: 14 }}>{task.description}</p>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20 }}>
          <div style={{ padding: "12px", background: "#F8FAFC", borderRadius: 8 }}>
            <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600, marginBottom: 4 }}>DUE DATE</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: isOverdue(task.due_date) ? "#EF4444" : "#0F172A" }}>
              {fmt(task.due_date)}
              {dl !== null && <span style={{ fontSize: 11, marginLeft: 6, color: dl < 0 ? "#EF4444" : dl <= 2 ? "#F59E0B" : "#10B981" }}>
                {dl < 0 ? `${Math.abs(dl)}d overdue` : dl === 0 ? "Today" : `${dl}d left`}
              </span>}
            </div>
          </div>
          <div style={{ padding: "12px", background: "#F8FAFC", borderRadius: 8 }}>
            <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600, marginBottom: 4 }}>CREATED</div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>{fmt(task.created_at)}</div>
          </div>
        </div>

        {task.tags?.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, color: "#94A3B8", fontWeight: 600, marginBottom: 8 }}>TAGS</div>
            <div>{task.tags.map((t) => <span key={t} style={S.tag}>{t}</span>)}</div>
          </div>
        )}

        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, color: "#94A3B8", fontWeight: 600, marginBottom: 8 }}>MOVE TO</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {Object.entries(STATUS_META).filter(([k]) => k !== task.status).map(([k, v]) => (
              <button key={k} style={S.btn("outline", "sm")} onClick={() => { onStatusChange(task.id, k); onClose(); }}>
                → {v.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", borderTop: "1px solid #F1F5F9", paddingTop: 16 }}>
          <button style={S.btn("danger", "sm")} onClick={() => { onDelete(task.id); onClose(); }}>
            <Icon name="trash" size={13} /> Delete
          </button>
          <button style={S.btn("primary", "sm")} onClick={() => { onEdit(task); onClose(); }}>
            <Icon name="edit" size={13} /> Edit
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── TASK CARD ───────────────────────────────────────────────────────────────
function TaskCard({ task, onClick }) {
  const dl = daysLeft(task.due_date);
  const overdue = isOverdue(task.due_date);

  return (
    <div style={S.taskCard(task.priority)} onClick={() => onClick(task)}>
      <div style={{ fontSize: 14, fontWeight: 600, color: "#0F172A", marginBottom: 6, lineHeight: 1.4 }}>{task.title}</div>
      {task.description && (
        <div style={{ fontSize: 12, color: "#64748B", marginBottom: 8, lineHeight: 1.5, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
          {task.description}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <span style={S.badge(PRIORITY_META[task.priority].color, PRIORITY_META[task.priority].bg)}>{PRIORITY_META[task.priority].label}</span>
          {task.tags?.slice(0, 2).map((t) => <span key={t} style={S.tag}>{t}</span>)}
        </div>
        {task.due_date && (
          <span style={{ fontSize: 11, fontWeight: 600, color: overdue ? "#EF4444" : dl <= 2 ? "#F59E0B" : "#64748B", display: "flex", alignItems: "center", gap: 3 }}>
            <Icon name="calendar" size={11} /> {overdue ? `${Math.abs(dl)}d late` : dl === 0 ? "Today" : `${dl}d`}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
function Dashboard({ tasks, onNewTask, onCardClick, userEmail }) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === STATUS.DONE).length;
  const inProg = tasks.filter((t) => t.status === STATUS.IN_PROGRESS).length;
  const overdue = tasks.filter((t) => isOverdue(t.due_date) && t.status !== STATUS.DONE).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const recent = [...tasks].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 4);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Dashboard</h1>
          <p style={{ margin: "4px 0 0", color: "#64748B", fontSize: 14 }}>Welcome back, {userEmail?.split("@")[0]} 👋</p>
        </div>
        <button style={S.btn("primary")} onClick={onNewTask}><Icon name="plus" size={15} /> New Task</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14, marginBottom: 28 }}>
        {[
          { label: "Total Tasks", value: total, accent: "#2563EB" },
          { label: "In Progress", value: inProg, accent: "#F59E0B" },
          { label: "Completed", value: done, accent: "#10B981" },
          { label: "Overdue", value: overdue, accent: "#EF4444" },
        ].map(({ label, value, accent }) => (
          <div key={label} style={S.statCard(accent)}>
            <div style={{ fontSize: 28, fontWeight: 800, color: accent }}>{value}</div>
            <div style={{ fontSize: 13, color: "#64748B", marginTop: 2 }}>{label}</div>
          </div>
        ))}
      </div>

      <div style={{ ...S.card, marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Overall Progress</span>
          <span style={{ fontSize: 14, fontWeight: 800, color: "#2563EB" }}>{pct}%</span>
        </div>
        <div style={{ height: 8, background: "#E2E8F0", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: "linear-gradient(90deg, #2563EB, #10B981)", borderRadius: 4, transition: "width 0.5s ease" }} />
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
          {Object.entries(STATUS_META).map(([k, v]) => {
            const count = tasks.filter((t) => t.status === k).length;
            return <span key={k} style={{ fontSize: 12, color: "#64748B" }}><span style={{ color: v.color, fontWeight: 700 }}>●</span> {v.label}: {count}</span>;
          })}
        </div>
      </div>

      <div style={S.card}>
        <h3 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>Recently Updated</h3>
        {recent.length === 0 ? (
          <p style={{ color: "#94A3B8", fontSize: 14, textAlign: "center", padding: "20px 0" }}>No tasks yet. Create your first one!</p>
        ) : (
          recent.map((t) => <TaskCard key={t.id} task={t} onClick={onCardClick} />)
        )}
      </div>
    </div>
  );
}

// ─── TASK LIST VIEW ──────────────────────────────────────────────────────────
function TaskList({ tasks, onNewTask, onCardClick, onDelete }) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterPriority, setFilterPriority] = useState("ALL");
  const [sort, setSort] = useState("updated_at");

  const filtered = tasks
    .filter((t) => filterStatus === "ALL" || t.status === filterStatus)
    .filter((t) => filterPriority === "ALL" || t.priority === filterPriority)
    .filter((t) => !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.description?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sort === "due_date") return new Date(a.due_date || "9999") - new Date(b.due_date || "9999");
      if (sort === "priority") return ["HIGH","MEDIUM","LOW"].indexOf(a.priority) - ["HIGH","MEDIUM","LOW"].indexOf(b.priority);
      return new Date(b.updated_at) - new Date(a.updated_at);
    });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>All Tasks</h1>
        <button style={S.btn("primary")} onClick={onNewTask}><Icon name="plus" size={15} /> New Task</button>
      </div>

      <div style={{ ...S.card, marginBottom: 20, display: "flex", gap: 12, flexWrap: "wrap", padding: "14px 16px" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 160 }}>
          <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#94A3B8" }}><Icon name="search" size={14} /></span>
          <input style={{ ...S.input, paddingLeft: 32 }} placeholder="Search tasks..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select style={{ ...S.select, width: "auto" }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="ALL">All Status</option>
          {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select style={{ ...S.select, width: "auto" }} value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
          <option value="ALL">All Priority</option>
          {Object.entries(PRIORITY_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select style={{ ...S.select, width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="updated_at">Latest Updated</option>
          <option value="due_date">Due Date</option>
          <option value="priority">Priority</option>
        </select>
      </div>

      <div style={S.card}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#94A3B8" }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
            <div style={{ fontWeight: 600 }}>No tasks found</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>Try adjusting your filters</div>
          </div>
        ) : (
          filtered.map((task) => {
            const sm = STATUS_META[task.status];
            const pm = PRIORITY_META[task.priority];
            const dl = daysLeft(task.due_date);
            const overdue = isOverdue(task.due_date);
            return (
              <div key={task.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 4px", borderBottom: "1px solid #F1F5F9", cursor: "pointer" }}
                onClick={() => onCardClick(task)}>
                <div style={{ width: 3, height: 36, borderRadius: 2, background: pm.color, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: task.status === STATUS.DONE ? "#94A3B8" : "#0F172A", textDecoration: task.status === STATUS.DONE ? "line-through" : "none" }}>
                    {task.title}
                  </div>
                  {task.tags?.length > 0 && <div style={{ marginTop: 3 }}>{task.tags.slice(0, 2).map((t) => <span key={t} style={S.tag}>{t}</span>)}</div>}
                </div>
                <span style={S.badge(sm.color, sm.bg)}>{sm.label}</span>
                {task.due_date && (
                  <span style={{ fontSize: 12, fontWeight: 600, color: overdue ? "#EF4444" : dl <= 2 ? "#F59E0B" : "#64748B", flexShrink: 0, display: "flex", alignItems: "center", gap: 3 }}>
                    <Icon name="calendar" size={11} />
                    {overdue ? `${Math.abs(dl)}d late` : dl === 0 ? "Today" : `${dl}d`}
                  </span>
                )}
                <button style={{ ...S.btn("ghost", "sm"), flexShrink: 0 }} onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}>
                  <Icon name="trash" size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>
      <div style={{ marginTop: 12, fontSize: 13, color: "#94A3B8" }}>{filtered.length} of {tasks.length} tasks</div>
    </div>
  );
}

// ─── KANBAN BOARD ────────────────────────────────────────────────────────────
function KanbanBoard({ tasks, onNewTask, onCardClick }) {
  const columns = Object.entries(STATUS_META).map(([key, meta]) => ({
    key, ...meta,
    tasks: tasks.filter((t) => t.status === key),
  }));

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Kanban Board</h1>
        <button style={S.btn("primary")} onClick={onNewTask}><Icon name="plus" size={15} /> New Task</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, alignItems: "start" }}>
        {columns.map(({ key, label, color, bg, tasks: colTasks }) => (
          <div key={key} style={{ background: "#F8FAFC", borderRadius: 12, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: color }} />
                <span style={{ fontWeight: 700, fontSize: 14 }}>{label}</span>
              </div>
              <span style={S.badge(color, bg)}>{colTasks.length}</span>
            </div>
            <div>
              {colTasks.map((task) => <TaskCard key={task.id} task={task} onClick={onCardClick} />)}
              {colTasks.length === 0 && (
                <div style={{ textAlign: "center", padding: "24px 12px", color: "#CBD5E1", fontSize: 13 }}>
                  <div style={{ fontSize: 24, marginBottom: 6 }}>✦</div>
                  No tasks here
                </div>
              )}
            </div>
            <button style={{ ...S.btn("ghost", "sm"), width: "100%", justifyContent: "center", marginTop: 8, color: "#94A3B8" }} onClick={onNewTask}>
              <Icon name="plus" size={13} /> Add task
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────
function Sidebar({ view, setView, isMobile, open, onClose, tasks, userEmail, onLogout }) {
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: "dashboard" },
    { id: "tasks", label: "All Tasks", icon: "tasks" },
    { id: "kanban", label: "Kanban Board", icon: "kanban" },
  ];
  const sidebarStyle = isMobile ? S.sidebar(open) : S.sidebarDesktop;

  return (
    <>
      {isMobile && open && <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 99 }} onClick={onClose} />}
      <div style={sidebarStyle}>
        <div style={S.logo}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(135deg, #2563EB, #7C3AED)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="tasks" size={16} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 16, color: "#fff", lineHeight: 1 }}>TaskFlow</div>
              <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>Task Management</div>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, paddingTop: 8 }}>
          {navItems.map(({ id, label, icon }) => (
            <button key={id} style={S.navItem(view === id)} onClick={() => { setView(id); if (isMobile) onClose(); }}>
              <Icon name={icon} size={15} />
              {label}
              {id === "tasks" && <span style={{ marginLeft: "auto", ...S.badge("#60A5FA", "#1E3A5F"), fontSize: 10 }}>{tasks.length}</span>}
            </button>
          ))}
        </nav>

        <div style={{ padding: "12px 16px", borderTop: "1px solid #1E293B" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{ width: 34, height: 34, background: "linear-gradient(135deg, #2563EB, #7C3AED)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: "#fff" }}>
              {initials(userEmail)}
            </div>
            <div style={{ overflow: "hidden" }}>
              <div style={{ fontSize: 12, color: "#E2E8F0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{userEmail}</div>
            </div>
          </div>
          <button style={{ ...S.btn("ghost", "sm"), width: "100%", justifyContent: "center", color: "#94A3B8", border: "1px solid #1E293B" }} onClick={onLogout}>
            <Icon name="logout" size={13} /> Log Out
          </button>
        </div>
      </div>
    </>
  );
}

// ─── MAIN APP (after login) ──────────────────────────────────────────────────
function MainApp({ session }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("dashboard");
  const [modal, setModal] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("updated_at", { ascending: false });
    if (!error) setTasks(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const saveTask = useCallback(async (data) => {
    if (data.id) {
      const { id, created_at, updated_at, user_id, ...fields } = data;
      await supabase.from("tasks").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id);
    } else {
      const { id, created_at, updated_at, ...fields } = data;
      await supabase.from("tasks").insert({ ...fields, user_id: session.user.id });
    }
    fetchTasks();
  }, [session, fetchTasks]);

  const deleteTask = useCallback(async (id) => {
    await supabase.from("tasks").delete().eq("id", id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const changeStatus = useCallback(async (id, status) => {
    await supabase.from("tasks").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    fetchTasks();
  }, [fetchTasks]);

  const openNew = () => setModal({ type: "form", task: null });
  const openDetail = (task) => setModal({ type: "detail", task });
  const closeModal = () => setModal(null);
  const handleLogout = () => supabase.auth.signOut();

  if (loading) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', system-ui, sans-serif", color: "#64748B" }}>Loading your tasks...</div>;
  }

  return (
    <div style={S.app}>
      <Sidebar view={view} setView={setView} isMobile={isMobile} open={sidebarOpen} onClose={() => setSidebarOpen(false)} tasks={tasks} userEmail={session.user.email} onLogout={handleLogout} />

      <div style={S.main(isMobile)}>
        <div style={S.topbar}>
          {isMobile && <button style={S.btn("ghost", "sm")} onClick={() => setSidebarOpen(true)}><Icon name="menu" /></button>}
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: 13, color: "#94A3B8", fontWeight: 600 }}>
              {view === "dashboard" ? "Overview" : view === "tasks" ? "All Tasks" : "Kanban Board"}
            </span>
          </div>
          <div style={{ width: 32, height: 32, background: "linear-gradient(135deg, #2563EB, #7C3AED)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#fff" }}>
            {initials(session.user.email)}
          </div>
        </div>

        <div style={S.content}>
          {view === "dashboard" && <Dashboard tasks={tasks} onNewTask={openNew} onCardClick={openDetail} userEmail={session.user.email} />}
          {view === "tasks" && <TaskList tasks={tasks} onNewTask={openNew} onCardClick={openDetail} onDelete={deleteTask} />}
          {view === "kanban" && <KanbanBoard tasks={tasks} onNewTask={openNew} onCardClick={openDetail} />}
        </div>
      </div>

      {modal?.type === "form" && <TaskModal task={modal.task} onSave={saveTask} onClose={closeModal} />}
      {modal?.type === "detail" && (
        <TaskDetailModal
          task={modal.task}
          onEdit={(t) => { closeModal(); setTimeout(() => setModal({ type: "form", task: t }), 50); }}
          onDelete={deleteTask}
          onStatusChange={changeStatus}
          onClose={closeModal}
        />
      )}
    </div>
  );
}

// ─── ROOT APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [session, setSession] = useState(undefined); // undefined = checking, null = logged out

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => listener.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', system-ui, sans-serif", color: "#64748B" }}>Loading...</div>;
  }

  return session ? <MainApp session={session} /> : <AuthScreen />;
}
