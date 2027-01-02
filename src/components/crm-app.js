"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  UserRound,
  CalendarClock,
  Columns3,
  Trophy,
  Target,
  Phone,
  ChartNoAxesCombined,
  FileChartColumn,
  ShieldCheck,
  Settings,
  BookOpen,
  Search,
  Bell,
  ChevronDown,
  Menu,
  Plus,
  ArrowUpRight,
  LogOut,
  Check,
  CircleAlert,
  Command,
  BriefcaseBusiness,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  AlertTriangle,
  Radio,
  Mic,
  Loader2,
} from "lucide-react";
import Dashboard from "./dashboard";
import CourseCombobox from "./course-combobox";
import { LeadPhoneField } from "./lead-phone-field";
import { isPossiblePhoneNumber } from "react-phone-number-input";
import DialResultForm from "./DialResultForm";
import CallNotePresets from "./CallNotePresets";
import CoursesPage from "./courses-page";
import ProfileEditor from "./profile-editor";
import {
  PageHeader,
  DateRangeFilter,
  Modal,
  UserAvatar,
  StatusBadge,
  ConfirmDialog,
  EmptyState,
  ExportMenu,
} from "./ui";
import {
  LeadsPage,
  LeadDetails,
  FollowupsPage,
  PipelinePage,
  CallsPage,
  CustomersPage,
} from "./sales-pages";
import {
  LeaderboardPage,
  TargetsPage,
  StaffPage,
  AnalyticsPage,
  reportRange,
  reportInRange,
  UsersPage,
  SettingsPage,
  TasksPage,
} from "./management-pages";
import {
  roles,
  access,
  initialLeads,
  initialFollowups,
  statuses,
  convertedStatuses,
  saleDate,
  sources,
  priorities,
  money,
  normalizeLead,
  normalizeFollowup,
  normalizeCall,
  getNoteText,
} from "@/lib/data";
import { downloadExport } from "@/lib/export";
import { api, prepareDialHandoff, restoreDialHandoff, clearDialHandoff } from "@/lib/api";
const navGroups = [
  ["", [["dashboard", "Dashboard", LayoutDashboard]]],
  [
    "LEADS",
    [
      ["leads", "All Leads", Users],
      ["my-leads", "My Leads", UserRound],
      ["follow-ups", "Follow-ups", CalendarClock],
      ["pipeline", "Pipeline", Columns3],
    ],
  ],
  [
    "SALES",
    [
      ["leaderboard", "Leaderboard", Trophy],
      ["targets", "Targets", Target],
      ["calls", "Calls", Phone],
    ],
  ],
  [
    "PEOPLE",
    [
      ["staff", "Staff", Users],
      ["performance", "Performance", ChartNoAxesCombined],
      // ["tasks", "Tasks", BriefcaseBusiness],
    ],
  ],
  [
    "REPORTS",
    [
      ["sales-reports", "Sales Reports", FileChartColumn],
      ["lead-reports", "Lead Reports", FileChartColumn],
      ["call-reports", "Call Reports", FileChartColumn],
      ["follow-up-reports", "Follow-up Reports", FileChartColumn],
    ],
  ],
  [
    "ADMINISTRATION",
    [
      ["users", "Users & Roles", ShieldCheck],
      ["courses", "Courses", BookOpen],
      ["settings", "Settings", Settings],
    ],
  ],
];
const titles = Object.fromEntries(
  navGroups.flatMap((g) => g[1].map((x) => [x[0], x[1]])),
);
const descriptions = {
  leads: "Every opportunity, in one place. Build relationships that grow.",
  "my-leads": "Your opportunities. Your next great conversation.",
  "follow-ups":
    "Stay on top of every conversation and never miss an opportunity.",
  pipeline:
    "A clear view of your opportunities, from first hello to closed deal.",
  leaderboard: "Celebrate progress. Recognize the people moving us forward.",
  targets: "Clear goals. Measurable progress. Shared success.",
  customers: "Build lasting relationships with every customer.",
  calls: "Every conversation brings you closer.",
  staff: "The people behind your progress.",
  performance: "Understand what’s working. Find your next opportunity.",
  users: "Manage your people and their workspace access.",
  courses: "Manage the courses available when creating leads.",
  settings: "Make ENTRAIN CRM work for your organization.",
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatSecs(seconds) {
  const secNum = parseInt(seconds, 10);
  if (isNaN(secNum) || secNum <= 0) return "00:00";
  const mins = Math.floor(secNum / 60);
  const secs = secNum % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function CallModalFields({
  modal,
  scopedLeads,
  people,
  assignmentNames,
  role,
  userName,
  authUser,
  courses,
  todayStr,
  notify,
  setCallsState,
  setLeads,
  onClose,
}) {
  const [selectedLeadId, setSelectedLeadId] = useState(
    modal.record?.leadId || modal.record?.customId || modal.record?.id || ""
  );
  const selectedLead = scopedLeads.find(
    (l) => String(l.id) === String(selectedLeadId) || String(l.customId) === String(selectedLeadId)
  );

  const [customerName, setCustomerName] = useState(modal.record?.name || selectedLead?.name || "");
  const [phone, setPhone] = useState(modal.record?.phone || selectedLead?.phone || "");
  const [service, setService] = useState(modal.record?.service || selectedLead?.service || courses[0]?.name || "");
  const [agentPhone, setAgentPhone] = useState(authUser?.phone || "");
  const [notes, setNotes] = useState(
    typeof modal.record?.notes === "string" && modal.record?.notes !== "[object Object]"
      ? modal.record.notes
      : ""
  );
  const [callMode, setCallMode] = useState("record"); // "record" | "manual"
  const [telephonyConfig, setTelephonyConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Active call live tracking state
  const [activeCall, setActiveCall] = useState(null);
  const [isCalling, setIsCalling] = useState(false);
  const [callElapsed, setCallElapsed] = useState(0);

  // Fetch Telephony Provider Config Status
  useEffect(() => {
    let cancelled = false;
    async function checkStatus() {
      try {
        const config = await api.getTelephonyStatus();
        if (!cancelled) {
          setTelephonyConfig(config);
          setLoadingConfig(false);
        }
      } catch (e) {
        if (!cancelled) {
          setTelephonyConfig({ isConfigured: false, missing: ["CONFIG_ERROR"] });
          setLoadingConfig(false);
        }
      }
    }
    checkStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  // Timer for active call duration
  useEffect(() => {
    let timer = null;
    if (activeCall && ["Initiated", "Ringing", "In Progress"].includes(activeCall.callStatus)) {
      timer = setInterval(() => {
        setCallElapsed((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [activeCall?.callStatus]);

  // Poll call status while active
  useEffect(() => {
    let pollInterval = null;
    if (
      activeCall?.callId &&
      !["Completed", "Answered", "Missed", "Busy", "Disconnected", "Failed"].includes(
        activeCall.callStatus
      )
    ) {
      pollInterval = setInterval(async () => {
        try {
          const updated = await api.getTelephonyCallStatus(activeCall.callId);
          if (updated) {
            setActiveCall((prev) => ({
              ...prev,
              callStatus: updated.callStatus,
              duration: updated.duration,
              recordingStatus: updated.recordingStatus,
            }));
            if (
              ["Completed", "Answered", "Missed", "Busy", "Disconnected", "Failed"].includes(
                updated.callStatus
              )
            ) {
              setCallsState((prev) => [
                normalizeCall(updated),
                ...prev.filter((c) => c._id !== updated._id && c.id !== updated._id),
              ]);
            }
          }
        } catch (err) {
          console.warn("Poll call status error:", err);
        }
      }, 2500);
    }
    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [activeCall?.callId, activeCall?.callStatus, setCallsState]);

  const handleLeadChange = (e) => {
    const val = e.target.value;
    setSelectedLeadId(val);
    if (val === "custom") {
      setCustomerName("");
      setPhone("");
    } else {
      const match = scopedLeads.find(
        (l) => String(l.id) === String(val) || String(l.customId) === String(val)
      );
      if (match) {
        setCustomerName(match.name);
        setPhone(match.phone || match.whatsapp || "");
        if (match.service) setService(match.service);
      }
    }
  };

  const handleStartRecordedCall = async () => {
    if (!phone) {
      notify("Please enter a valid customer phone number.", "error");
      return;
    }
    if (!agentPhone) {
      notify("Please enter your registered mobile number to receive the call.", "error");
      return;
    }

    setIsCalling(true);
    try {
      const res = await api.initiateTelephonyCall({
        leadId: selectedLead?.customId || selectedLead?.id || modal.record?.customId || modal.record?.id,
        customerPhone: phone,
        customerName: customerName || "Customer",
        service,
        agentPhone,
        notes,
      });

      if (!res.success) {
        notify(res.message || "Failed to initiate call", "error");
        setIsCalling(false);
        return;
      }

      notify("Call initiated! Your phone will ring in a few seconds.");
      setActiveCall({
        callId: res.callId || res.data?._id,
        callStatus: "Initiated",
        providerCallId: res.providerCallId,
      });
      setCallElapsed(0);
      if (res.call) {
        setCallsState((prev) => [normalizeCall(res.call), ...prev]);
      }
    } catch (err) {
      notify(err.message || "Could not connect to telephony provider", "error");
    } finally {
      setIsCalling(false);
    }
  };

  const handleFinishActiveCall = async () => {
    if (activeCall?.callId && notes) {
      try {
        await api.updateCall(activeCall.callId, { notes });
        setCallsState((prev) =>
          prev.map((c) =>
            c.id === activeCall.callId || c._id === activeCall.callId ? { ...c, notes } : c
          )
        );
      } catch (err) {
        console.warn("Could not save call notes:", err);
      }
    }
    notify("Call saved to CRM records");
    onClose?.();
  };

  const isExistingLead = Boolean(selectedLead || scopedLeads.some((l) => l.phone && phone && l.phone === phone));
  const nowTime = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });

  return (
    <div className="call-modal-container">
      {/* Mode Switcher Tabs */}
      <div className="call-modal-tabs">
        <button
          type="button"
          className={`call-modal-tab ${callMode === "record" ? "active" : ""}`}
          onClick={() => setCallMode("record")}
        >
          <PhoneCall size={14} />
          <span>Call with Recording</span>
          <span className="call-tab-badge">Automated</span>
        </button>
        <button
          type="button"
          className={`call-modal-tab ${callMode === "manual" ? "active" : ""}`}
          onClick={() => setCallMode("manual")}
        >
          <Phone size={14} />
          <span>Dial without recording</span>
          <span className="call-tab-badge manual">tel: Fallback</span>
        </button>
      </div>

      {callMode === "record" ? (
        <div className="call-record-mode-content">
          {/* If Provider Not Configured: Show Setup Required Banner */}
          {!loadingConfig && !telephonyConfig?.isConfigured && (
            <div className="call-setup-required-alert">
              <div className="setup-alert-header">
                <AlertTriangle size={17} className="alert-icon" />
                <strong>Call recording setup required</strong>
              </div>
              <p>
                Telephony provider credentials are not configured in backend environment variables.
                To enable automatic dual-side recording, configure <code>TWILIO_ACCOUNT_SID</code>, <code>TWILIO_AUTH_TOKEN</code>, and <code>TWILIO_PHONE_NUMBER</code> in your server <code>.env</code> file.
              </p>
              <div className="setup-alert-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => setCallMode("manual")}
                >
                  <Phone size={13} /> Switch to Dial without recording (tel:)
                </button>
              </div>
            </div>
          )}

          {/* If Active Call is ongoing */}
          {activeCall ? (
            <div className="active-call-panel">
              <div className="active-call-header">
                <div className="pulse-ring">
                  <span className="pulse-dot" />
                </div>
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontSize: "14px", fontWeight: 600, margin: 0 }}>
                    {activeCall.callStatus === "Initiated"
                      ? "Ringing your phone..."
                      : activeCall.callStatus === "Ringing"
                      ? "Calling customer..."
                      : activeCall.callStatus === "In Progress"
                      ? "In Call · Recording Active"
                      : `Call ${activeCall.callStatus}`}
                  </h3>
                  <small className="muted" style={{ fontSize: "12px" }}>
                    {customerName || "Customer"} ({phone})
                  </small>
                </div>
                <div className="active-call-timer">
                  {formatSecs(callElapsed)}
                </div>
              </div>

              <div className="active-call-body">
                <div className="active-call-notice">
                  <Mic size={14} style={{ color: "#059669", flexShrink: 0 }} />
                  <span>Dual-channel recording and legal consent announcement active.</span>
                </div>

                <label style={{ marginTop: "12px" }}>
                  Call Discussion Notes
                  <textarea
                    rows={3}
                    placeholder="Take notes while speaking or summarize key outcomes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
                <CallNotePresets notes={notes} onChange={setNotes} />
              </div>

              <div className="active-call-footer" style={{ marginTop: "14px" }}>
                <button
                  type="button"
                  className="primary"
                  onClick={handleFinishActiveCall}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <Check size={14} /> Done / Save Call Notes
                </button>
              </div>
            </div>
          ) : (
            /* Call Initiation Form */
            <div className="call-initiation-form">
              <label>
                Link to existing lead
                <select
                  value={selectedLead ? (selectedLead.id || selectedLead.customId) : (selectedLeadId ? selectedLeadId : "custom")}
                  onChange={handleLeadChange}
                >
                  <option value="custom">-- Unknown / Unsaved Number --</option>
                  {scopedLeads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.phone || "No phone"})
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <label>
                  Customer name
                  <input
                    name="name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. John Doe"
                  />
                </label>
                <label>
                  Customer phone
                  <input
                    name="phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </label>
              </div>

              <label>
                Your registered mobile number (Executive leg)
                <input
                  type="tel"
                  required
                  value={agentPhone}
                  onChange={(e) => setAgentPhone(e.target.value)}
                  placeholder="+91 98470 12000"
                />
                <small className="muted" style={{ fontSize: "11px", display: "block", marginTop: "2px" }}>
                  The provider calls your phone first. Once you answer, it connects to the customer.
                </small>
              </label>

              <label>
                Course / Service
                <select name="service" value={service} onChange={(e) => setService(e.target.value)}>
                  <option value="">General Inquiry</option>
                  {courses.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>

              <label>
                Call notes / discussion plan (optional)
                <textarea
                  rows={2}
                  placeholder="Key topics to cover in this call..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <CallNotePresets notes={notes} onChange={setNotes} />

              {telephonyConfig?.isConfigured && (
                <div style={{ marginTop: "14px" }}>
                  <button
                    type="button"
                    className="primary"
                    disabled={isCalling || !phone || !agentPhone}
                    onClick={handleStartRecordedCall}
                    style={{ width: "100%", padding: "10px", justifyContent: "center", fontSize: "13px" }}
                  >
                    {isCalling ? (
                      <>
                        <Loader2 size={15} className="spin-icon" /> Connecting Provider...
                      </>
                    ) : (
                      <>
                        <PhoneCall size={15} /> Start Recorded Call Now
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Manual Dial Mode (tel: fallback) */
        <div className="call-manual-mode-content">
          <div className="manual-dial-banner">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <div>
                <strong>Manual SIM Call (`tel:`)</strong>
                <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--muted)" }}>
                  Opens your device dialer. Outcome and duration are self-reported and cannot be provider verified.
                </p>
              </div>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="open-dialer-btn"
                  title="Click to dial on phone"
                >
                  <Phone size={13} /> Open Dialer
                </a>
              )}
            </div>
          </div>

          <label>
            Link to existing lead
            <select
              value={selectedLead ? (selectedLead.id || selectedLead.customId) : (selectedLeadId ? selectedLeadId : "custom")}
              onChange={handleLeadChange}
            >
              <option value="custom">-- Unknown / Unsaved Number --</option>
              {scopedLeads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.phone || "No phone"})
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label>
              Customer name
              <input
                name="name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. John Doe"
              />
            </label>
            <label>
              Customer phone
              <input
                name="phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label>
              Call direction
              <select name="direction" defaultValue={modal.record?.direction || "Outgoing"}>
                <option value="Outgoing">Outgoing (We called)</option>
                <option value="Incoming">Incoming (They called)</option>
              </select>
            </label>

            <label>
              Call status / outcome
              <select name="callStatus" defaultValue={modal.record?.callStatus || "Answered"}>
                <option value="Answered">Answered</option>
                <option value="Missed">Missed</option>
                <option value="Busy">Busy</option>
                <option value="Voicemail">Voicemail</option>
                <option value="Disconnected">Disconnected</option>
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label>
              Actual Duration
              <input
                name="duration"
                type="text"
                defaultValue=""
                placeholder="mm:ss (e.g. 02:45)"
              />
            </label>

            <label>
              Course / Service
              <select name="service" value={service} onChange={(e) => setService(e.target.value)}>
                <option value="">General Inquiry</option>
                {courses.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>

          {!["Team Lead", "Sales Executive"].includes(role) && (
            <label>
              Assigned executive
              <select name="assigned" defaultValue={modal.record?.assigned || userName}>
                {people
                  .filter((p) => !assignmentNames || assignmentNames.includes(p.name))
                  .map((p) => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
              </select>
            </label>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label>
              Call date
              <input name="callDate" type="date" defaultValue={todayStr} />
            </label>
            <label>
              Call time
              <input name="callTime" type="time" defaultValue={nowTime} />
            </label>
          </div>

          <label>
            Call notes & discussion summary
            <textarea
              name="notes"
              rows={3}
              placeholder="What was discussed during this call?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <CallNotePresets notes={notes} onChange={setNotes} />

          {!isExistingLead && (
            <label style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px", cursor: "pointer", fontSize: "13px", fontWeight: 500 }}>
              <input type="checkbox" name="createAsLead" defaultChecked={true} style={{ width: "auto", margin: 0 }} />
              <span>Save this unknown number as a new lead in CRM</span>
            </label>
          )}

          <input type="hidden" name="recordingStatus" value="Not recorded" />
          <input type="hidden" name="callType" value="manual" />
        </div>
      )}
    </div>
  );
}

function LeadNoteField({ notes = [] }) {
  const savedNotes = Array.isArray(notes) ? notes : [];
  const latestNote = getNoteText([...savedNotes].reverse().find((note) => getNoteText(note)));
  const [mode, setMode] = useState(latestNote ? "edit" : "add");
  const [text, setText] = useState(latestNote);

  return (
    <div className="lead-note-field">
      <label>
        {mode === "edit" ? "Edit note" : "Add note"}
        <textarea name="initialNote" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <input type="hidden" name="noteMode" value={mode} />
      {latestNote && (
        <button type="button" onClick={() => {
          setMode(mode === "edit" ? "add" : "edit");
          setText(mode === "edit" ? "" : latestNote);
        }}>
          {mode === "edit" ? "Add another note" : "Edit latest note"}
        </button>
      )}
    </div>
  );
}

function WorkspaceSkeleton({ page }) {
  const tablePage = ["users", "staff", "leads", "my-leads", "follow-ups", "calls", "customers"].includes(page);
  return (
    <div className="workspace-content-skeleton" role="status" aria-label="Loading page data">
      <span className="workspace-skeleton-status">Loading workspace…</span>
      <div aria-hidden="true">
        {tablePage ? (
            <div className="workspace-skeleton-panel">
              <span className="workspace-skeleton-tab skeleton-block" />
              <span className="workspace-skeleton-tab skeleton-block" />
              <div className="workspace-skeleton-table-head skeleton-block" />
              {Array.from({ length: 7 }, (_, row) => (
                <div className="workspace-skeleton-table-row" key={row}>
                  <span className="workspace-skeleton-cell skeleton-block" />
                  <span className="workspace-skeleton-cell skeleton-block" />
                  <span className="workspace-skeleton-cell skeleton-block" />
                  <span className="workspace-skeleton-cell skeleton-block" />
                </div>
              ))}
            </div>
        ) : (
            <>
              <div className="workspace-skeleton-stats">
                {Array.from({ length: 4 }, (_, card) => <span className="workspace-skeleton-stat skeleton-block" key={card} />)}
              </div>
              <div className="workspace-skeleton-panels">
                <span className="workspace-skeleton-chart skeleton-block" />
                <span className="workspace-skeleton-chart skeleton-block" />
              </div>
            </>
        )}
      </div>
    </div>
  );
}
function SessionLoading({ page }) {
  return (
    <div className="session-loading">
      <header className="session-loading-header">
        <strong>ENTRAIN <span>ACADEMY</span></strong>
      </header>
      <aside className="session-loading-sidebar">Entrain workspace</aside>
      <main className="session-loading-main">
        <div className="session-loading-title">
          <h1>{titles[page] || "Dashboard"}</h1>
          <p>{descriptions[page] || "Your sales workspace."}</p>
        </div>
        <WorkspaceSkeleton page={page} />
      </main>
    </div>
  );
}
export default function CRMApp() {
  const router = useRouter(),
    path = usePathname();
  const page = path.split("/")[1] || "dashboard";
  const detailId = Number(path.split("/")[2]);
  const [role, setRole] = useState("Sales Executive"),
    [authUser, setAuthUser] = useState(null),
    [showPassword, setShowPassword] = useState(false),
    [authError, setAuthError] = useState(""),
    [authBusy, setAuthBusy] = useState(false),
    [leads, setLeads] = useState([]),
    [followups, setFollowups] = useState([]),
    [callsState, setCallsState] = useState([]),
    [dialAttempt, setDialAttempt] = useState(null),
    [dialSaving, setDialSaving] = useState(false),
    [tasks, setTasks] = useState([]),
    [people, setPeople] = useState([]),
    [leaderboardPeople, setLeaderboardPeople] = useState([]),
    [leaderboardLoadError, setLeaderboardLoadError] = useState(false),
    [users, setUsers] = useState([]),
    [formSaving, setFormSaving] = useState(false),
    [courseCatalog, setCourseCatalog] = useState([]),
    [coursesError, setCoursesError] = useState(false),
    [courseEditor, setCourseEditor] = useState(null),
    [dataLoading, setDataLoading] = useState(true),
    [dashboardSummary, setDashboardSummary] = useState(null),
    [dashboardLoading, setDashboardLoading] = useState(true),
    [dashboardReload, setDashboardReload] = useState(0),
    [usersError, setUsersError] = useState(false),
    [leadsError, setLeadsError] = useState(false),
    [leadsRefreshing, setLeadsRefreshing] = useState(false),
    [leadsReload, setLeadsReload] = useState(0),
    [collapsed, setCollapsed] = useState(false),
    [reportsOpen, setReportsOpen] = useState(page.endsWith("-reports")),
    [drawer, setDrawer] = useState(false),
    [dropdown, setDropdown] = useState(""),
    [search, setSearch] = useState(""),
    [period, setPeriod] = useState("Today"),
    [dashboardCustomStart, setDashboardCustomStart] = useState(""),
    [dashboardCustomEnd, setDashboardCustomEnd] = useState(""),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(null),
    [userNotifications, setUserNotifications] = useState([]),
    [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (!authUser?._id) return;
    const key = `crm-pending-dial:${authUser._id}`;
    try {
      const stored = sessionStorage.getItem(key) || localStorage.getItem(key);
      if (!stored) return;
      const attempt = JSON.parse(stored);
      if (attempt?.startedAt && Date.now() - attempt.startedAt < 24 * 60 * 60 * 1000) {
        sessionStorage.setItem(key, stored);
        setDialAttempt(attempt);
      } else {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      }
    } catch {
      sessionStorage.removeItem(key);
      try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
    }
  }, [authUser?._id]);
  const notificationButtonRef = useRef(null);
  const formSavingRef = useRef(false);
  const notificationPanelRef = useRef(null);
  const accountButtonRef = useRef(null);
  const accountPanelRef = useRef(null);
  useEffect(() => {
    if (!dropdown) return;
    const trigger = dropdown === "notifications" ? notificationButtonRef.current : accountButtonRef.current;
    const panel = dropdown === "notifications" ? notificationPanelRef.current : accountPanelRef.current;
    const closeIfOutside = (event) => {
      if (!trigger?.contains(event.target) && !panel?.contains(event.target)) setDropdown("");
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setDropdown("");
    };
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("focusin", closeIfOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("focusin", closeIfOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [dropdown]);
  const todayStr = new Date().toISOString().split("T")[0];
  useEffect(() => {
    const handle = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        document.querySelector('[aria-label="Global search"]')?.focus();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  const navigate = (p) => {
    router.push(p === "dashboard" ? "/" : "/" + p);
    if (!p.endsWith("-reports")) setReportsOpen(false);
    setDrawer(false);
    setDropdown("");
    setSearch("");
  };
  useEffect(() => {
    if (page.endsWith("-reports")) setReportsOpen(true);
  }, [page]);
  const notify = (message, type = "success") => setToast({ message, type, id: Date.now() });
  const markAllRead = async () => {
    if (!await api.markAllNotificationsRead()) { notify("Could not mark notifications as read.", "error"); return; }
    setUserNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
  };
  const openNotification = async (item) => {
    if (!item.readAt) {
      const saved = await api.markNotificationRead(item._id);
      if (saved) setUserNotifications((items) => items.map((entry) => entry._id === item._id ? saved : entry));
      else notify("Could not mark notification as read.", "error");
    }
    if (item.leadCustomId) navigate(`${role === "Sales Executive" || role === "Team Lead" ? "my-leads" : "leads"}/${item.leadCustomId}`);
    else setDropdown("");
  };
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    const expire = () => { setAuthUser(null); setDashboardSummary(null); setHydrated(true); };
    window.addEventListener("entrain-session-expired", expire);
    return () => window.removeEventListener("entrain-session-expired", expire);
  }, []);
  useEffect(() => {
    async function restoreSession() {
      restoreDialHandoff();
      if (!sessionStorage.getItem("entrain-token")) { setHydrated(true); return; }
      const user = await api.me();
      if (user) { setAuthUser(user); setRole(user.role); }
      setHydrated(true);
    }
    restoreSession();
  }, []);
  useEffect(() => {
    if (!authUser) return;
    let cancelled = false;
    setDataLoading(true);
    setUsersError(false);
    setLeadsError(false);
    async function loadData() {
      try {
        const monthStart = new Date();
        monthStart.setDate(1);
        const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
        const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        if (page === "dashboard") {
          api.getUsers().then((usersData) => {
            if (cancelled) return;
            if (Array.isArray(usersData)) {
            const mapped = usersData.map((u) => ({ ...u, id: u.id || u.customId || u._id, short: u.short || u.name?.split(" ")[0] }));
            setUsers(mapped);
            setPeople(mapped.filter((u) => ["Sales Executive", "Team Lead"].includes(u.role) && u.status === "Active"));
            setUsersError(false);
            } else setUsersError(true);
          });
          api.getLeaderboard({ startDate: dateKey(monthStart), endDate: dateKey(monthEnd) }).then((leaderboardData) => {
            if (cancelled) return;
            if (Array.isArray(leaderboardData)) {
            setLeaderboardPeople(leaderboardData);
            setLeaderboardLoadError(false);
            } else setLeaderboardLoadError(true);
          });
          api.getCourses(["Super Admin", "Data Analytics Manager"].includes(authUser.role)).then((coursesData) => {
            if (cancelled) return;
            if (Array.isArray(coursesData)) {
            setCourseCatalog(coursesData);
            setCoursesError(false);
            } else setCoursesError(true);
          });
          return;
        }
        const fetchAll = () => Promise.all([
          api.getAllLeads(),
          api.getFollowups(),
          api.getCalls(),
          api.getTasks(),
          api.getUsers(),
          api.getLeaderboard({ startDate: dateKey(monthStart), endDate: dateKey(monthEnd) }),
          api.getCourses(["Super Admin", "Data Analytics Manager"].includes(authUser.role)),
        ]);
        const canListUsers = ["Super Admin", "Data Analytics Manager", "Team Lead"].includes(authUser.role);
        let results = await fetchAll();
        // Requests right after sign-in can fail transiently; retry instead of leaving the workspace empty.
        for (let attempt = 1; attempt <= 2; attempt++) {
          const [l, , , , u, lb] = results;
          if (cancelled || (Array.isArray(l) && Array.isArray(lb) && (!canListUsers || Array.isArray(u)))) break;
          await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
          if (cancelled) return;
          results = await fetchAll();
        }
        const [leadsData, followupsData, callsData, tasksData, usersData, leaderboardData, coursesData] = results;
        if (cancelled) return;
        if (Array.isArray(coursesData)) {
          setCourseCatalog(coursesData);
          setCoursesError(false);
        } else {
          setCoursesError(true);
        }

        if (Array.isArray(leadsData)) {
          setLeads(leadsData.map(normalizeLead));
        } else {
          setLeadsError(true);
        }
        if (followupsData && Array.isArray(followupsData)) {
          setFollowups(followupsData.map(normalizeFollowup));
        }
        if (callsData && Array.isArray(callsData)) {
          setCallsState(callsData);
        }
        if (tasksData && Array.isArray(tasksData)) {
          setTasks(tasksData);
        }
        if (Array.isArray(leaderboardData) && leaderboardData.length > 0) {
          setLeaderboardPeople(leaderboardData);
        } else if (Array.isArray(usersData) && Array.isArray(leadsData)) {
          const eligibleUsers = usersData.filter((user) =>
            ["Sales Executive", "Team Lead"].includes(user.role) &&
            user.status === "Active" && user.leaderboardVisible !== false
          );
          const startTime = new Date(`${dateKey(monthStart)}T00:00:00.000Z`).getTime();
          const endTime = new Date(`${dateKey(monthEnd)}T23:59:59.999Z`).getTime();
          const fallback = eligibleUsers.map((user) => {
            const converted = leadsData.filter((lead) => {
              if (lead.assigned !== user.name || lead.status !== "Sale") return false;
              const conversionTime = new Date(saleDate(lead)).getTime();
              return conversionTime >= startTime && conversionTime <= endTime;
            });
            return {
              ...user,
              sales: converted.reduce((total, lead) => total + (Number(lead.saleAmount) || 0), 0),
              conversions: converted.length,
            };
          });
          setLeaderboardPeople(fallback);
        } else if (Array.isArray(leaderboardData)) {
          setLeaderboardPeople(leaderboardData);
        }
        setLeaderboardLoadError(!Array.isArray(leaderboardData) && !(Array.isArray(usersData) && Array.isArray(leadsData)));
        if (Array.isArray(usersData)) {
          const mappedUsers = usersData.map((u) => ({
              ...u,
              id: u.id || u.customId || u._id,
              short: u.short || u.name?.split(" ")[0],
            }));
          setUsers(mappedUsers);
          setPeople(mappedUsers.filter((u) => ["Sales Executive", "Team Lead"].includes(u.role) && u.status === "Active"));
        } else {
          setUsersError(true);
        }
      } catch (err) {
        if (cancelled) return;
        console.warn("API load error:", err);
        setUsersError(true);
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    }
    loadData();
    return () => { cancelled = true; };
  }, [authUser, page]);
  useEffect(() => {
    if (!authUser || page !== "dashboard") return;
    if (authUser.role === "HR") { setDashboardLoading(false); return; }
    const now = new Date();
    const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let end = now;
    if (period === "This Week") start.setDate(start.getDate() - (start.getDay() + 6) % 7);
    if (period === "This Month") start.setDate(1);
    if (period === "Last Month") {
      start.setMonth(start.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0);
    }
    const startDate = period === "Custom" ? dashboardCustomStart : dateKey(start);
    const endDate = period === "Custom" ? dashboardCustomEnd : dateKey(end);
    if (!startDate || !endDate || startDate > endDate) { setDashboardLoading(false); return; }
    let cancelled = false;
    setDashboardLoading(!dashboardSummary);
    api.getDashboardStats({ startDate, endDate }).then(async (stats) => {
      if (cancelled) return;
      if (stats) { setDashboardSummary(stats); return; }
      // Keep the existing dashboard usable when the new API is unavailable.
      const [leadItems, followupItems, callItems] = await Promise.all([
        api.getAllLeads(), api.getFollowups(), api.getCalls(),
      ]);
      if (cancelled) return;
      setDashboardSummary(null);
      if (Array.isArray(leadItems)) setLeads(leadItems.map(normalizeLead));
      if (Array.isArray(followupItems)) setFollowups(followupItems.map(normalizeFollowup));
      if (Array.isArray(callItems)) setCallsState(callItems);
    }).finally(() => { if (!cancelled) setDashboardLoading(false); });
    return () => { cancelled = true; };
  }, [authUser, page, period, dashboardCustomStart, dashboardCustomEnd, dashboardReload]);
  useEffect(() => {
    if (!authUser || !["leads", "my-leads"].includes(page) || dataLoading) return;
    let cancelled = false;
    setLeadsRefreshing(true);
    api.getAllLeads().then((items) => {
      if (cancelled) return;
      if (Array.isArray(items)) {
        setLeads(items.map(normalizeLead));
        setLeadsError(false);
      } else {
        setLeadsError(true);
      }
    }).finally(() => { if (!cancelled) setLeadsRefreshing(false); });
    return () => { cancelled = true; };
  }, [authUser, page, dataLoading, leadsReload]);
  useEffect(() => {
    if (!authUser) { setUserNotifications([]); return; }
    let cancelled = false;
    const refreshNotifications = async () => {
      const items = await api.getNotifications();
      if (!cancelled && Array.isArray(items)) setUserNotifications(items);
    };
    refreshNotifications();
    const interval = setInterval(refreshNotifications, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [authUser]);
  useEffect(() => {
    if (!authUser || page !== "follow-ups" || dataLoading) return;
    let cancelled = false;
    api.getFollowups().then((items) => {
      if (!cancelled && Array.isArray(items)) {
        setFollowups(items.map(normalizeFollowup));
      }
    });
    return () => { cancelled = true; };
  }, [authUser, page, dataLoading]);

  const scopedNames = role === "Sales Executive" ? [authUser?.name] : null;
  const userName = authUser?.name || "User";
  const readOnly = role === "Super Admin";
  const canManageAccounts = ["Super Admin", "Data Analytics Manager"].includes(role);
  const courses = courseCatalog.filter((course) => course.status === "Active");
  const refreshCourses = async () => {
    const items = await api.getCourses(canManageAccounts);
    if (!Array.isArray(items)) {
      setCoursesError(true);
      throw new Error("Could not load courses. Please try again.");
    }
    setCourseCatalog(items);
    setCoursesError(false);
    return items;
  };
  const canCreateLead = ["Data Analytics Manager", "Team Lead", "Sales Executive"].includes(role);
  const canEditLead = (lead) =>
    role === "Data Analytics Manager" ||
    (role === "Sales Executive" && lead?.assigned === userName) ||
    (role === "Team Lead" && lead?.assigned === userName);
  const canDeleteLead = role === "Data Analytics Manager";
  const canAssignLead = role === "Data Analytics Manager";
  const canWorkRecord = (record) =>
    !readOnly && (role !== "Team Lead" || record?.assigned === userName);
  const assignmentNames = role === "Team Lead" ? [userName] : scopedNames;
  const scopedLeads = leads.filter(
    (l) => !scopedNames || scopedNames.includes(l.assigned),
  );
  const detailLead = detailId ? scopedLeads.find((lead) => String(lead.id) === String(detailId)) : null;
  const scopedFollowups = followups.filter(
    (l) => !scopedNames || scopedNames.includes(l.assigned),
  );
  const selectedReportRange = reportRange(period, dashboardCustomStart, dashboardCustomEnd);
  const hasReportRange = period !== "Custom" || Boolean(dashboardCustomStart && dashboardCustomEnd && dashboardCustomStart <= dashboardCustomEnd);
  const unfilteredReportRows = page === "sales-reports"
    ? scopedLeads.filter((lead) => lead.status === "Sale")
    : page === "lead-reports" ? scopedLeads
      : page === "call-reports" ? callsState.filter((call) => !scopedNames || scopedNames.includes(call.assigned))
        : page === "follow-up-reports" ? scopedFollowups : [];
  const reportRows = hasReportRange ? unfilteredReportRows.filter((record) => {
    const date = page === "sales-reports" ? saleDate(record)
      : page === "lead-reports" ? record.createdAt || record.created
        : page === "call-reports" ? record.callDate === "Today" ? new Date() : record.callDate || record.startedAt || record.createdAt
          : record.date;
    return reportInRange(date, selectedReportRange);
  }) : [];
  const allowed =
    access[role].includes(page) ||
    (page === "leads" && detailId && role === "Sales Executive");
  const refreshLeaderboard = async () => {
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const updated = await api.getLeaderboard({ startDate: dateKey(monthStart), endDate: dateKey(monthEnd) });
    if (Array.isArray(updated)) {
      setLeaderboardPeople(updated);
      setLeaderboardLoadError(false);
    } else {
      setLeaderboardLoadError(true);
    }
  };
  const updateLead = async (lead, { silent = false } = {}) => {
    if (!canEditLead(lead)) { notify("You can only update your assigned leads.", "error"); return false; }
    const saved = await api.updateLead(lead.id, lead);
    if (!saved) { notify("Could not save lead. Please try again.", "error"); return false; }
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? normalizeLead(saved) : l)));
    if (page === "dashboard") setDashboardReload((count) => count + 1);
    refreshLeaderboard();
    if (!silent) notify("Lead updated");
    return true;
  };
  const deleteLead = async (lead) => {
    if (!canDeleteLead || !lead) return;
    const deleted = await api.deleteLead(lead.id);
    if (!deleted) { notify("Could not delete lead. Please try again.", "error"); return; }
    setLeads((prev) => prev.filter((item) => item.id !== lead.id));
    setFollowups((prev) => prev.filter((item) => String(item.leadId) !== String(lead.customId ?? lead.id)));
    refreshLeaderboard();
    setModal(null);
    if (detailId === lead.id) navigate("leads");
    notify("Lead deleted");
  };
  const refreshLeadSchedule = async (leadId) => {
    const updated = await api.getLead(leadId);
    if (updated) {
      setLeads((prev) => prev.map((lead) => String(lead.id) === String(leadId) ? normalizeLead(updated) : lead));
    }
  };
  const completeFollowup = async (followup) => {
    if (readOnly || !canWorkRecord(followup)) return;
    const saved = await api.toggleFollowup(followup._id || followup.id);
    if (!saved) { notify("Could not complete follow-up. Please try again.", "error"); return; }
    setFollowups((prev) => prev.map((item) => item._id === saved._id ? normalizeFollowup(saved) : item));
    refreshLeadSchedule(saved.leadId);
    notify(saved.completed ? "Follow-up completed" : "Follow-up reopened");
  };
  const setFollowupOutcome = async (followup, outcome) => {
    if (readOnly || !canWorkRecord(followup) || !["Lost", "Converted", "Sale"].includes(outcome)) return;
    const lead = scopedLeads.find((item) => String(item.customId ?? item.id) === String(followup.leadId));
    if (!lead || !canEditLead(lead)) { notify("Linked lead is unavailable for this follow-up.", "error"); return; }
    const savedFollowup = await api.updateFollowup(followup._id || followup.id, {
      status: outcome, completed: true, completedAt: new Date().toISOString(),
    });
    if (!savedFollowup) { notify("Could not update follow-up. Please try again.", "error"); return; }
    const savedLead = await api.updateLead(lead.id, { status: outcome });
    if (!savedLead) {
      await api.updateFollowup(followup._id || followup.id, {
        status: followup.status || "Follow-up", completed: followup.completed,
        completedAt: followup.completedAt || null,
      });
      notify("Could not update lead. Please try again.", "error");
      return;
    }
    setFollowups((prev) => prev.map((item) => item.id === followup.id ? normalizeFollowup(savedFollowup) : item));
    setLeads((prev) => prev.map((item) => item.id === lead.id ? normalizeLead(savedLead) : item));
    refreshLeadSchedule(savedFollowup.leadId);
    refreshLeaderboard();
    notify(`Follow-up marked ${outcome.toLowerCase()}`);
  };
  const deleteFollowup = async (followup) => {
    if (readOnly || !canWorkRecord(followup)) return;
    const deleted = await api.deleteFollowup(followup._id || followup.id);
    if (!deleted) { notify("Could not delete follow-up. Please try again.", "error"); return; }
    setFollowups((prev) => prev.filter((item) => item._id !== followup._id));
    refreshLeadSchedule(followup.leadId);
    setModal(null);
    notify("Follow-up deleted");
  };
  const changeUserStatus = async (account) => {
    if (!canManageAccounts) return;
    if (account._id === authUser?._id || account.email === authUser?.email) {
      notify("You cannot change your own account status.", "error");
      return;
    }
    try {
      const saved = await api.updateUser(account.id, {
        status: account.status === "Active" ? "Inactive" : "Active",
      });
      const nextUsers = users.map((user) => user.id === account.id ? saved : user);
      setUsers(nextUsers);
      setPeople(nextUsers.filter((user) => ["Sales Executive", "Team Lead"].includes(user.role) && user.status === "Active"));
      refreshLeaderboard();
      notify(`${account.name} ${saved.status === "Active" ? "activated" : "deactivated"}`);
    } catch (error) {
      notify(error.message, "error");
    }
  };
  const updateLeaderboardAccount = async (account, changes) => {
    if (!canManageAccounts) return null;
    try {
      const saved = await api.updateUser(account.id, changes);
      const normalized = { ...saved, id: saved.id || saved.customId || saved._id };
      setUsers((previous) => previous.map((user) => user.id === account.id ? normalized : user));
      setPeople((previous) => previous.map((person) => person.id === account.id ? normalized : person));
      refreshLeaderboard();
      notify(changes.leaderboardVisible === false ? "Removed from leaderboard" : changes.leaderboardVisible === true ? "Restored to leaderboard" : "Target updated");
      return normalized;
    } catch (error) {
      notify(error.message || "Could not update leaderboard", "error");
      return null;
    }
  };
  async function exportData(rows, name, format = "csv") {
    try {
      await downloadExport(rows, name, format);
      notify(`${format === "xlsx" ? "Excel" : format.toUpperCase()} export is ready`);
    } catch (error) {
      notify(error.message || "Could not export records", "error");
    }
  }
  function discardDialAttempt() {
    if (authUser?._id) {
      const key = `crm-pending-dial:${authUser._id}`;
      sessionStorage.removeItem(key);
      try { localStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
    }
    clearDialHandoff();
    setDialAttempt(null);
  }

  function startDialLead(lead) {
    if (!lead?.phone || ((lead.customId ?? lead.id) != null && !canWorkRecord(lead))) return;
    if (dialAttempt) {
      notify("Finish or discard the previous call first.", "error");
      return;
    }
    const phone = String(lead.phone).replace(/[^\d+]/g, "");
    const rawLeadId = lead.customId ?? lead.id;
    const leadId = rawLeadId == null ? undefined : Number(rawLeadId);
    if (!phone || (rawLeadId != null && !Number.isInteger(leadId))) {
      notify("Enter a valid phone number before calling.", "error");
      return;
    }
    const attempt = {
      leadId,
      name: lead.name || lead.phone,
      phone: lead.phone,
      service: lead.service || "",
      assigned: userName,
      startedAt: Date.now(),
    };
    const key = `crm-pending-dial:${authUser._id}`;
    const storedAttempt = JSON.stringify(attempt);
    sessionStorage.setItem(key, storedAttempt);
    try { localStorage.setItem(key, storedAttempt); } catch { /* The current tab still holds the attempt. */ }
    prepareDialHandoff();
    setDialAttempt(attempt);
    window.location.href = `tel:${phone}`;
  }

  function stopDialAttempt(endedAt) {
    if (!dialAttempt || dialAttempt.endedAt || !authUser?._id) return;
    const stopped = { ...dialAttempt, endedAt };
    const key = `crm-pending-dial:${authUser._id}`;
    const storedAttempt = JSON.stringify(stopped);
    sessionStorage.setItem(key, storedAttempt);
    try { localStorage.setItem(key, storedAttempt); } catch { /* The current tab still holds the attempt. */ }
    setDialAttempt(stopped);
  }

  async function saveDialDuration({ status, duration, notes }) {
    if (!dialAttempt || dialSaving) return;
    setDialSaving(true);
    try {
      const started = new Date(dialAttempt.startedAt);
      const saved = await api.createCall({
        leadId: dialAttempt.leadId,
        name: dialAttempt.name,
        phone: dialAttempt.phone,
        service: dialAttempt.service,
        assigned: dialAttempt.assigned,
        direction: "Outgoing",
        callStatus: status,
        duration,
        notes: notes.trim(),
        callDate: started.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
        callTime: started.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
      });
      if (!saved) throw new Error("Could not save call duration.");
      setCallsState((previous) => [normalizeCall(saved), ...previous]);
      discardDialAttempt();
      notify("Call duration saved to Calls");
    } catch (error) {
      notify(error.message || "Could not save call duration. Please try again.", "error");
    } finally {
      setDialSaving(false);
    }
  }
  async function saveForm(e) {
    e.preventDefault();
    if (formSavingRef.current) return;
    const form = e.currentTarget;
    if (!form.dataset.creationRequestId) form.dataset.creationRequestId = crypto.randomUUID();
    const creationRequestId = form.dataset.creationRequestId;
    formSavingRef.current = true;
    setFormSaving(true);
    try {
      await saveFormOnce(form, creationRequestId);
    } catch (error) {
      notify(error.message || "Could not save. Please try again.", "error");
    } finally {
      formSavingRef.current = false;
      setFormSaving(false);
    }
  }
  async function saveFormOnce(form, creationRequestId) {
    const data = Object.fromEntries(new FormData(form));
    const todayStr = new Date().toISOString().split("T")[0];
    if (modal.type === "call") {
      const sanitizedNotes = getNoteText(data.notes);
      const callData = {
        name: data.name?.trim() || "Unknown",
        phone: data.phone?.trim() || "",
        direction: data.direction || "Outgoing",
        callStatus: data.callStatus || "Answered",
        duration: data.duration?.trim() || "01:30",
        service: data.service || "",
        assigned: ["Team Lead", "Sales Executive"].includes(role) ? userName : (data.assigned || userName),
        callDate: data.callDate || new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
        callTime: data.callTime || new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
        notes: sanitizedNotes,
        recordingStatus: data.recordingStatus || "Not recorded",
        callType: data.callType || "manual",
        leadId: modal.record?.customId || modal.record?.id || (data.leadId && data.leadId !== "custom" ? Number(data.leadId) : undefined),
      };

      const saved = await api.createCall(callData);
      if (!saved) {
        notify("Could not log call. Please try again.", "error");
        return;
      }
      setCallsState((prev) => [normalizeCall(saved), ...prev]);

      if (data.createAsLead === "on" || data.createAsLead === "true") {
        const selectedCourse = courses.find((course) => course.name === data.service);
        if (!selectedCourse) {
          notify("Call logged, but no active course was selected to create a lead.", "error");
          setModal(null);
          return;
        }
        const newLead = {
          name: callData.name,
          phone: callData.phone,
          service: selectedCourse.name,
          source: "Direct",
          status: "Contacted",
          priority: "Warm",
          assigned: callData.assigned,
          saleAmount: selectedCourse.fee,
          advanceAmount: 0,
          creationRequestId: `${creationRequestId}:call`,
          created: todayStr,
          notes: callData.notes ? [{ text: callData.notes, author: userName }] : [],
          activities: [
            { text: `Lead created from Call Log (${callData.callStatus})`, time: "Just now" },
          ],
        };
        let createdLead;
        try {
          createdLead = await api.createLead(newLead);
        } catch (error) {
          notify(`Call logged. ${error.message}`, "error");
          setModal(null);
          return;
        }
        if (createdLead) {
          setLeads((prev) => prev.some((item) => String(item.id) === String(createdLead.customId ?? createdLead.id))
            ? prev : [normalizeLead(createdLead), ...prev]);
        }
      }

      notify("Call logged successfully");
      setModal(null);
      return;
    }
    if (modal.type === "assignment") {
      if (!canAssignLead || !modal.record || !people.some((person) => person.name === data.assigned)) {
        notify("Choose an active Team Lead or Sales Executive.", "error");
        return;
      }
      const saved = await api.updateLead(modal.record.id, { assigned: data.assigned });
      if (!saved) { notify("Could not assign lead. Please try again.", "error"); return; }
      setLeads(leads.map((lead) => lead.id === modal.record.id ? normalizeLead(saved) : lead));
      setFollowups(followups.map((followup) => followup.leadId === saved.customId ? { ...followup, assigned: data.assigned } : followup));
      notify("Lead assigned");
      setModal(null);
      return;
    }
    if (modal.type === "lead") {
      if (modal.record ? !canEditLead(modal.record) : !canCreateLead) {
        notify("You do not have permission to save this lead.", "error");
        return;
      }
      for (const name of ["phone", "whatsapp"]) {
        const number = String(data[name] || "").trim();
        const countryCode = String(data[`${name}CountryCode`] || "").trim();
        if (!number && name === "whatsapp") {
          data[name] = "";
        } else if (!/^\+[1-9]\d{0,2}$/.test(countryCode) || !number.startsWith(countryCode) || !isPossiblePhoneNumber(number)) {
          notify(`Enter a valid ${name === "phone" ? "phone" : "WhatsApp"} number for the selected country.`, "error");
          return;
        }
        data[`${name}CountryCode`] = countryCode;
      }
      const saleAmount = Number(data.saleAmount),
        advanceAmount = Number(data.advanceAmount);
      const selectedCourse = courses.find((course) => course.name === data.service);
      if (!selectedCourse && !(modal.record && modal.record.service === data.service)) {
        notify("Select an interested course.", "error");
        return;
      }
      if (["Team Lead", "Sales Executive"].includes(role)) data.assigned = userName;
      if (!data.assigned) {
        notify("Select a Team Lead or Sales Executive", "error");
        return;
      }
      if (
        !Number.isFinite(saleAmount) ||
        saleAmount < 0 ||
        !Number.isFinite(advanceAmount) ||
        advanceAmount < 0 ||
        (saleAmount > 0 && advanceAmount > saleAmount)
      ) {
        notify("Enter valid amounts. If a sale amount is set, the advance cannot exceed it.", "error");
        return;
      }
      const noteText = String(data.initialNote || "").trim();
      const noteMode = data.noteMode;
      delete data.initialNote;
      delete data.noteMode;
      const savedNotes = Array.isArray(modal.record?.notes) ? [...modal.record.notes] : [];
      const latestNoteIndex = savedNotes.findLastIndex((note) => Boolean(getNoteText(note)));
      if (noteMode === "edit" && latestNoteIndex >= 0) {
        const previousNote = savedNotes[latestNoteIndex];
        if (noteText) {
          savedNotes[latestNoteIndex] = typeof previousNote === "string"
            ? noteText
            : { ...previousNote, text: noteText };
        } else {
          savedNotes.splice(latestNoteIndex, 1);
        }
      } else if (noteText) {
        savedNotes.push({ text: noteText, author: userName });
      }
      const lead = {
        ...modal.record,
        ...data,
        status: role === "Data Analytics Manager" && !modal.record ? "" : data.status,
        priority: role === "Data Analytics Manager" && !modal.record ? "" : data.priority,
        saleAmount,
        advanceAmount,
        ...(!modal.record ? { creationRequestId } : {}),
        id: modal.record?.id || Date.now(),
        created: modal.record?.created || todayStr,
        date: role === "Data Analytics Manager" && !modal.record ? "" : (data.date ?? modal.record?.date ?? todayStr),
        time: role === "Data Analytics Manager" && !modal.record ? "" : (data.time ?? modal.record?.time ?? "10:30"),
        notes: savedNotes,
        activities: modal.record?.activities || [
          { text: "Lead created for " + data.service, time: "Just now" },
          { text: "Assigned to " + data.assigned, time: "Just now" },
          ...(advanceAmount > 0
            ? [
                {
                  text: "Advance of " + money(advanceAmount) + " recorded",
                  time: "Just now",
                },
              ]
            : []),
        ],
      };
      if (modal.record) {
        const saved = await api.updateLead(lead.id, lead);
        if (!saved) { notify("Could not save lead. Please try again.", "error"); return; }
        setLeads(leads.map((l) => (l.id === lead.id ? normalizeLead(saved) : l)));
      } else {
        const saved = await api.createLead(lead);
        if (!saved) { notify("Could not add lead. Please try again.", "error"); return; }
        setLeads((prev) => prev.some((item) => String(item.id) === String(saved.customId ?? saved.id))
          ? prev : [normalizeLead(saved), ...prev]);
      }
      api.getFollowups().then((updatedFollowups) => {
        if (Array.isArray(updatedFollowups)) setFollowups(updatedFollowups.map(normalizeFollowup));
      });
      if (page === "dashboard") setDashboardReload((count) => count + 1);
      refreshLeaderboard();
      notify(modal.record ? "Lead updated" : "Lead added successfully");
    }
    if (modal.type === "followup") {
      const lead = leads.find((l) => String(l.id) === String(data.leadId)) || {};
      if (!lead.id || !canWorkRecord(lead) || (modal.record && !canWorkRecord(modal.record))) {
        notify("You can only schedule follow-ups for your assigned leads.", "error");
        return;
      }
      let currentLead = lead;
      if (modal.record && data.editLeadFields && canEditLead(lead)) {
        const saleAmount = Number(data.saleAmount),
          advanceAmount = Number(data.advanceAmount);
        const selectedCourse = courses.find((course) => course.name === data.service);
        if (!selectedCourse && lead.service !== data.service) {
          notify("Select an interested course.", "error");
          return;
        }
        if (
          !Number.isFinite(saleAmount) || saleAmount < 0 ||
          !Number.isFinite(advanceAmount) || advanceAmount < 0 ||
          (saleAmount > 0 && advanceAmount > saleAmount)
        ) {
          notify("Enter valid amounts. If a sale amount is set, the advance cannot exceed it.", "error");
          return;
        }
        const changes = {
          service: data.service,
          source: data.source,
          location: data.location,
          priority: data.priority,
          status: data.status,
          saleAmount,
          advanceAmount,
        };
        if (Object.keys(changes).some((key) => (changes[key] ?? "") !== (lead[key] ?? ""))) {
          const savedLead = await api.updateLead(lead.id, { ...lead, ...changes });
          if (!savedLead) { notify("Could not save lead details. Please try again.", "error"); return; }
          currentLead = normalizeLead(savedLead);
          setLeads((prev) => prev.map((l) => (l.id === lead.id ? currentLead : l)));
        }
      }
      const f = {
        leadId: Number(lead.customId ?? lead.id),
        name: lead.name,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        email: lead.email,
        location: currentLead.location,
        service: currentLead.service,
        source: currentLead.source,
        assigned: lead.assigned,
        priority: currentLead.priority,
        date: data.date,
        time: data.time,
        type: data.type,
        notes: data.notes,
        purpose: data.notes?.trim() || modal.record?.purpose || "Follow up with customer",
      };
      if (modal.record) {
        const saved = await api.updateFollowup(modal.record._id || modal.record.id, f);
        if (!saved) { notify("Could not save follow-up. Please try again.", "error"); return; }
        setFollowups((prev) => prev.map((item) => item._id === saved._id ? normalizeFollowup(saved) : item));
      } else {
        const saved = await api.createFollowup(f);
        if (!saved) { notify("Could not add follow-up. Please try again.", "error"); return; }
        setFollowups((prev) => [normalizeFollowup(saved), ...prev]);
      }
      refreshLeadSchedule(lead.id);
      notify(modal.record ? "Follow-up updated" : "Follow-up added");
    }
    if (modal.type === "user") {
      if (!canManageAccounts) { notify("You do not have permission to manage accounts.", "error"); return; }
      const u = {
        ...modal.record,
        ...data,
        id: modal.record?.id || Date.now(),
        status: modal.record?.status || "Active",
      };
      try {
        const saved = modal.record
          ? await api.updateUser(modal.record.id, u)
          : await api.createUser(u);
        const account = { ...saved, id: saved.id || saved.customId || saved._id };
        const nextUsers = modal.record
          ? users.map((x) => (x.id === u.id ? account : x))
          : [account, ...users];
        setUsers(nextUsers);
        setPeople(nextUsers.filter((account) => ["Sales Executive", "Team Lead"].includes(account.role) && account.status === "Active"));
        refreshLeaderboard();
        notify(modal.record ? "User updated" : "User added");
      } catch (error) {
        notify(error.message, "error");
        return;
      }
    }
    setModal(null);
  }
  const field = (label, name, type = "text", options, defaultValue) => (
    <label key={name}>
      {label}
      {options ? (
        <select
          name={name}
          defaultValue={defaultValue ?? modal?.record?.[name] ?? options[0]}
        >
          {options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : type === "textarea" ? (
        <textarea name={name} defaultValue={modal?.record?.[name] || ""} />
      ) : (
        <input
          name={name}
          type={type}
          required={["name", "phone", "date", "time"].includes(name)}
          defaultValue={defaultValue ?? modal?.record?.[name] ?? ""}
        />
      )}
    </label>
  );
  if (!hydrated) return <SessionLoading page={page} />;
  if (!authUser)
    return (
      <div className="auth-screen">
        <div className="auth-shell">
          <aside className="auth-story">
            <div className="auth-story-brand"><span className="auth-story-mark">T</span><span>Trackio <strong>CRM</strong></span></div>
            <div className="auth-story-copy">
              <span className="auth-eyebrow">YOUR SALES WORKSPACE</span>
              <h1>Make every conversation count.</h1>
              <p>Keep leads, follow-ups and sales progress together in one clear workspace.</p>
              <div className="auth-story-points">
                <span><Users size={18} /> Know every opportunity</span>
                <span><CalendarClock size={18} /> Stay ahead of follow-ups</span>
                <span><ChartNoAxesCombined size={18} /> See your progress clearly</span>
              </div>
            </div>
            <span className="auth-story-footer">TRACKIO LEADS · SALES WORKSPACE</span>
          </aside>
          <section className="auth-panel" aria-label="Account access">
            <div className="auth-panel-inner">
              <div className="auth-logo"><img src="/images/trackio-logo.png" alt="Trackio LEADS" /><span>CRM</span></div>
              <form className="auth-form" onSubmit={async (e) => {
                e.preventDefault();
                setAuthError("");
                const values = Object.fromEntries(new FormData(e.currentTarget));
                setAuthBusy(true);
                try {
                  const user = await api.login(values.email, values.password);
                  setDataLoading(true);
                  setDashboardSummary(null);
                  setAuthUser(user);
                  setRole(user.role);
                  navigate("dashboard");
                } catch (error) { setAuthError(error.message); }
                finally { setAuthBusy(false); }
              }}>
                <div className="auth-form-intro">
                  <span className="auth-eyebrow">WELCOME BACK</span>
                  <h2>Sign in to your workspace</h2>
                </div>
                <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
                <label>Password<div className="auth-password"><input name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div></label>
                {authError && <div className="auth-error" role="alert">{authError}</div>}
                <button className="primary auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Signing in…" : "Sign in"}<ArrowUpRight size={17} /></button>
                <p className="auth-help">Need an account? Ask your workspace administrator.</p>
              </form>
            </div>
          </section>
        </div>
      </div>
    );
  return (
    <div className={`app ${collapsed ? "is-collapsed" : ""}`}>
      <header className="navbar">
        <button
          className="mobile-menu icon-button"
          aria-label="Open navigation"
          onClick={() => setDrawer(!drawer)}
        >
          <Menu size={20} />
        </button>
        <a
          className="brand mobile-brand"
          href="/"
          aria-label="Trackio CRM"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
        >
          <img className="brand-full" src="/images/trackio-logo.png" alt="Trackio LEADS" />
        </a>
        <div className="global-search">
          <Search size={16} />
          <input
            aria-label="Global search"
            placeholder="Search anything…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <kbd>⌘ K</kbd>
          {search && (
            <div className="search-results">
              <div className="dropdown-title">Search results</div>
              {scopedLeads
                .filter((l) =>
                  (l.name + l.phone)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )
                .slice(0, 5)
                .map((l) => (
                  <button key={l.id} onClick={() => navigate("leads/" + l.id)}>
                    <UserAvatar name={l.name} />
                    <span>
                      {l.name}
                      <small>Lead · {l.phone}</small>
                    </span>
                    <ChevronRight size={13} />
                  </button>
                ))}
              {people
                .filter((p) =>
                  p.name.toLowerCase().includes(search.toLowerCase()),
                )
                .slice(0, 3)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setModal({ type: "employee", record: p });
                      setSearch("");
                    }}
                  >
                    <UserAvatar name={p.name} />
                    <span>
                      {p.name}
                      <small>{p.role}</small>
                    </span>
                  </button>
                ))}
              {!scopedLeads.some((l) =>
                (l.name + l.phone).toLowerCase().includes(search.toLowerCase()),
              ) &&
                !people.some((p) =>
                  p.name.toLowerCase().includes(search.toLowerCase()),
                ) && <EmptyState compact description="Try a different name or phone number." />}
            </div>
          )}
        </div>
        <div className="nav-actions">
          <button
            ref={notificationButtonRef}
            className="notification-button icon-button"
            aria-label="Notifications"
            aria-expanded={dropdown === "notifications"}
            onClick={async () => {
              const opening = dropdown !== "notifications";
              setDropdown(opening ? "notifications" : "");
              if (opening) {
                const items = await api.getNotifications();
                if (Array.isArray(items)) setUserNotifications(items);
              }
            }}
          >
            <Bell size={18} />
            {userNotifications.some((item) => !item.readAt) && <i />}
          </button>
        </div>
        {dropdown === "notifications" && (
          <div className="nav-dropdown notifications" ref={notificationPanelRef}>
            <div className="dropdown-title">
              Notifications
              {userNotifications.some((item) => !item.readAt) && (
                <button className="text-button" onClick={markAllRead}>Mark all read</button>
              )}
            </div>
            {userNotifications.length === 0 && <p className="notifications-empty">No notifications yet</p>}
            {userNotifications.map((item) => (
              <button
                key={item._id}
                onClick={() => openNotification(item)}
              >
                <span className={`notification-dot ${item.readAt ? "read" : ""}`} />
                <span>
                  {item.message}
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </header>
      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
      )}
      <aside className={`sidebar ${drawer ? "drawer-open" : ""}`}>
        <div className="sidebar-top">
          <a
            className="brand sidebar-brand"
            href="/"
            aria-label="Trackio CRM"
            onClick={(event) => {
              event.preventDefault();
              navigate("dashboard");
            }}
          >
            <img className="brand-full" src="/images/trackio-logo-white.png" alt="Trackio LEADS" />
          </a>
          <button
            className="sidebar-collapse"
            type="button"
            aria-label={drawer ? "Close navigation" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={drawer ? "Close navigation" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => {
              if (window.matchMedia("(max-width: 760px)").matches) setDrawer(false);
              else setCollapsed(!collapsed);
            }}
          >
            {collapsed && !drawer ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>
        <nav>
          {navGroups.map(([heading, items]) => {
            const visible = items.filter((x) => access[role].includes(x[0]));
            if (!visible.length) return null;
            return (
              <div className="nav-group" key={heading}>
                {heading === "REPORTS" ? (
                  <button
                    type="button"
                    className="nav-group-toggle"
                    aria-label="Reports"
                    aria-expanded={reportsOpen}
                    onClick={() => setReportsOpen((open) => !open)}
                  >
                    <FileChartColumn size={17} />
                    <span>REPORTS</span>
                    <ChevronDown size={14} className={reportsOpen ? "is-open" : ""} />
                  </button>
                ) : heading && <div className="nav-group-label">{heading}</div>}
                {(heading !== "REPORTS" || reportsOpen) && visible.map(([id, label, Icon]) => (
                  <a
                    key={id}
                    href={id === "dashboard" ? "/" : "/" + id}
                    title={label}
                    className={`nav-item ${page === id ? "active" : ""}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(id);
                    }}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                    {id === "leaderboard" && <i className="nav-new" />}
                  </a>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button
            ref={accountButtonRef}
            className="profile-button sidebar-profile-button"
            aria-expanded={dropdown === "profile"}
            onClick={() => setDropdown(dropdown === "profile" ? "" : "profile")}
          >
            <UserAvatar name={userName} />
            <span><strong>{userName}</strong><small>{role}</small></span>
            <ChevronDown size={13} />
          </button>
          {dropdown === "profile" && (
            <div className="nav-dropdown profile-dropdown sidebar-profile-dropdown" ref={accountPanelRef}>
              <strong>{userName}</strong>
              <small>{authUser.email}</small>
              <button onClick={() => { setModal({ type: "profile" }); setDropdown(""); }}>
                <UserRound size={15} /> My Profile
              </button>
              {access[role].includes("settings") && <button onClick={() => navigate("settings")}><Settings size={15} /> Settings</button>}
              <button onClick={() => { setModal({ type: "logout" }); setDropdown(""); }}>
                <LogOut size={15} /> Logout
              </button>
            </div>
          )}
          {/* <div className="sidebar-version">
            <span className="live-dot" />  <small>v1.0</small>
          </div> */}
        </div>
      </aside>
      <main
        className={`main${page === "dashboard" ? " dashboard-page" : ""}${["follow-ups", "calls", "customers", "staff", "users", "courses"].includes(page) ? " table-page" : ""}`}
      >
        {!allowed ? (
          <section className="card detail-card">
            <ShieldCheck />
            <h1>This screen isn’t available for {role}</h1>
            <p>Choose a permitted screen or switch your demo role.</p>
            <button onClick={() => navigate("dashboard")}>
              Go to dashboard
            </button>
          </section>
        ) : (
          <>
            {!detailId && (
              <PageHeader
                title={
                  page === "dashboard" ? (
                    <span className="dashboard-greeting">
                      <span className="greeting-prefix">{getGreeting()},</span>{" "}
                      
                      <span className="greeting-name">{userName.split(" ")[0]}</span>
                    </span>
                  ) : (
                    titles[page] || "Reports"
                  )
                }
                description={
                  page === "dashboard"
                    ? role === "HR"
                      ? "Here’s what’s happening with your people today."
                      : "Here’s what’s happening with your sales today."
                    : descriptions[page] ||
                      "Turn your data into clarity. Make every decision count."
                }
              >
                {page === "dashboard" ? (
                  canCreateLead && (
                      <button
                        className="primary"
                        disabled={dataLoading}
                        onClick={() => setModal({ type: "lead" })}
                      >
                        <Plus size={16} /> Add lead
                      </button>
                  )
                ) : ["leads", "my-leads", "pipeline"].includes(page) && canCreateLead ? (
                  <button
                    className="primary"
                    disabled={dataLoading}
                    onClick={() => setModal({ type: "lead" })}
                  >
                    <Plus size={16} /> Add lead
                  </button>
                ) : page === "calls" && !readOnly ? (
                  <button
                    className="primary"
                    disabled={dataLoading}
                    onClick={() => setModal({ type: "quick-dial" })}
                  >
                    <Phone size={16} /> Call number
                  </button>
                ) : page === "follow-ups" && !readOnly ? (
                  <button
                    className="primary"
                    onClick={() => setModal({ type: "followup" })}
                  >
                    <Plus size={16} /> Add follow-up
                  </button>
                ) : page === "users" && canManageAccounts ? (
                  <button
                    className="primary"
                    disabled={dataLoading}
                    onClick={() => setModal({ type: "user" })}
                  >
                    <Plus size={16} /> Add user
                  </button>
                ) : page === "courses" && canManageAccounts ? (
                  <button className="primary" onClick={() => setCourseEditor("new")}><Plus size={16} /> Add course</button>
                ) : page.includes("reports") ? (
                  <ExportMenu label="Export report" onExport={(format) => exportData(reportRows, page, format)} />
                ) : null}
              </PageHeader>
            )}
            {((dataLoading || (page === "dashboard" && dashboardLoading)) || (leadsRefreshing && scopedLeads.length === 0 && ["leads", "my-leads"].includes(page))) && !["settings", "users", "courses"].includes(page) ? (
              <WorkspaceSkeleton page={page} />
            ) : (
              <>
            {(page === "dashboard" || page.includes("reports")) && (
              <div
                className={`period-row ${page === "dashboard" ? "dashboard-period-row" : ""}`}
              >
                <DateRangeFilter value={period} onChange={setPeriod} includeLastMonth customStart={dashboardCustomStart} customEnd={dashboardCustomEnd} onCustomStartChange={setDashboardCustomStart} onCustomEndChange={setDashboardCustomEnd} />
              </div>
            )}
            {page === "dashboard" && (
              <Dashboard
                role={role}
                summary={dashboardSummary}
                leads={scopedLeads}
                people={leaderboardPeople}
                leaderboardLoadError={leaderboardLoadError}
                salespeopleCount={people.length}
                onAddSalesperson={canManageAccounts ? () => setModal({ type: "user", context: "leaderboard" }) : null}
                viewerName={userName}
                ownAccount={authUser}
                staff={users}
                followups={scopedFollowups}
                calls={callsState}
                allowedNames={scopedNames}
                navigate={navigate}
                period={period}
                customStart={dashboardCustomStart}
                customEnd={dashboardCustomEnd}
              />
            )}
            {["leads", "my-leads"].includes(page) && leadsError && scopedLeads.length === 0 ? (
              <section className="card detail-card" role="alert">
                <h2>Could not load leads</h2>
                <p>Please try loading this page again.</p>
                <button onClick={() => setLeadsReload((count) => count + 1)}>Retry</button>
              </section>
            ) : ["leads", "my-leads"].includes(page) &&
              (detailId ? (
                <LeadDetails
                  lead={detailLead}
                  onDialLead={role === "Super Admin" ? undefined : startDialLead}
                  openModal={setModal}
                  notify={notify}
                  updateLead={updateLead}
                  navigate={navigate}
                  readOnly={readOnly || !canEditLead(detailLead)}
                  canEditLead={canEditLead(detailLead)}
                  canDeleteLead={canDeleteLead}
                  canAssignLead={canAssignLead}
                />
              ) : (
                <LeadsPage
                  leads={
                    page === "my-leads"
                      ? scopedLeads.filter(
                          (l) =>
                            l.assigned === userName,
                        )
                      : scopedLeads
                  }
                  navigate={navigate}
                  openModal={setModal}
                  onDialLead={role === "Super Admin" ? undefined : startDialLead}
                  exportData={exportData}
                  readOnly={role === "Super Admin"}
                  canEditLead={canEditLead}
                  canDeleteLead={canDeleteLead}
                  canAssignLead={canAssignLead}
                />
              ))}
            {page === "follow-ups" && (
              <FollowupsPage
                followups={scopedFollowups}
                leads={scopedLeads}
                onDialLead={(record) => startDialLead(scopedLeads.find((lead) => String(lead.customId ?? lead.id) === String(record.leadId)) || { name: record.name, phone: record.phone, service: record.service })}
                onComplete={completeFollowup}
                onOutcome={setFollowupOutcome}
                onDelete={(followup) => setModal({ type: "delete-followup", record: followup })}
                openModal={setModal}
                navigate={navigate}
                notify={notify}
                exportData={exportData}
                readOnly={readOnly}
                canWorkRecord={canWorkRecord}
              />
            )}
            {page === "pipeline" && (
              <PipelinePage
                leads={scopedLeads}
                navigate={navigate}
                updateLead={updateLead}
                readOnly={readOnly}
                canEditLead={canEditLead}
              />
            )}
            {page === "calls" && (
              <CallsPage
                calls={callsState}
                leads={scopedLeads}
                staff={users}
                viewerName={userName}
                allowedNames={scopedNames}
                notify={notify}
                openModal={setModal}
                navigate={navigate}
                onDialLead={(record) => startDialLead(scopedLeads.find((lead) => String(lead.customId ?? lead.id) === String(record.leadId)) || { name: record.name, phone: record.phone, service: record.service })}
                readOnly={readOnly}
                canWorkRecord={canWorkRecord}
              />
            )}
            {page === "customers" && (
              <CustomersPage leads={scopedLeads} navigate={navigate} />
            )}
            {page === "leaderboard" && (
              <LeaderboardPage
                accounts={people}
                canManage={canManageAccounts}
                onAddPerson={() => setModal({ type: "user", context: "leaderboard" })}
                onUpdateAccount={updateLeaderboardAccount}
              />
            )}
            {page === "targets" && (
              <TargetsPage
                people={people}
                onUpdateAccount={updateLeaderboardAccount}
                canManage={canManageAccounts}
                onAddSalesperson={canManageAccounts ? () => setModal({ type: "user", context: "leaderboard" }) : null}
              />
            )}
            {page === "staff" && (
              <StaffPage
                people={users}
                leads={scopedLeads}
                calls={callsState}
                followups={scopedFollowups}
                openModal={setModal}
              />
            )}
            {(page === "performance" || page.includes("reports")) && (
              <AnalyticsPage
                page={page}
                people={
                  scopedNames
                    ? people.filter((p) => scopedNames.includes(p.name))
                    : people
                }
                leads={scopedLeads}
                followups={scopedFollowups}
                calls={callsState}
                period={period}
                onPeriodChange={setPeriod}
                exportData={exportData}
                customStart={dashboardCustomStart}
                customEnd={dashboardCustomEnd}
                onCustomStartChange={setDashboardCustomStart}
                onCustomEndChange={setDashboardCustomEnd}
              />
            )}
            {page === "users" && (
              <UsersPage
                users={users}
                loading={dataLoading}
                loadError={usersError}
                openModal={setModal}
                onStatusChange={changeUserStatus}
                canManage={canManageAccounts}
              />
            )}
            {page === "courses" && canManageAccounts && (
              <CoursesPage courses={courseCatalog} loading={dataLoading} loadError={coursesError} onRefresh={refreshCourses} onCourseSaved={(saved, removedId) => setCourseCatalog((items) => {
                if (removedId) return items.filter((item) => item._id !== removedId);
                return [...items.filter((item) => item._id !== saved._id), saved].sort((a, b) => a.name.localeCompare(b.name));
              })} notify={notify} editor={courseEditor} setEditor={setCourseEditor} />
            )}
            {page === "settings" && <SettingsPage notify={notify} />}
            {page === "tasks" && <TasksPage tasks={tasks} setTasks={setTasks} />}
              </>
            )}
          </>
        )}
      </main>
      {dialAttempt && (
        <Modal title={`Finish call: ${dialAttempt.name}`} onClose={dialSaving ? () => {} : discardDialAttempt}>
          <DialResultForm
            key={dialAttempt.startedAt}
            attempt={dialAttempt}
            saving={dialSaving}
            onStop={stopDialAttempt}
            onSave={saveDialDuration}
            onDiscard={discardDialAttempt}
          />
        </Modal>
      )}
      {modal && !["logout", "delete-lead", "delete-followup"].includes(modal.type) && (
        <Modal
          title={
            modal.type === "quick-dial"
              ? "Call a number"
              : modal.type === "call"
              ? modal.record
                ? `Log call: ${modal.record.name || modal.record.phone}`
                : "Log call"
              : modal.type === "lead"
              ? modal.record
                ? "Edit lead"
                : "Add a new lead"
              : modal.type === "assignment"
                ? "Assign lead"
              : modal.type === "followup"
                ? modal.record
                  ? "Edit follow-up"
                  : "Add follow-up"
                : modal.type === "user"
                  ? modal.record
                    ? "Edit user"
                    : "Add user"
                  : modal.type === "profile"
                    ? "My profile"
                    : "Employee information"
          }
          onClose={() => setModal(null)}
        >
          {["lead", "assignment", "followup", "user", "call"].includes(modal.type) ? (
            <form className={modal.type === "user" ? "account-form" : undefined} onSubmit={saveForm}>
              {modal.type === "user" && <div className="account-form-intro"><strong>{modal.record ? "Update account" : "Create a user account"}</strong><span>{modal.record ? "Edit the user’s details, role and access." : "Choose a role and temporary password. Share the sign-in details with the user."}</span></div>}
              <div className="form-grid">
                {modal.type === "assignment" && (
                  <label>
                    Assign {modal.record?.name} to
                    <select name="assigned" required defaultValue={modal.record?.assigned || ""}>
                      <option value="" disabled>Select a team member</option>
                      {people.map((person) => (
                        <option key={person.id} value={person.name}>{person.name} · {person.role}</option>
                      ))}
                    </select>
                  </label>
                )}
                {modal.type === "lead" && (
                  <>
                    {field("Customer name", "name")}
                    <LeadPhoneField label="Phone number" name="phone" value={modal.record?.phone} required />
                    <LeadPhoneField label="WhatsApp number" name="whatsapp" value={modal.record?.whatsapp} />
                    {field("Email", "email", "email")}
                    {field("Location", "location")}
                    <div className="course-field">
                      <span>Interested course</span>
                      <CourseCombobox
                        key={modal.record?.id || "new-lead"}
                        courses={modal.record?.service && !courses.some((course) => course.name === modal.record.service)
                          ? [...courses, { name: modal.record.service, fee: modal.record.saleAmount, status: "Inactive" }]
                          : courses}
                        defaultValue={modal.record?.service || ""}
                      />
                      {coursesError && <small className="field-hint" role="alert">Could not load courses. <button type="button" onClick={() => refreshCourses().catch((error) => notify(error.message, "error"))}>Retry</button></small>}
                      {!coursesError && courses.length === 0 && <small className="field-hint">No active courses available. Ask an administrator to add one.</small>}
                    </div>
                    {field("Lead source", "source", "text", modal.record?.source && !sources.includes(modal.record.source) ? [...sources, modal.record.source] : sources, modal.record?.source || "Facebook")}
                    {(role !== "Data Analytics Manager" || modal.record) && (
                      <label>
                        Priority
                        <select name="priority" defaultValue={modal.record?.priority ?? "Cool"}>
                          <option value="">No priority</option>
                          {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                          {modal.record?.priority && !priorities.includes(modal.record.priority) && (
                            <option value={modal.record.priority}>{modal.record.priority}</option>
                          )}
                        </select>
                      </label>
                    )}
                    {!["Team Lead", "Sales Executive"].includes(role) && (
                      <label>
                        Assign to Team Lead or Sales Executive
                        <select
                          name="assigned"
                          required
                          defaultValue={
                            modal.record?.assigned ||
                            (assignmentNames?.length === 1 ? assignmentNames[0] : "")
                          }
                        >
                          <option value="" disabled>
                            Select a team member
                          </option>
                          {modal.record?.assigned && !people.some((person) => person.name === modal.record.assigned) && (
                            <option value={modal.record.assigned}>{modal.record.assigned} (current owner)</option>
                          )}
                          {people
                            .filter(
                              (p) => !assignmentNames || assignmentNames.includes(p.name),
                            )
                            .map((p) => (
                              <option key={p.id} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    {(role !== "Data Analytics Manager" || modal.record) && (
                      <label>
                        Status
                        <select name="status" defaultValue={modal.record?.status ?? ""}>
                          <option value="">No status</option>
                          {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                          {modal.record?.status && !statuses.includes(modal.record.status) && (
                            <option value={modal.record.status}>{modal.record.status}</option>
                          )}
                        </select>
                      </label>
                    )}
                    {(role !== "Data Analytics Manager" || modal.record) && (
                      <>
                        <label>
                          Next follow-up
                          <input name="date" type="date" defaultValue={modal.record?.date ?? todayStr} />
                        </label>
                        <label>
                          Follow-up time
                          <input name="time" type="time" defaultValue={modal.record?.time ?? "10:30"} />
                        </label>
                      </>
                    )}
                    <label>
                      Sale amount (₹)
                      <input
                        name="saleAmount"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={modal.record?.saleAmount ?? ""}
                      />
                      <small className="field-hint">
                        Optional. Enter the agreed amount when known.
                      </small>
                    </label>
                    <label>
                      Advance amount (₹)
                      <input
                        name="advanceAmount"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={modal.record?.advanceAmount ?? ""}
                      />
                    </label>
                    <LeadNoteField key={modal.record?.id || "new-lead"} notes={modal.record?.notes} />
                  </>
                )}
                {modal.type === "followup" && (
                  <>
                    {modal.record ? (
                      <label>
                        Customer
                        <input type="hidden" name="leadId" value={modal.record.leadId || ""} />
                        <span className="lead-view-value">
                          {modal.record.name || "Unknown"} · {modal.record.phone || "No phone"}
                        </span>
                      </label>
                    ) : (
                      <label>
                        Customer
                        <select
                          name="leadId"
                          defaultValue={
                            modal.lead?.id ||
                            scopedLeads.find((lead) => canWorkRecord(lead))?.id
                          }
                        >
                          {scopedLeads.filter((lead) => canWorkRecord(lead)).map((l) => (
                            <option value={l.id} key={l.id}>
                              {l.name} · {l.phone || "No phone"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {field("Follow-up type", "type", "text", [
                      "Call",
                      "WhatsApp",
                      "Meeting",
                      "Email",
                      "Other",
                    ])}
                    {field(
                      "Date",
                      "date",
                      "date",
                      null,
                      modal.record?.date || todayStr,
                    )}
                    {field(
                      "Time",
                      "time",
                      "time",
                      null,
                      modal.record?.time || "10:30",
                    )}
                    {modal.record && (() => {
                      const editLead = leads.find((l) => String(l.id) === String(modal.record.leadId) || String(l.customId) === String(modal.record.leadId));
                      if (!editLead || !canEditLead(editLead)) return null;
                      return (
                        <>
                          <input type="hidden" name="editLeadFields" value="1" />
                          <div className="course-field">
                            <span>Interested course</span>
                            <CourseCombobox
                              key={"followup-course-" + editLead.id}
                              courses={editLead.service && !courses.some((course) => course.name === editLead.service)
                                ? [...courses, { name: editLead.service, fee: editLead.saleAmount, status: "Inactive" }]
                                : courses}
                              defaultValue={editLead.service || ""}
                            />
                            {coursesError && <small className="field-hint" role="alert">Could not load courses.</small>}
                          </div>
                          {field("Lead source", "source", "text", editLead.source && !sources.includes(editLead.source) ? [...sources, editLead.source] : sources, editLead.source || "Facebook")}
                          {field("Location", "location", "text", null, editLead.location || "")}
                          <label>
                            Priority
                            <select name="priority" defaultValue={editLead.priority ?? ""}>
                              <option value="">No priority</option>
                              {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                              {editLead.priority && !priorities.includes(editLead.priority) && (
                                <option value={editLead.priority}>{editLead.priority}</option>
                              )}
                            </select>
                          </label>
                          <label>
                            Status
                            <select name="status" defaultValue={editLead.status ?? ""}>
                              <option value="">No status</option>
                              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                              {editLead.status && !statuses.includes(editLead.status) && (
                                <option value={editLead.status}>{editLead.status}</option>
                              )}
                            </select>
                          </label>
                          <label>
                            Sale amount (₹)
                            <input name="saleAmount" type="number" min="0" step="1" defaultValue={editLead.saleAmount ?? ""} />
                          </label>
                          <label>
                            Advance amount (₹)
                            <input name="advanceAmount" type="number" min="0" step="1" defaultValue={editLead.advanceAmount ?? ""} />
                          </label>
                        </>
                      );
                    })()}
                    {field("Notes / purpose", "notes", "textarea")}
                  </>
                )}
                {modal.type === "call" && (
                  <CallModalFields
                    modal={modal}
                    scopedLeads={scopedLeads}
                    people={people}
                    assignmentNames={assignmentNames}
                    role={role}
                    userName={userName}
                    authUser={authUser}
                    courses={courses}
                    todayStr={todayStr}
                    notify={notify}
                    setCallsState={setCallsState}
                    setLeads={setLeads}
                    onClose={() => setModal(null)}
                  />
                )}
                {modal.type === "user" && (
                  <>
                    {field("Name", "name")}
                    {field("Email", "email", "email")}
                    <label>{modal.record ? "New password (optional)" : "Temporary password"}<input name="password" type="password" minLength="8" required={!modal.record} autoComplete="new-password" /></label>
                    {field("Phone", "phone", "tel")}
                    {field("Role", "role", "text", modal.context === "leaderboard" ? ["Sales Executive", "Team Lead"] : modal.record?.role && !roles.includes(modal.record.role) ? [...roles, modal.record.role] : roles)}
                    {modal.context === "leaderboard" && (
                      <label>
                        Monthly target (₹)
                        <input name="target" type="number" min="1" step="1" defaultValue="500000" required />
                      </label>
                    )}
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setModal(null)}>
                  Cancel
                </button>
                <button className="primary" type="submit" disabled={formSaving}>
                  {formSaving ? "Saving…" : modal.type === "assignment"
                    ? "Assign lead"
                    : modal.type === "followup"
                    ? "Save follow-up"
                    : modal.type === "call"
                    ? "Save call log"
                    : modal.type === "user"
                      ? modal.record ? "Save changes" : "Create user"
                      : modal.record ? "Save changes" : "Save lead"}
                  <Check size={15} />
                </button>
              </div>
            </form>
          ) : modal.type === "quick-dial" ? (
              <form className="dial-result-form" onSubmit={(event) => {
                event.preventDefault();
                const values = Object.fromEntries(new FormData(event.currentTarget));
                setModal(null);
                startDialLead({ name: String(values.name || "").trim(), phone: String(values.phone || "").trim() });
              }}>
                <p className="field-hint">Call now, then confirm the duration when you return. You can save a call without adding a lead.</p>
                <label>Phone number<input name="phone" type="tel" required autoFocus /></label>
                <label>Name (optional)<input name="name" type="text" /></label>
                <div className="form-actions"><button type="button" onClick={() => setModal(null)}>Cancel</button><button className="primary" type="submit">Open dialer</button></div>
              </form>
            ) : modal.type === "profile" ? (
            <ProfileEditor
              user={authUser}
              onCancel={() => setModal(null)}
              onSaved={(saved) => {
                setAuthUser(saved);
                setModal(null);
                notify("Profile updated");
              }}
            />
          ) : (
            <div className="profile-detail">
              <UserAvatar name={modal.record?.name || userName} size="large" />
              <h2>{modal.record?.name || userName}</h2>
              <p>{modal.record?.role || role} · Entrain workspace</p>
              <p>{modal.record?.email || "Email not available"}</p>
              <p>{modal.record?.phone || "Phone not available"}</p>
              <StatusBadge status={modal.record?.status || "Active"} />
              {modal.record && (
                <p>Sales: {money(modal.record.sales)} · Conversions: {modal.record.conversions}</p>
              )}
            </div>
          )}
        </Modal>
      )}
      {modal?.type === "logout" && (
        <ConfirmDialog
          title="Log out of workspace?"
          onClose={() => setModal(null)}
          onConfirm={() => {
            setModal(null);
            api.logout();
            setAuthUser(null);
            setLeads([]);
            setFollowups([]);
            setCallsState([]);
            setTasks([]);
            setUsers([]);
            setCourseCatalog([]);
            setPeople([]);
            setLeaderboardPeople([]);
            setLeaderboardLoadError(false);
            setDataLoading(true);
          }}
        />
      )}
      {modal?.type === "delete-lead" && (
        <ConfirmDialog
          title={`Delete ${modal.record?.name}?`}
          message="This will permanently remove the lead and its follow-ups."
          confirmLabel="Delete lead"
          destructive
          onClose={() => setModal(null)}
          onConfirm={() => deleteLead(modal.record)}
        />
      )}
      {modal?.type === "delete-followup" && (
        <ConfirmDialog
          title={`Delete follow-up for ${modal.record?.name}?`}
          message="This follow-up will be permanently removed."
          confirmLabel="Delete follow-up"
          destructive
          onClose={() => setModal(null)}
          onConfirm={() => deleteFollowup(modal.record)}
        />
      )}
      {toast && (
        <div key={toast.id} className={`toast toast-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
          {toast.type === "error" ? <CircleAlert size={17} /> : <Check size={17} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
