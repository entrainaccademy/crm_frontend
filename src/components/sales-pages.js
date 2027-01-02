"use client";
import { useState } from "react";
import {
  Plus,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Phone,
  ArrowLeft,
  Mail,
  MapPin,
  CalendarClock,
  ArrowUpRight,
  Play,
  Check,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  DataTable,
  SearchInput,
  ExportMenu,
  HeaderActionPortal,
  MultiFilterDropdown,
  StatusBadge,
  UserAvatar,
  ActivityTimeline,
  StatCard,
  EmptyState,
} from "./ui";
import { statuses, sources, priorities, closedStatuses, calls, money, getNoteText, isCallToday } from "@/lib/data";
import { AudioPlayer } from "./AudioPlayer";
import CallNotePresets from "./CallNotePresets";
const followupAssigneePalette = [
  ["#f8f5ff", "#f0eafd", "#9a82cc"],
  ["#f3f8ff", "#e9f2ff", "#6b9ed0"],
  ["#fff7f1", "#ffede0", "#d99a70"],
  ["#f1faf5", "#e3f4ea", "#6aaf88"],
  ["#fff5f7", "#fde9ef", "#d68ca4"],
  ["#fffbee", "#fff4d8", "#c8aa5b"],
  ["#f0fafb", "#e1f4f6", "#6bb4be"],
  ["#f5f7fa", "#e8edf3", "#879eb5"],
];
const followupAssigneeColor = (index) => {
  if (index < followupAssigneePalette.length) return followupAssigneePalette[index];
  const hue = Math.round((index * 137.5) % 360);
  return [`hsl(${hue} 55% 96%)`, `hsl(${hue} 55% 91%)`, `hsl(${hue} 40% 58%)`];
};
const PAGE_SIZE = 10;

function formatLeadCreated(lead) {
  const dateStr = String(lead.created || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  const dateLabel = match ? `${match[3]}-${match[2]}-${match[1]}` : dateStr || "—";
  const createdAt = lead.createdAt ? new Date(lead.createdAt) : null;
  const timeLabel = createdAt && !Number.isNaN(createdAt.getTime())
    ? createdAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    : "";
  return { dateLabel, timeLabel };
}

function callDateKey(call) {
  const label = String(call.callDate || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(label)) return label;
  const date = label === "Today" || label === "Yesterday" ? new Date() : new Date(label || call.startedAt || call.createdAt || "");
  if (label === "Yesterday") date.setDate(date.getDate() - 1);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function TableNotes({ notes }) {
  const text = getNoteText(notes);
  return text ? <span className="table-notes">{text}</span> : <span className="muted">—</span>;
}

function whatsappNumberFor(lead) {
  const digits = String(lead.whatsapp || lead.phone || "").replace(/\D/g, "");
  return digits.length === 10 ? "91" + digits : digits;
}

export function LeadsPage({ leads, navigate, openModal, onDialLead, exportData, readOnly = false, canEditLead = () => true, canDeleteLead = false, canAssignLead = false }) {
  const [search, setSearch] = useState(""),
    [leadTab, setLeadTab] = useState("all"),
    [filters, setFilters] = useState(false),
    [status, setStatus] = useState([]),
    [source, setSource] = useState([]),
    [assigned, setAssigned] = useState([]),
    [priority, setPriority] = useState([]),
    [service, setService] = useState([]),
    [dateFrom, setDateFrom] = useState(""),
    [dateTo, setDateTo] = useState(""),
    [page, setPage] = useState(1);
  const culinaryCount = leads.filter((lead) => lead.externalEnquiryKeys?.some((key) => key.startsWith("culinary:"))).length;
  const rows = leads.filter(
    (l) =>
      (leadTab === "all" || l.externalEnquiryKeys?.some((key) => key.startsWith("culinary:"))) &&
      (l.name + l.phone).toLowerCase().includes(search.toLowerCase()) &&
      (!status.length || status.includes(l.status || "No status")) &&
      (!source.length || source.includes(l.source)) &&
      (!assigned.length || assigned.includes(l.assigned)) &&
      (!priority.length || priority.includes(l.priority || "No priority")) &&
      (!service.length || service.includes(l.service)) &&
      (!dateFrom || l.created >= dateFrom) &&
      (!dateTo || l.created <= dateTo),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  const callLead = (event, lead) => {
    event.stopPropagation();
    if (onDialLead) onDialLead(lead);
    else openModal({ type: "call", record: lead });
  };
  return (
    <section className="card leads-table-card">
      <div className="tabs leads-source-tabs" role="tablist" aria-label="Lead views">
        {[["all", "All leads", leads.length], ["culinary", "Culinary enquiries", culinaryCount]].map(([key, label, count]) => (
          <button key={key} type="button" role="tab" aria-selected={leadTab === key} className={leadTab === key ? "active" : ""}
            onClick={() => { setLeadTab(key); setPage(1); }}>
            {label} <span className="followup-tab-count">{count}</span>
          </button>
        ))}
      </div>
      <div className="table-toolbar">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name or phone number…"
        />
        <div className="toolbar-right">
          <button onClick={() => setFilters(!filters)}>
            <SlidersHorizontal size={15} /> Filters
          </button>
        </div>
      </div>
      <HeaderActionPortal>
        <ExportMenu onExport={(format) => exportData(rows, leadTab === "culinary" ? "culinary-enquiries" : "leads", format)} />
      </HeaderActionPortal>
      {filters && (
        <div className="filter-row">
          {[
            [status, setStatus, [...new Set(["No status", ...statuses, ...leads.map((lead) => lead.status).filter(Boolean)])], "Status"],
            [
              assigned,
              setAssigned,
              [...new Set(leads.map((l) => l.assigned).filter(Boolean))],
              "Salesperson",
            ],
            [source, setSource, [...new Set([...sources, ...leads.map((lead) => lead.source).filter(Boolean)])], "Source"],
            [priority, setPriority, [...new Set(["No priority", ...priorities, ...leads.map((lead) => lead.priority).filter(Boolean)])], "Priority"],
            [
              service,
              setService,
              [...new Set(leads.map((l) => l.service).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
              "Course",
            ],
          ].map(([v, s, o, l]) => (
            <MultiFilterDropdown
              key={l}
              value={v}
              onChange={(x) => {
                s(x);
                setPage(1);
              }}
              options={o}
              label={l}
              allLabel={l === "Status" ? "All statuses" : undefined}
            />
          ))}
          <div className="lead-date-range" role="group" aria-label="Created date range">
            <span>Created</span>
            <label>
              From
              <input
                type="date"
                aria-label="Created from date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              To
              <input
                type="date"
                aria-label="Created to date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
        </div>
      )}
      <DataTable
        rows={rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
        emptyTitle={leadTab === "culinary" && culinaryCount === 0 ? "No culinary enquiries in CRM yet" : undefined}
        emptyDescription={leadTab === "culinary" && culinaryCount === 0 ? "The sheet sync must be connected before enquiries appear here." : undefined}
        rowClassName={(lead) => `lead-status-row lead-status-${(lead.status || "no-status").toLowerCase().replaceAll(" ", "-")}`}
        onRow={(lead) => {
          if (canEditLead(lead)) {
            openModal({ type: "lead", record: lead });
          } else {
            navigate("leads/" + lead.id);
          }
        }}
        columns={[
          {
            key: "name",
            label: "Customer",
            render: (r) => (
              <div className="person-cell">
                <UserAvatar name={r.name} index={r.id} />
                <div>
                  <strong>{r.name}</strong>
                  <small>{r.location ? String(r.location).split(",")[0] : "Location not set"}</small>
                </div>
              </div>
            ),
          },
          {
            key: "phone",
            label: "Phone",
            render: (r) => {
              const cleanPhone = String(r.phone || "").replace(/[^\d+]/g, "");
              const whatsappNumber = whatsappNumberFor(r);
              return (
                <div className="lead-phone-cell">
                  {r.phone ? (
                    <a
                      className="lead-phone-call"
                      href={`tel:${cleanPhone}`}
                      title={`Call ${r.phone} in mobile dialer`}
                      aria-label={`Call ${r.name || r.phone}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (onDialLead) {
                          event.preventDefault();
                          onDialLead(r);
                        }
                      }}
                    >
                      <Phone size={14} aria-hidden="true" />
                      <span>{r.phone}</span>
                    </a>
                  ) : "—"}
                  {!readOnly && whatsappNumber && (
                    <button
                      className="lead-phone-whatsapp"
                      aria-label={`WhatsApp ${r.name}`}
                      title="Open WhatsApp chat"
                      onClick={(event) => {
                        event.stopPropagation();
                        window.open("https://wa.me/" + whatsappNumber, "_blank", "noopener,noreferrer");
                      }}
                    >
                      <img src="/images/whatsapp-glyph.svg" width="18" height="18" alt="" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            },
          },
          { key: "source", label: "Source" },
          { key: "service", label: "Course" },
          { key: "assigned", label: "Assigned to" },
          {
            key: "status",
            label: "Lead status",
            render: (r) => <StatusBadge status={r.status} />,
          },
          {
            key: "created",
            label: "Date",
            render: (r) => {
              const { dateLabel, timeLabel } = formatLeadCreated(r);
              return (
                <div>
                  <strong>{dateLabel}</strong>
                  {timeLabel && <small>{timeLabel}</small>}
                </div>
              );
            },
          },
          { key: "date", label: "Follow-up date", render: (r) => r.date || "Not scheduled" },
          { key: "notes", label: "Notes", render: (r) => <TableNotes notes={r.notes} /> },
          !readOnly && {
            key: "contact",
            label: "Contact",
            render: (r) => (
              <div className="row-actions">
                <button className="lead-action-icon" aria-label={`Call ${r.name}`} title="Call & log" onClick={(event) => callLead(event, r)}><Phone size={16} aria-hidden="true" /></button>
              </div>
            ),
          },
          {
            key: "saleAmount",
            label: "Sale amount",
            render: (r) => money(r.saleAmount ?? 0),
          },
          {
            key: "advanceAmount",
            label: "Advance amount",
            render: (r) => money(r.advanceAmount ?? 0),
          },
          (!readOnly || canAssignLead || canDeleteLead) && {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <div className="row-actions">
                {canEditLead(r) && <button className="lead-action-icon" aria-label={`Edit ${r.name}`} title="Edit lead" onClick={(event) => {
                  event.stopPropagation();
                  openModal({ type: "lead", record: r });
                }}><Pencil size={16} aria-hidden="true" /></button>}
                {!canEditLead(r) && canAssignLead && <button onClick={(event) => {
                  event.stopPropagation();
                  openModal({ type: "assignment", record: r });
                }}>Assign</button>}
                {canDeleteLead && <button className="danger-button lead-action-icon" aria-label={`Delete ${r.name}`} title="Delete lead" onClick={(event) => {
                  event.stopPropagation();
                  openModal({ type: "delete-lead", record: r });
                }}><Trash2 size={16} aria-hidden="true" /></button>}
              </div>
            ),
          },
        ].filter(Boolean)}
      />
      <div className="pagination">
        <span>
          Showing {rows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
          {Math.min(currentPage * PAGE_SIZE, rows.length)} of {rows.length} leads
        </span>
        <div>
          <button
            disabled={currentPage === 1}
            aria-label="Previous page"
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <span>
            {currentPage} / {Math.max(1, Math.ceil(rows.length / PAGE_SIZE))}
          </span>
          <button
            aria-label="Next page"
            disabled={currentPage * PAGE_SIZE >= rows.length}
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
export function LeadDetails({ lead, openModal, onDialLead, notify, updateLead, navigate, readOnly = false, canEditLead = false, canDeleteLead = false, canAssignLead = false }) {
  const [note, setNote] = useState("");
  if (!lead) return <EmptyState title="Lead not found" />;

  const saleAmount = Number(lead.saleAmount) || 0;
  const advanceAmount = Number(lead.advanceAmount) || 0;
  const whatsapp = String(lead.whatsapp || "").replace(/\D/g, "");
  const phone = String(lead.phone || "").replace(/\D/g, "");
  const extraDetails = [
    ["Email", lead.email],
    ["Location", lead.location],
    ["Priority", lead.priority],
    ["WhatsApp", whatsapp && whatsapp !== phone ? lead.whatsapp : ""],
    ["Created", [formatLeadCreated(lead).dateLabel, formatLeadCreated(lead).timeLabel].filter(Boolean).join(" · ")],
    ["Sale amount", saleAmount > 0 ? money(saleAmount) : ""],
    ["Advance paid", advanceAmount > 0 ? money(advanceAmount) : ""],
    ["Balance due", saleAmount > advanceAmount ? money(saleAmount - advanceAmount) : ""],
  ].filter(([, value]) => value);

  return (
    <div className="lead-detail-page">
      <button className="text-button back-button" onClick={() => navigate("leads")}>
        <ArrowLeft size={15} /> Back to leads
      </button>
      <section className="card lead-record-card">
        <div className="table-toolbar lead-record-toolbar">
          <div className="lead-record-title">
            <UserAvatar name={lead.name} />
            <div><h1>{lead.name}</h1><span>Lead details</span></div>
          </div>
          <div className="lead-record-actions">
            {!readOnly && <>
              <button onClick={() => onDialLead ? onDialLead(lead) : openModal({ type: "call", record: lead })}><Phone size={15} /> Call</button>
              <button onClick={() => {
                const num = whatsappNumberFor(lead);
                if (num) window.open("https://wa.me/" + num, "_blank");
                else notify("No phone number found for WhatsApp.", "error");
              }}><img src="/images/whatsapp-glyph.svg" width="18" height="18" alt="" aria-hidden="true" /> WhatsApp</button>
              <button className="primary" onClick={() => openModal({ type: "followup", lead })}>
                <Plus size={15} /> Follow-up
              </button>
            </>}
            {(canAssignLead || canEditLead || canDeleteLead) && (
              <details className="lead-more-actions">
                <summary>More actions</summary>
                <div>
                  {canAssignLead && <button onClick={() => openModal({ type: "assignment", record: lead })}>Assign lead</button>}
                  {canEditLead && <button onClick={() => openModal({ type: "lead", record: lead })}>Edit lead</button>}
                  {canDeleteLead && <button className="danger-button" onClick={() => openModal({ type: "delete-lead", record: lead })}>Delete lead</button>}
                </div>
              </details>
            )}
          </div>
        </div>
        <div className="form-grid lead-view-grid">
          <label>Phone number<span className="lead-view-value">{lead.phone ? <a href={"tel:" + String(lead.phone).replace(/[^\d+]/g, "")} onClick={(event) => { if (onDialLead) { event.preventDefault(); onDialLead(lead); } }}>{lead.phone}</a> : "—"}</span></label>
          <label>Interested course<span className="lead-view-value">{lead.service || "—"}</span></label>
          <label>Lead source<span className="lead-view-value">{lead.source || "—"}</span></label>
          <label>Assigned to<span className="lead-view-value">{lead.assigned || "—"}</span></label>
          <label>Status<span className="lead-view-value"><StatusBadge status={lead.status} /></span></label>
          <label>Next follow-up<span className="lead-view-value">{lead.date ? lead.date + (lead.time ? " · " + lead.time : "") : "Not scheduled"}</span></label>
        </div>
        <div className="lead-record-notes">
          <h2>Notes</h2>
          {lead.notes?.length ? lead.notes.map((n, i) => (
            <div className="note" key={i}>{typeof n === "string" ? n : n.text}</div>
          )) : <p className="muted">No notes yet.</p>}
          {!readOnly && <form onSubmit={async (e) => {
            e.preventDefault();
            if (note.trim()) {
              const saved = await updateLead({
                ...lead,
                notes: [...(lead.notes || []), { text: note, author: "User" }],
                activities: [...(lead.activities || []), { text: "Note added: " + note, time: "Just now" }],
              });
              if (saved) setNote("");
            }
          }}>
            <textarea aria-label="Add note" placeholder="Add a note…" value={note} onChange={(e) => setNote(e.target.value)} required />
            <CallNotePresets notes={note} onChange={setNote} />
            <button className="primary" type="submit">Add note</button>
          </form>}
        </div>
        {(extraDetails.length > 0 || lead.activities?.length > 0 || lead.statusAudit?.length > 0) && (
          <div className="lead-record-disclosures">
            {extraDetails.length > 0 && <details>
              <summary>More details</summary>
              <dl>{extraDetails.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
            </details>}
            {lead.activities?.length > 0 && <details>
              <summary>Activity history ({lead.activities.length})</summary>
              <ActivityTimeline items={lead.activities} />
            </details>}
            {lead.statusAudit?.length > 0 && <details>
              <summary>Status history ({lead.statusAudit.length})</summary>
              {[...lead.statusAudit].reverse().map((entry) => (
                <p key={entry._id || entry.occurredAt} className="muted">
                  {entry.fromStatus || "No status"} → {entry.toStatus} · {entry.actorName} · {entry.source === "provider" ? "Provider verified" : "Manual update"} · {new Date(entry.occurredAt).toLocaleString()}
                </p>
              ))}
            </details>}
          </div>
        )}
      </section>
    </div>
  );
}
export function FollowupsPage({
  followups = [],
  leads = [],
  onComplete,
  onOutcome,
  onDelete,
  openModal,
  onDialLead,
  navigate,
  notify,
  exportData,
  readOnly = false,
  canWorkRecord = () => true,
}) {
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [assigned, setAssigned] = useState([]);
  const [courseFilter, setCourseFilter] = useState([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState(null);
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const followupStatus = (followup) =>
    ["Lost", "Converted", "Sale"].includes(followup.status) ? followup.status :
    followup.completed ? "Completed" : followup.date && followup.date < todayStr ? "Overdue" : "Scheduled";
  const leadNotes = new Map(leads.map((lead) => [
    String(lead.customId ?? lead.id),
    getNoteText([...(lead.notes || [])].reverse().find((note) => getNoteText(note))),
  ]));
  const leadNoteFor = (followup) => leadNotes.get(String(followup.leadId)) || "";
  const query = search.trim().toLowerCase();
  const counts = Object.fromEntries(["All", "Today", "Upcoming", "Overdue", "Completed", "Lost", "Converted", "Sale"].map((name) =>
    [name, followups.filter((f) => name === "All" || followupStatus(f) === name ||
      (name === "Today" && followupStatus(f) === "Scheduled" && (!f.date || f.date === todayStr)) ||
      (name === "Upcoming" && followupStatus(f) === "Scheduled" && f.date > todayStr)).length]));
  const rows = followups.filter((f) =>
    (tab === "All"
      ? true
      : tab === "Today"
        ? followupStatus(f) === "Scheduled" && (f.date === todayStr || !f.date)
        : tab === "Upcoming"
          ? followupStatus(f) === "Scheduled" && f.date > todayStr
          : followupStatus(f) === tab) &&
    (!query || [f.name, f.phone, f.purpose, getNoteText(f.notes), leadNoteFor(f)]
      .some((value) => String(value || "").toLowerCase().includes(query))) &&
    (!assigned.length || assigned.includes(f.assigned || "Unassigned")) &&
    (!courseFilter.length || courseFilter.includes(f.service)) &&
    (!dateFrom || (f.date && f.date >= dateFrom)) &&
    (!dateTo || (f.date && f.date <= dateTo)),
  );
  const assigneeColors = new Map(
    [...new Set(followups.map((followup) => followup.assigned).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .map((name, index) => [name, followupAssigneeColor(index)]),
  );
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const assigneeOptions = [
    ...new Set(followups.map((followup) => followup.assigned).filter(Boolean)),
    ...(followups.some((followup) => !followup.assigned) ? ["Unassigned"] : []),
  ].sort((a, b) => a.localeCompare(b));
  const courseOptions = [...new Set(followups.map((followup) => followup.service).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const activeFilterCount = assigned.length + courseFilter.length + Number(Boolean(dateFrom)) + Number(Boolean(dateTo));
  return (
    <section className="card followups-table-card">
      <div className="tabs">
        {["All", "Today", "Upcoming", "Overdue", "Completed", "Lost", "Converted", "Sale"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => {
              setTab(t);
              setPage(1);
            }}
          >
            {t} <span className="followup-tab-count">{counts[t]}</span>
          </button>
        ))}
      </div>
      <div className="table-toolbar">
        <SearchInput
          value={search}
          onChange={(value) => { setSearch(value); setPage(1); }}
          placeholder="Search customer, phone or notes…"
        />
        {exportData && (
          <ExportMenu
            label="Export sheet"
            onExport={(format) => exportData(
              rows.map((f) => ({
                name: f.name,
                phone: f.phone,
                service: f.service,
                assigned: f.assigned,
                type: f.type,
                date: f.date,
                time: f.time,
                status: followupStatus(f),
                purpose: f.purpose,
                notes: getNoteText(f.notes) || leadNoteFor(f),
              })),
              "followups",
              format,
            )}
          />
        )}
        <div className="filter-row">
          <MultiFilterDropdown
            value={assigned}
            onChange={(value) => { setAssigned(value); setPage(1); }}
            options={assigneeOptions}
            label="Assignee"
            allLabel="All assignees"
          />
          <MultiFilterDropdown
            value={courseFilter}
            onChange={(value) => { setCourseFilter(value); setPage(1); }}
            options={courseOptions}
            label="Course"
            allLabel="All courses"
          />
          <div className="lead-date-range" role="group" aria-label="Follow-up date range">
            <span>Follow-up date</span>
            <label>
              From
              <input type="date" aria-label="Follow-up from date" value={dateFrom} max={dateTo || undefined}
                onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} />
            </label>
            <label>
              To
              <input type="date" aria-label="Follow-up to date" value={dateTo} min={dateFrom || undefined}
                onChange={(event) => { setDateTo(event.target.value); setPage(1); }} />
            </label>
          </div>
        </div>
        <details className="followup-mobile-filters">
          <summary><SlidersHorizontal size={16} aria-hidden="true" /> Filters{activeFilterCount > 0 && <span>{activeFilterCount}</span>}</summary>
          <div className="followup-mobile-filter-panel">
            <div className="followup-mobile-filter-field"><span>Assigned to</span>
              <MultiFilterDropdown value={assigned} onChange={(value) => { setAssigned(value); setPage(1); }}
                options={assigneeOptions} label="Assignee" allLabel="All assignees" />
            </div>
            <div className="followup-mobile-filter-field"><span>Course</span>
              <MultiFilterDropdown value={courseFilter} onChange={(value) => { setCourseFilter(value); setPage(1); }}
                options={courseOptions} label="Course" allLabel="All courses" />
            </div>
            <div className="followup-mobile-date-fields" role="group" aria-label="Follow-up date range">
              <label>From
                <input type="date" aria-label="Mobile follow-up from date" value={dateFrom} max={dateTo || undefined}
                  onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} />
              </label>
              <label>To
                <input type="date" aria-label="Mobile follow-up to date" value={dateTo} min={dateFrom || undefined}
                  onChange={(event) => { setDateTo(event.target.value); setPage(1); }} />
              </label>
            </div>
            {activeFilterCount > 0 && <button type="button" className="followup-clear-filters" onClick={() => {
              setAssigned([]); setCourseFilter([]); setDateFrom(""); setDateTo(""); setPage(1);
            }}>Clear filters</button>}
          </div>
        </details>
      </div>
      <DataTable
        rows={visibleRows}
        onRow={(r) => !readOnly && canWorkRecord(r) ? openModal({ type: "followup", record: r }) : navigate("leads/" + r.leadId)}
        rowClassName={() => "followup-assignee-row"}
        rowStyle={(followup) => {
          const [background, hover, accent] = assigneeColors.get(followup.assigned) || ["#f8fafc", "#eef2f6", "#aab8c6"];
          return {
            "--followup-row-bg": background,
            "--followup-row-hover": hover,
            "--followup-row-accent": accent,
          };
        }}
        columns={[
          {
            key: "name",
            label: "Customer",
            render: (r) => <strong>{r.name}</strong>,
          },
          {
            key: "phone",
            label: "Phone",
            render: (r) => {
              if (!r.phone) return "—";
              const cleanPhone = String(r.phone).replace(/[^\d+]/g, "");
              return (
                <a
                  className="lead-phone-call"
                  href={`tel:${cleanPhone}`}
                  title={`Call ${r.phone} in mobile dialer`}
                  aria-label={`Call ${r.name || r.phone}`}
                  onClick={(event) => { event.stopPropagation(); if (onDialLead) { event.preventDefault(); onDialLead(r); } }}
                >
                  <Phone size={14} aria-hidden="true" />
                  <span>{r.phone}</span>
                </a>
              );
            },
          },
          { key: "assigned", label: "Assigned to", render: (r) => <span className="followup-assignee"><i aria-hidden="true" />{r.assigned || "Unassigned"}</span> },
          { key: "date", label: "Follow-up date" },
          { key: "time", label: "Time" },
          { key: "purpose", label: "Purpose" },
          { key: "notes", label: "Notes", render: (r) => <TableNotes notes={r.notes} /> },
          {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={followupStatus(r)} />,
          },
          {
            key: "actions",
            label: "Actions",
            render: (r) => (
              <div className="row-actions">
                {!readOnly && canWorkRecord(r) && <button
                  aria-label="Call customer"
                  title="Call & log"
                  onClick={(event) => {
                    event.stopPropagation();
                    if (onDialLead) onDialLead(r);
                    else openModal({ type: "call", record: r });
                  }}
                >
                  <Phone size={14} />
                </button>}
                {!readOnly && canWorkRecord(r) && (
                  <>
                    {!["Lost", "Converted", "Sale"].includes(followupStatus(r)) && <button
                      disabled={pendingId === r.id}
                      onClick={async (event) => {
                        event.stopPropagation();
                        setPendingId(r.id);
                        try { await onComplete(r); }
                        finally { setPendingId(null); }
                      }}
                    >
                      {r.completed ? "Reopen" : "Complete"}
                    </button>}
                    {!["Lost", "Converted", "Sale"].includes(followupStatus(r)) && ["Lost", "Converted", "Sale"].map((outcome) => (
                      <button key={outcome} type="button" disabled={pendingId === r.id} onClick={async (event) => {
                        event.stopPropagation(); setPendingId(r.id);
                        try { await onOutcome(r, outcome); } finally { setPendingId(null); }
                      }}>{outcome}</button>
                    ))}
                    {!r.completed && !["Lost", "Converted", "Sale"].includes(followupStatus(r)) && (
                      <button onClick={(event) => {
                        event.stopPropagation();
                        openModal({ type: "followup", record: r });
                      }}>
                        Reschedule
                      </button>
                    )}
                  </>
                )}
                {!readOnly && canWorkRecord(r) && (
                  <button className="danger-button" onClick={(event) => {
                    event.stopPropagation();
                    onDelete(r);
                  }}>Delete</button>
                )}
              </div>
            ),
          },
        ]}
      />
      <div className="followup-mobile-list">
        {visibleRows.map((followup) => {
          const [background, , accent] = assigneeColors.get(followup.assigned) || ["#f8fafc", "#eef2f6", "#aab8c6"];
          const canWork = !readOnly && canWorkRecord(followup);
          const cleanPhone = String(followup.phone || "").replace(/[^\d+]/g, "");
          const whatsappNumber = whatsappNumberFor(followup);
          const dateLabel = followup.date
            ? new Date(`${followup.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
            : "No date";
          const followupNote = getNoteText(followup.notes);
          const leadNote = leadNoteFor(followup);
          return (
            <details key={followup.id ?? followup._id} className="followup-mobile-item"
              style={{ "--followup-row-bg": background, "--followup-row-accent": accent }}>
              <summary>
                <span className="followup-mobile-primary">
                  <strong>{followup.name || "Unknown customer"}</strong>
                  <span>{dateLabel}{followup.time ? ` · ${followup.time}` : ""}</span>
                </span>
                <span className="followup-mobile-secondary">
                  {followup.phone ? <a href={`tel:${cleanPhone}`} onClick={(event) => {
                    event.stopPropagation();
                    if (onDialLead) { event.preventDefault(); onDialLead(followup); }
                  }}>{followup.phone}</a> : <span>No phone</span>}
                  <span className="followup-assignee"><i aria-hidden="true" />{followup.assigned || "Unassigned"}</span>
                </span>
              </summary>
              <div className="followup-mobile-details">
                <div><b>Status</b><StatusBadge status={followupStatus(followup)} /></div>
                <div><b>Notes</b><span className={followupNote || leadNote ? "followup-mobile-note" : "muted"}>{followupNote || leadNote || "No note yet"}</span></div>
                <div className="followup-mobile-actions">
                  {followup.phone && <a href={`tel:${cleanPhone}`} onClick={(event) => {
                    if (onDialLead) { event.preventDefault(); onDialLead(followup); }
                  }}><Phone size={14} aria-hidden="true" /> Call</a>}
                  {whatsappNumber && <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${followup.name || followup.phone || "customer"}`}>
                    <img src="/images/whatsapp-glyph.svg" width="15" height="15" alt="" aria-hidden="true" /> WhatsApp
                  </a>}
                  <button type="button" onClick={() => canWork
                    ? openModal({ type: "followup", record: followup })
                    : navigate("leads/" + followup.leadId)}>{canWork ? "Edit" : "View lead"}</button>
                  {canWork && !["Lost", "Converted", "Sale"].includes(followupStatus(followup)) && <button type="button" disabled={pendingId === followup.id} onClick={async () => {
                    setPendingId(followup.id);
                    try { await onComplete(followup); }
                    finally { setPendingId(null); }
                  }}>{followup.completed ? "Reopen" : "Complete"}</button>}
                  {canWork && !["Lost", "Converted", "Sale"].includes(followupStatus(followup)) && ["Lost", "Converted", "Sale"].map((outcome) => (
                    <button key={outcome} type="button" disabled={pendingId === followup.id} onClick={async () => {
                      setPendingId(followup.id);
                      try { await onOutcome(followup, outcome); } finally { setPendingId(null); }
                    }}>{outcome}</button>
                  ))}
                  {canWork && <button type="button" className="danger-button" onClick={() => onDelete(followup)}>Delete</button>}
                </div>
              </div>
            </details>
          );
        })}
        {!visibleRows.length && <EmptyState compact />}
      </div>
      <div className="pagination">
        <span>
          Showing {rows.length ? (currentPage - 1) * pageSize + 1 : 0}–
          {Math.min(currentPage * pageSize, rows.length)} of {rows.length} follow-ups
        </span>
        <div>
          <button
            disabled={currentPage === 1}
            aria-label="Previous page"
            onClick={() => setPage(currentPage - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <span>{currentPage} / {pageCount}</span>
          <button
            disabled={currentPage === pageCount}
            aria-label="Next page"
            onClick={() => setPage(currentPage + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
const pipelineStageColors = {
  New: "#8798a1",
  "Not Connected": "#ba855d",
  Contacted: "#7194a5",
  "Follow-up": "#aa8a55",
  Qualified: "#438a91",
  Converted: "#3f9c70",
  Sale: "#3f9c70",
  "Not Qualified": "#a88676",
  Lost: "#b28282",
};

export function LeadCard({ lead, navigate, onMove, onDragComplete, readOnly = false }) {
  return (
    <article
      className="kanban-card"
      draggable={!readOnly}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(lead.id));
        e.currentTarget.classList.add("dragging");
      }}
      onDragEnd={(e) => {
        e.currentTarget.classList.remove("dragging");
        onDragComplete?.();
      }}
    >
      <div className="kanban-card-top">
        <span className={`priority priority-${(lead.priority || "none").toLowerCase()}`}>
          {lead.priority ? `${lead.priority} priority` : "No priority"}
        </span>
        <span className="kanban-source">{lead.source}</span>
      </div>
      <button
        className="lead-name"
        onClick={() => navigate("leads/" + lead.id)}
      >
        {lead.name}
      </button>
      {lead.phone ? (
        <a
          href={`tel:${String(lead.phone).replace(/[^\d+]/g, "")}`}
          className="kanban-phone"
          title={`Call ${lead.phone} in mobile dialer`}
          onClick={(e) => e.stopPropagation()}
          style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}
        >
          <Phone size={12} aria-hidden="true" />
          <span>{lead.phone}</span>
        </a>
      ) : null}
      <div className="kanban-course">{lead.service}</div>
      <div className="kanban-card-money">
        <span>Sale amount</span>
        <strong>{money(lead.saleAmount ?? 0)}</strong>
      </div>
      <div className="kanban-owner">
        <UserAvatar name={lead.assigned} />
        <span>{lead.assigned}</span>
        <GripVertical size={15} aria-hidden="true" />
      </div>
      <div className="kanban-card-footer">
        <span>
          <CalendarClock size={14} />
          {lead.date ? new Date(lead.date + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          }) : "Not scheduled"}
        </span>
        <select
          aria-label={"Move " + lead.name + " to stage"}
          value={lead.status}
          disabled={readOnly}
          onChange={(e) => onMove(lead, e.target.value)}
        >
          <option value="">No status</option>
          {[...statuses, ...(lead.status && !statuses.includes(lead.status) ? [lead.status] : [])].map((stage) => (
            <option key={stage}>{stage}</option>
          ))}
        </select>
      </div>
    </article>
  );
}

export function PipelinePage({ leads, navigate, updateLead, readOnly = false, canEditLead = () => true }) {
  const [search, setSearch] = useState(""),
    [owner, setOwner] = useState([]),
    [course, setCourse] = useState([]),
    [dragOver, setDragOver] = useState("");
  const filtered = leads.filter(
    (lead) =>
      (lead.name + " " + lead.phone + " " + lead.service)
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!owner.length || owner.includes(lead.assigned)) &&
      (!course.length || course.includes(lead.service)),
  );
  const pipelineStatuses = [...new Set([...(leads.some((lead) => !lead.status) ? [""] : []), ...statuses, ...leads.map((lead) => lead.status).filter(Boolean)])];
  const moveLead = (lead, status) => {
    if (readOnly || !canEditLead(lead)) return;
    if (lead.status === status) return;
    updateLead({
      ...lead,
      status,
      activities: [
        ...(lead.activities || []),
        { text: "Status changed to " + status, time: "Just now" },
      ],
    });
  };
  return (
    <section className="pipeline-workspace">
      <div className="pipeline-toolbar">
        <div className="pipeline-toolbar-summary">
          <strong>
            {filtered.length} lead{filtered.length === 1 ? "" : "s"}
          </strong>
          <span>
            across {pipelineStatuses.length} stages ·{" "}
            {money(
              filtered
                .filter((lead) => !closedStatuses.includes(lead.status))
                .reduce((sum, lead) => sum + (lead.saleAmount || 0), 0),
            )}{" "}
            active pipeline value
          </span>
        </div>
        <div className="pipeline-toolbar-filters">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search pipeline…"
          />
          <MultiFilterDropdown
            label="Executive"
            allLabel="All executives"
            value={owner}
            onChange={setOwner}
            options={[...new Set(leads.map((lead) => lead.assigned).filter(Boolean))]}
          />
          <MultiFilterDropdown
            label="Course"
            allLabel="All courses"
            value={course}
            onChange={setCourse}
            options={[...new Set(leads.map((lead) => lead.service).filter(Boolean))].sort((a, b) => a.localeCompare(b))}
          />
        </div>
      </div>
      <div
        className="kanban"
        role="region"
        aria-label="Sales pipeline stages"
        tabIndex={0}
      >
        {pipelineStatuses.map((status) => {
          const stageLeads = filtered.filter((lead) => (lead.status || "") === status);
          return (
            <section
              className={`kanban-column ${dragOver === status ? "drag-over" : ""}`}
              key={status}
              style={{ "--stage-color": pipelineStageColors[status] || "#8a85a6" }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDragOver("");
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver("");
                const lead = leads.find(
                  (item) =>
                    item.id === Number(e.dataTransfer.getData("text/plain")),
                );
                if (lead && !readOnly && canEditLead(lead)) moveLead(lead, status);
              }}
            >
              <div className="kanban-column-header">
                <div>
                  <span className="stage-dot" />
                  <h3>{status || "No status"}</h3>
                  <span className="stage-count">{stageLeads.length}</span>
                </div>
                <p>
                  {money(
                    stageLeads.reduce(
                      (sum, lead) => sum + (lead.saleAmount || 0),
                      0,
                    ),
                  )}{" "}
                  total value
                </p>
              </div>
              <div className="kanban-column-body">
                {stageLeads.length ? (
                  stageLeads.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      navigate={navigate}
                      onMove={moveLead}
                      readOnly={readOnly || !canEditLead(lead)}
                      onDragComplete={() => setDragOver("")}
                    />
                  ))
                ) : (
                  <div className="kanban-empty">No leads in this stage</div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
export function CallsPage({
  calls = [],
  leads = [],
  staff = [],
  viewerName,
  allowedNames,
  notify,
  openModal,
  navigate,
  onDialLead,
  readOnly = false,
  canWorkRecord = () => true,
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [datePreset, setDatePreset] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [status, setStatus] = useState([]);
  const [direction, setDirection] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const matchingCalls = (calls || []).filter(
    (c) =>
      (!allowedNames || allowedNames.includes(c.assigned)) &&
      ((c.name || "") + (c.phone || "") + (c.assigned || "") + (getNoteText(c.notes) || ""))
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  const presetDate = new Date();
  if (datePreset === "yesterday") presetDate.setDate(presetDate.getDate() - 1);
  const presetDateKey = `${presetDate.getFullYear()}-${String(presetDate.getMonth() + 1).padStart(2, "0")}-${String(presetDate.getDate()).padStart(2, "0")}`;
  const filteredCalls = matchingCalls.filter((call) =>
    (!status.length || status.includes(call.callStatus)) &&
    (!direction.length || direction.includes(call.direction)) &&
    (!assigned.length || assigned.includes(call.assigned || "Unassigned")) &&
    (!datePreset || callDateKey(call) === presetDateKey) &&
    (!dateFrom || callDateKey(call) >= dateFrom) &&
    (!dateTo || (callDateKey(call) && callDateKey(call) <= dateTo)),
  );
  const todaysCalls = filteredCalls.filter((call) => isCallToday(call));
  const personActivity = new Map();
  const visibleStaff = staff.filter((person) =>
    ["Sales Executive", "Team Lead"].includes(person.role) &&
    person.status === "Active" &&
    (!allowedNames || allowedNames.includes(person.name))
  );
  if (allowedNames && viewerName && !visibleStaff.some((person) => person.name === viewerName)) {
    visibleStaff.push({ name: viewerName });
  }
  for (const person of visibleStaff) {
    personActivity.set(person.name.trim().toLocaleLowerCase(), {
      name: person.name, total: 0, answered: 0, other: 0, latest: null,
    });
  }
  for (const call of calls) {
    if ((allowedNames && !allowedNames.includes(call.assigned)) || !isCallToday(call)) continue;
    const name = String(call.assigned || "Unassigned").trim() || "Unassigned";
    const key = name.toLocaleLowerCase();
    const activity = personActivity.get(key) || { name, total: 0, answered: 0, other: 0, latest: null };
    activity.total += 1;
    if (["Answered", "Completed"].includes(call.callStatus)) activity.answered += 1;
    else activity.other += 1;
    const timestamp = new Date(call.startedAt || call.createdAt || 0).getTime() || 0;
    if (!activity.latest || timestamp > activity.latest.timestamp) {
      activity.latest = { timestamp, time: call.callTime || "—" };
    }
    personActivity.set(key, activity);
  }
  const peopleCallActivity = [...personActivity.values()].sort((a, b) =>
    b.total - a.total || a.name.localeCompare(b.name)
  );
  const callsToday = todaysCalls.length;
  const rows = filteredCalls;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const answered = rows.filter((c) => c.callStatus === "Answered").length;
  const missed = rows.filter((c) => c.callStatus === "Missed").length;
  const outgoing = rows.filter((c) => c.direction === "Outgoing").length;
  const recorded = rows.filter((c) => c.recordingStatus === "Available" || c.recordingUrl || c.recordingSid).length;
  const totalSeconds = rows.reduce((sum, call) => {
    if (Number.isFinite(call.durationSeconds)) return sum + call.durationSeconds;
    const parts = String(call.duration || "00:00").split(":").map(Number);
    return sum + (parts.length === 2 && parts.every(Number.isFinite) ? parts[0] * 60 + parts[1] : 0);
  }, 0);
  const averageSeconds = rows.length ? Math.round(totalSeconds / rows.length) : 0;
  const averageDuration = `${String(Math.floor(averageSeconds / 60)).padStart(2, "0")}:${String(averageSeconds % 60).padStart(2, "0")}`;
  const totalDuration = `${String(Math.floor(totalSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;

  return (
    <>
      <div className="stats-grid six calls-stats">
        {[
          ["Total calls", rows.length],
          ["Calls today", callsToday],
          ["Answered calls", answered],
          ["Missed calls", missed],
          ["Outgoing calls", outgoing],
          ["Recorded calls", recorded],
          ["Total call duration", totalDuration],
          ["Average duration", averageDuration],
        ].map(([label, value]) => (
          <StatCard key={label} label={label} value={value} icon={Phone} />
        ))}
      </div>
      <section className="calls-people-summary" aria-label="Calls by person today">
        <div className="calls-people-heading">
          <h2>Calls by person today</h2>
          <span>{peopleCallActivity.length} {peopleCallActivity.length === 1 ? "person" : "people"}</span>
        </div>
        {peopleCallActivity.length ? (
          <div className="calls-people-list">
            {peopleCallActivity.map((person) => (
              <div className="calls-person-card" key={person.name}>
                <div className="person-cell">
                  <UserAvatar name={person.name} />
                  <strong>{person.name}</strong>
                </div>
                <div className="calls-person-total"><strong>{person.total}</strong> calls today</div>
                <div className="calls-person-details">
                  <span>{person.answered} answered</span>
                  <span>{person.other} other outcomes</span>
                  <span>Last call: {person.latest?.time || "—"}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No call activity to show today.</p>
        )}
      </section>
      <section className="card">
        <div className="table-toolbar">
          <SearchInput
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search calls, numbers, notes…"
          />
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <button type="button" aria-expanded={showFilters} onClick={() => setShowFilters((open) => !open)}>
              <SlidersHorizontal size={15} /> Filters
            </button>
            {["today", "yesterday"].map((preset) => (
              <button
                key={preset}
                type="button"
                className={`filter-chip${datePreset === preset ? " active" : ""}`}
                aria-pressed={datePreset === preset}
                onClick={() => {
                  setDatePreset(datePreset === preset ? "" : preset);
                  setDateFrom(""); setDateTo(""); setPage(1);
                }}
              >{preset === "today" ? "Today" : "Yesterday"}</button>
            ))}
            <span className="muted">{datePreset ? `${datePreset === "today" ? "Today's" : "Yesterday's"} call records` : "Call records"}</span>
            {!readOnly && openModal && (
              <button
                className="primary"
                onClick={() => openModal({ type: "quick-dial" })}
              >
                <Phone size={14} /> Call number
              </button>
            )}
          </div>
        </div>
        {showFilters && (
          <div className="filter-row">
            <MultiFilterDropdown value={status} onChange={(value) => { setStatus(value); setPage(1); }}
              options={[...new Set(matchingCalls.map((call) => call.callStatus).filter(Boolean))].sort()}
              label="Call result" allLabel="All results" />
            <MultiFilterDropdown value={direction} onChange={(value) => { setDirection(value); setPage(1); }}
              options={[...new Set(matchingCalls.map((call) => call.direction).filter(Boolean))].sort()}
              label="Direction" allLabel="All directions" />
            <MultiFilterDropdown value={assigned} onChange={(value) => { setAssigned(value); setPage(1); }}
              options={[...new Set(matchingCalls.map((call) => call.assigned || "Unassigned"))].sort()}
              label="Assignee" allLabel="All assignees" />
            <div className="lead-date-range" role="group" aria-label="Call date range">
              <span>Call date</span>
              <label>From
                <input type="date" aria-label="Call from date" value={dateFrom} max={dateTo || undefined}
                  onChange={(event) => { setDateFrom(event.target.value); setDatePreset(""); setPage(1); }} />
              </label>
              <label>To
                <input type="date" aria-label="Call to date" value={dateTo} min={dateFrom || undefined}
                  onChange={(event) => { setDateTo(event.target.value); setDatePreset(""); setPage(1); }} />
              </label>
            </div>
            {(status.length > 0 || direction.length > 0 || assigned.length > 0 || dateFrom || dateTo || datePreset) && (
              <button type="button" onClick={() => {
                setStatus([]); setDirection([]); setAssigned([]); setDateFrom(""); setDateTo(""); setDatePreset(""); setPage(1);
              }}>Clear filters</button>
            )}
          </div>
        )}
        <DataTable
          rows={rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
          columns={[
            {
              key: "name",
              label: "Customer / Number",
              render: (r) => {
                const lead = (leads || []).find(
                  (l) => String(l.id) === String(r.leadId) || (l.phone && r.phone && l.phone === r.phone),
                );
                return (
                  <div>
                    <div style={{ fontWeight: 500 }}>
                      {lead && navigate ? (
                        <button
                          className="text-button"
                          style={{ padding: 0, fontWeight: 600, color: "var(--primary, #2563eb)", textAlign: "left" }}
                          onClick={() => navigate("leads/" + lead.id)}
                        >
                          {r.name || lead.name}
                        </button>
                      ) : (
                        <span>{r.name || "Unknown Caller"}</span>
                      )}
                    </div>
                    {lead ? (
                      <small className="muted" style={{ fontSize: "11px" }}>Linked Lead #{lead.id}</small>
                    ) : (
                      <small style={{ color: "#b45309", fontSize: "11px", fontWeight: 500 }}>Unsaved Number</small>
                    )}
                  </div>
                );
              },
            },
            { key: "assigned", label: "Assigned to" },
            {
              key: "phone",
              label: "Phone",
              render: (r) => r.phone ? (
                <a
                  href={`tel:${r.phone}`}
                  style={{ color: "inherit", textDecoration: "none" }}
                  title="Call and log duration"
                  onClick={(event) => { if (onDialLead) { event.preventDefault(); onDialLead(r); } }}
                >
                  {r.phone}
                </a>
              ) : "—",
            },
            { key: "direction", label: "Direction" },
            { key: "callDate", label: "Date" },
            { key: "callTime", label: "Time" },
            { key: "duration", label: "Duration" },
            {
              key: "callStatus",
              label: "Status",
              render: (r) => <StatusBadge status={r.callStatus} />,
            },
            {
              key: "evidence",
              label: "Evidence",
              render: (r) => (
                <span
                  title={r.providerVerifiedAt
                    ? "Outcome received through a signed provider callback"
                    : r.callType === "telephony"
                      ? "Awaiting provider confirmation"
                      : "Outcome entered by a CRM user"}
                  style={{ color: r.providerVerifiedAt ? "#157a55" : "#8a5a16", fontWeight: 600, whiteSpace: "nowrap" }}
                >
                  {r.providerVerifiedAt ? "Provider verified" : r.callType === "telephony" ? "Pending provider" : "Self-reported"}
                </span>
              ),
            },
            {
              key: "recording",
              label: "Recording",
              render: (r) => (
                <AudioPlayer
                  callId={r._id || r.id}
                  duration={r.duration}
                  recordingStatus={r.recordingStatus || (r.recordingUrl || r.recordingSid ? "Available" : "Not recorded")}
                />
              ),
            },
            {
              key: "notes",
              label: "Notes",
              render: (r) => {
                const noteText = getNoteText(r.notes);
                return noteText ? (
                  <span
                    title={noteText}
                    style={{
                      maxWidth: "160px",
                      display: "inline-block",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {noteText}
                  </span>
                ) : (
                  <span className="muted">—</span>
                );
              },
            },
            !readOnly && {
              key: "action",
              label: "Actions",
              render: (r) => {
                const lead = (leads || []).find(
                  (l) => String(l.id) === String(r.leadId) || (l.phone && r.phone && l.phone === r.phone),
                );
                const whatsappNumber = whatsappNumberFor({ whatsapp: lead?.whatsapp, phone: r.phone || lead?.phone });
                return canWorkRecord(r) ? (
                  <div className="row-actions" style={{ display: "flex", gap: "6px" }}>
                    <button
                      aria-label={"Call " + (r.name || "customer")}
                      title="Call customer"
                      onClick={() => {
                        if (onDialLead) onDialLead(r);
                        else if (openModal) openModal({ type: "call", record: r });
                      }}
                    >
                      <Phone size={14} />
                    </button>
                    <button
                      className="lead-action-icon lead-whatsapp-action"
                      aria-label={"WhatsApp " + (r.name || r.phone || "customer")}
                      title={whatsappNumber ? "Open WhatsApp chat" : "No WhatsApp or phone number"}
                      disabled={!whatsappNumber}
                      onClick={() => window.open("https://wa.me/" + whatsappNumber, "_blank", "noopener,noreferrer")}
                    >
                      <img src="/images/whatsapp-glyph.svg" width="18" height="18" alt="" aria-hidden="true" />
                    </button>
                    {!lead && openModal && (
                      <button
                        title="Add this unsaved number as a new lead"
                        onClick={() =>
                          openModal({
                            type: "lead",
                            record: {
                              name: r.name && r.name !== "Unknown" && r.name !== "Unknown Caller" ? r.name : "",
                              phone: r.phone || "",
                              service: r.service || "",
                            },
                          })
                        }
                        style={{ fontSize: "11px", padding: "3px 7px" }}
                      >
                        + Lead
                      </button>
                    )}
                  </div>
                ) : null;
              },
            },
          ].filter(Boolean)}
        />
        <div className="pagination">
          <span>
            Showing {rows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
            {Math.min(currentPage * PAGE_SIZE, rows.length)} of {rows.length} calls
          </span>
          <div>
            <button type="button" disabled={currentPage === 1} aria-label="Previous page" onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={15} />
            </button>
            <span>{currentPage} / {pageCount}</span>
            <button type="button" disabled={currentPage === pageCount} aria-label="Next page" onClick={() => setPage(currentPage + 1)}>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
export function CustomersPage({ leads = [], navigate }) {
  const [search, setSearch] = useState("");
  const activeCustomers = (leads || []).filter((l) =>
    ((l.name || "") + (l.phone || "")).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className="card">
      <div className="table-toolbar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search customers…"
        />
      </div>
      <DataTable
        rows={activeCustomers.slice(0, 20)}
        onRow={(r) => navigate("leads/" + r.id)}
        columns={[
          {
            key: "name",
            label: "Customer",
            render: (r) => (
              <div className="person-cell">
                <UserAvatar name={r.name} index={r.id} />
                <strong>{r.name}</strong>
              </div>
            ),
          },
          {
            key: "phone",
            label: "Phone",
            render: (r) => {
              if (!r.phone) return "—";
              const cleanPhone = String(r.phone).replace(/[^\d+]/g, "");
              return (
                <a
                  className="lead-phone-call"
                  href={`tel:${cleanPhone}`}
                  title={`Call ${r.phone} in mobile dialer`}
                  aria-label={`Call ${r.name || r.phone}`}
                  onClick={(event) => event.stopPropagation()}
                >
                  <Phone size={14} aria-hidden="true" />
                  <span>{r.phone}</span>
                </a>
              );
            },
          },
          { key: "email", label: "Email" },
          { key: "location", label: "Location", render: (r) => r.location || "—" },
          {
            key: "enquiries",
            label: "Enquiries",
            render: (r) => (r.activities?.length || 1),
          },
          { key: "date", label: "Last contact", render: (r) => r.date || r.created || "—" },
          { key: "assigned", label: "Assigned to", render: (r) => r.assigned || "Unassigned" },
          {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={r.status || "Active"} />,
          },
          {
            key: "actions",
            label: "",
            render: () => <ArrowUpRight size={16} />,
          },
        ]}
      />
    </section>
  );
}

