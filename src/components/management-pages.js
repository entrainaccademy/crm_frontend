"use client";
import { useEffect, useState } from "react";
import {
  Trophy,
  Target,
  TrendingUp,
  Users,
  Plus,
  Check,
  Shield,
  Save,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  DataTable,
  UserAvatar,
  ProgressBar,
  StatusBadge,
  StatCard,
  FilterDropdown,
  MultiFilterDropdown,
  SearchInput,
  DateRangeFilter,
  Modal,
  ConfirmDialog,
  LoadingSkeleton,
  ExportMenu,
} from "./ui";
import { rankExecutives, money, roles, access, sources, statuses, priorities, convertedStatuses, closedStatuses, saleDate } from "@/lib/data";
import { SalesChart } from "./dashboard";

const reportDateKey = (value) => {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
export const reportRange = (period, customStart, customEnd) => {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (period === "This Week") start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  if (period === "This Month") start.setDate(1);
  if (period === "Last Month") return {
    start: reportDateKey(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    end: reportDateKey(new Date(today.getFullYear(), today.getMonth(), 0)),
  };
  if (period === "Custom") return { start: customStart, end: customEnd };
  return { start: reportDateKey(start), end: reportDateKey(today) };
};
export const reportInRange = (value, range) => {
  const day = reportDateKey(value);
  return Boolean(day && day >= range.start && day <= range.end);
};
import { api } from "@/lib/api";
import EmptyState from "./empty-state";
export function LeaderboardPage({ accounts = [], canManage = false, onAddPerson, onUpdateAccount }) {
  const [period, setPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [restoreId, setRestoreId] = useState("");
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const formatDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const range = period === "This Month"
    ? { startDate: formatDate(new Date(year, month, 1)), endDate: formatDate(new Date(year, month + 1, 0)) }
    : period === "Last Month"
      ? { startDate: formatDate(new Date(year, month - 1, 1)), endDate: formatDate(new Date(year, month, 0)) }
      : period === "This Quarter"
        ? { startDate: formatDate(new Date(year, Math.floor(month / 3) * 3, 1)), endDate: formatDate(new Date(year, Math.floor(month / 3) * 3 + 3, 0)) }
        : { startDate, endDate };
  const invalidRange = Boolean(range.startDate && range.endDate && range.startDate > range.endDate);
  useEffect(() => {
    if (!range.startDate || !range.endDate || invalidRange) {
      setPeople([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api.getLeaderboard(range).then((result) => {
      if (cancelled) return;
      if (Array.isArray(result)) { setPeople(result); setError(false); }
      else setError(true);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [period, range.startDate, range.endDate, invalidRange, accounts]);
  const targetMonths = period === "This Quarter" ? 3 : period === "Custom Range" && range.startDate && range.endDate
    ? Math.max(1, ((new Date(`${range.endDate}T00:00:00`) - new Date(`${range.startDate}T00:00:00`)) / 86400000 + 1) / 30.44)
    : 1;
  const ranked = rankExecutives(
    people.map((p) => ({
        ...p,
        id: p.id || p.customId || p._id,
        monthlyTarget: Number(p.target) || 500000,
        target: Math.round((Number(p.target) || 500000) * targetMonths),
      })),
  );
  const restorable = accounts.filter((account) => account.status === "Active" && account.leaderboardVisible === false);
  return (
    <>
      <div className="stats-grid four">
        <StatCard
          label="Top performer"
          value={ranked[0]?.short || "—"}
          change="Leading the way"
          icon={Trophy}
        />
        <StatCard
          label="Highest sales"
          value={money(Math.max(0, ...ranked.map((p) => p.sales)))}
          icon={TrendingUp}
        />
        <StatCard
          label="Total conversions"
          value={ranked.reduce((total, person) => total + (Number(person.conversions) || 0), 0)}
          icon={Users}
        />
        <StatCard
          label="Target achieved"
          value={`${ranked.filter((p) => p.sales >= p.target).length} executives`}
          icon={Target}
        />
      </div>
      <section className="card">
        <div className="table-toolbar">
          <div>
            <h2>Sales leaderboard</h2>
            <p className="section-subtitle">
              Ranked by target achievement, then total sales.
            </p>
          </div>
          <div className="filter-row">
            {canManage && <button className="primary" onClick={onAddPerson}><Plus size={15} /> Add salesperson</button>}
            <FilterDropdown
              value={period}
              onChange={setPeriod}
              options={[
                "This Month",
                "Last Month",
                "This Quarter",
                "Custom Range",
              ]}
            />
            {period === "Custom Range" && (
              <>
                <input aria-label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
                <input aria-label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </>
            )}
          </div>
        </div>
        {canManage && restorable.length > 0 && (
          <div className="filter-row" style={{ padding: "0 20px 16px" }}>
            <select aria-label="Salesperson to restore" value={restoreId} onChange={(event) => setRestoreId(event.target.value)}>
              <option value="">Restore a salesperson to the leaderboard</option>
              {restorable.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
            <button disabled={!restoreId || busy} onClick={async () => {
              const account = restorable.find((person) => String(person.id) === restoreId);
              if (!account) return;
              setBusy(true);
              const saved = await onUpdateAccount(account, { leaderboardVisible: true });
              if (saved) setRestoreId("");
              setBusy(false);
            }}>Restore</button>
          </div>
        )}
        {period === "Custom Range" && (!startDate || !endDate) ? (
          <div className="empty-inline">Choose a start and end date to see the leaderboard.</div>
        ) : invalidRange ? (
          <div className="empty-inline">End date must be on or after start date.</div>
        ) : loading ? (
          <LoadingSkeleton />
        ) : error ? (
          <div className="empty-inline">Could not load the leaderboard. Please refresh the page.</div>
        ) : (
        <DataTable
          rows={ranked}
          columns={[
            {
              key: "rank",
              label: "Position",
              render: (r, i) => (
                <span className={`rank ${i < 3 ? "top-rank" : ""}`}>
                  #{i + 1}
                </span>
              ),
            },
            {
              key: "name",
              label: "Salesperson",
              render: (r, i) => (
                <div className="person-cell">
                  <UserAvatar name={r.name} index={i} />
                  <strong>{r.name}</strong>
                </div>
              ),
            },
            { key: "target", label: "Target", render: (r) => money(r.target) },
            {
              key: "sales",
              label: "Achieved",
              render: (r) => <strong>{money(r.sales)}</strong>,
            },
            {
              key: "pct",
              label: "Achievement",
              render: (r) => (
                <div className="table-progress">
                  <strong>{Math.round((r.sales / r.target) * 100)}%</strong>
                  <ProgressBar value={(r.sales / r.target) * 100} />
                </div>
              ),
            },
            {
              key: "remaining",
              label: "Remaining",
              render: (r) => money(Math.max(0, r.target - r.sales)),
            },
            { key: "conversions", label: "Conversions" },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <StatusBadge
                  status={
                    r.sales >= r.target
                      ? "Target Achieved"
                      : r.sales
                        ? "In Progress"
                        : "Target Pending"
                  }
                />
              ),
            },
            canManage && {
              key: "actions",
              label: "Actions",
              render: (person) => (
                <div className="row-actions">
                  <button className="lead-action-icon" aria-label={`Edit target for ${person.name}`} title="Edit target" onClick={() => setEditing(person)}><Pencil size={16} /></button>
                  <button className="lead-action-icon" aria-label={`Remove ${person.name} from leaderboard`} title="Remove from leaderboard" onClick={() => setRemoving(person)}><Trash2 size={16} /></button>
                </div>
              ),
            },
          ].filter(Boolean)}
        />
        )}
      </section>
      {editing && <Modal title={`Edit target for ${editing.name}`} onClose={() => setEditing(null)}>
        <form onSubmit={async (event) => {
          event.preventDefault();
          const target = Number(new FormData(event.currentTarget).get("target"));
          if (!Number.isFinite(target) || target <= 0) return;
          setBusy(true);
          const saved = await onUpdateAccount(editing, { target });
          if (saved) setEditing(null);
          setBusy(false);
        }}>
          <div className="modal-body"><label>Monthly target (₹)<input name="target" type="number" min="1" step="1" defaultValue={editing.monthlyTarget} required /></label></div>
          <div className="modal-footer"><button type="button" onClick={() => setEditing(null)}>Cancel</button><button className="primary" disabled={busy} type="submit"><Save size={15} /> Save target</button></div>
        </form>
      </Modal>}
      {removing && <ConfirmDialog
        title={`Remove ${removing.name} from leaderboard?`}
        message="Their account and leads will remain available. You can restore them later."
        confirmLabel="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          setBusy(true);
          const saved = await onUpdateAccount(removing, { leaderboardVisible: false });
          if (saved) setRemoving(null);
          setBusy(false);
        }}
      />}
    </>
  );
}
export function TargetsPage({ people, onUpdateAccount, onAddSalesperson, canManage = false }) {
  const [who, setWho] = useState("");
  const [amount, setAmount] = useState(500000);
  const [busy, setBusy] = useState(false);
  const selected = people.find((person) => String(person.id) === who) || people[0];

  useEffect(() => {
    setAmount(selected?.target || 500000);
  }, [selected?.id, selected?.target]);

  if (!people.length) {
    return (
      <section className="card">
        <EmptyState
          kind="targets"
          title="No sales targets to assign yet"
          description={canManage
            ? "Add a Team Lead or Sales Executive first, then set their sales goal here."
            : "An administrator can add a Team Lead or Sales Executive and assign their target."}
          action="Add salesperson"
          onAction={onAddSalesperson}
        />
      </section>
    );
  }

  return (
    <div className={canManage ? "two-columns" : ""}>
      {canManage && <section className="card detail-card">
        <h2>Assign a monthly sales target</h2>
        <p className="section-subtitle">Set the current goal for a salesperson.</p>
        <form className="form-stack" onSubmit={async (event) => {
          event.preventDefault();
          const target = Number(amount);
          if (!selected || !Number.isFinite(target) || target <= 0 || busy) return;
          setBusy(true);
          try {
            await onUpdateAccount(selected, { target });
          } finally {
            setBusy(false);
          }
        }}>
          <label>
            Salesperson
            <select value={String(selected.id)} onChange={(event) => setWho(event.target.value)}>
              {people.map((person) => (
                <option key={person.id} value={String(person.id)}>{person.name}</option>
              ))}
            </select>
          </label>
          <label>
            Monthly target (₹)
            <input type="number" min="1" step="1" required value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <button className="primary" type="submit" disabled={busy}>
            <Save size={15} /> {busy ? "Saving…" : "Save target"}
          </button>
        </form>
      </section>}
      <section className="card detail-card">
        <h2>Current monthly targets</h2>
        <p className="section-subtitle">Targets saved for active salespeople.</p>
        <DataTable
          rows={people}
          columns={[
            { key: "name", label: "Salesperson" },
            { key: "target", label: "Monthly target", render: (person) => money(person.target || 0) },
          ]}
        />
      </section>
    </div>
  );
}
export function StaffPage({ people = [], leads = [], calls = [], followups = [], openModal }) {
  const [search, setSearch] = useState(""),
    [selectedRole, setSelectedRole] = useState([]),
    [status, setStatus] = useState([]);
  const members = people.map((p) => ({ ...p, role: p.role || "Sales Executive" }));
  return (
    <section className="card">
      <div className="table-toolbar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search staff…"
        />
        <div className="filter-row">
          <MultiFilterDropdown
            label="Role"
            value={selectedRole}
            onChange={setSelectedRole}
            options={["Super Admin", "Data Analytics Manager", "Team Lead", "Sales Executive"]}
          />
          <MultiFilterDropdown
            label="Status"
            value={status}
            onChange={setStatus}
            options={["Active", "Inactive"]}
          />
        </div>
      </div>
      <DataTable
        rows={members.filter(
          (p) =>
            p.name.toLowerCase().includes(search.toLowerCase()) &&
            (!selectedRole.length || selectedRole.includes(p.role)) &&
            (!status.length || status.includes(p.status)),
        )}
        onRow={(p) => openModal({ type: "employee", record: p })}
        columns={[
          {
            key: "name",
            label: "Staff member",
            render: (r, i) => (
              <div className="person-cell">
                <UserAvatar name={r.name} index={i} />
                <strong>{r.name}</strong>
              </div>
            ),
          },
          { key: "role", label: "Role" },
          {
            key: "leads",
            label: "Active leads",
            render: (r) =>
              ["Sales Executive", "Team Lead"].includes(r.role)
                ? leads.filter((l) => l.assigned === r.name && !closedStatuses.includes(l.status)).length
                : "—",
          },
          {
            key: "calls",
            label: "Calls",
            render: (r) =>
              ["Sales Executive", "Team Lead"].includes(r.role)
                ? calls.filter((c) => c.assigned === r.name).length
                : "—",
          },
          {
            key: "followups",
            label: "Follow-ups",
            render: (r) =>
              ["Sales Executive", "Team Lead"].includes(r.role)
                ? followups.filter((f) => f.assigned === r.name && f.completed).length
                : "—",
          },
          {
            key: "conversions",
            label: "Conversions",
            render: (r) =>
              ["Sales Executive", "Team Lead"].includes(r.role)
                ? leads.filter((l) => l.assigned === r.name && convertedStatuses.includes(l.status)).length
                : "—",
          },
          {
            key: "sales",
            label: "Sales",
            render: (r) => {
              if (!["Sales Executive", "Team Lead"].includes(r.role)) return "—";
              const wonTotal = leads
                .filter((l) => l.assigned === r.name && convertedStatuses.includes(l.status))
                .reduce((sum, l) => sum + (Number(l.saleAmount) || 0), 0);
              return money(wonTotal || r.sales || 0);
            },
          },
          {
            key: "target",
            label: "Achievement",
            render: (r) => {
              if (r.target == null) return "—";
              const wonTotal = leads
                .filter((l) => l.assigned === r.name && convertedStatuses.includes(l.status))
                .reduce((sum, l) => sum + (Number(l.saleAmount) || 0), 0) || r.sales || 0;
              return `${Math.round((wonTotal / Math.max(1, r.target)) * 100)}%`;
            },
          },
          {
            key: "status",
            label: "Status",
            render: (r) => <StatusBadge status={r.status || "Active"} />,
          },
        ]}
      />
    </section>
  );
}
export function AnalyticsPage({
  page,
  people = [],
  leads = [],
  followups = [],
  calls = [],
  period = "This Month",
  onPeriodChange,
  exportData,
  customStart = "",
  customEnd = "",
  onCustomStartChange,
  onCustomEndChange,
}) {
  const [selectedExecutive, setSelectedExecutive] = useState("");
  const range = reportRange(period, customStart, customEnd);
  const validRange = period !== "Custom" || Boolean(customStart && customEnd && customStart <= customEnd);
  const periodLeads = validRange ? leads.filter((lead) => reportInRange(lead.createdAt || lead.created, range)) : [];
  const periodConversions = validRange ? leads.filter((lead) => convertedStatuses.includes(lead.status) && reportInRange(lead.convertedAt || lead.updatedAt, range)) : [];
  const periodSales = validRange ? leads.filter((lead) => lead.status === "Sale" && reportInRange(saleDate(lead), range)) : [];
  const periodConvertedAmount = validRange ? leads.filter((lead) => lead.status === "Converted" && reportInRange(lead.convertedAt || lead.updatedAt, range)) : [];
  const periodAdvPaid = validRange ? leads.filter((lead) => reportInRange(lead.convertedAt, range)) : [];
  const periodAdvResolved = validRange ? leads.filter((lead) => lead.status === "Sale" && reportInRange(lead.saleAt, range) && !reportInRange(lead.convertedAt, range)) : [];
  const periodCalls = validRange ? calls.filter((call) => reportInRange(call.callDate === "Today" ? new Date() : call.callDate || call.startedAt || call.createdAt, range)) : [];
  const periodFollowups = validRange ? followups.filter((followup) => reportInRange(followup.date, range)) : [];
  const targetForPerson = (person) => Number(person?.target) || 0;
  const isSales = page === "performance" || page === "sales-reports";
  const executiveName = people.some(
    (person) => person.name === selectedExecutive,
  )
    ? selectedExecutive
    : people[0]?.name;
  const executive = people.find((person) => person.name === executiveName);
  const visiblePeople =
    page === "performance" ? (executive ? [executive] : []) : people;
  const exportPeople = visiblePeople.map((person) => {
    const converted = periodConversions.filter((lead) => lead.assigned === person.name);
    const sales = periodSales.filter((lead) => lead.assigned === person.name);
    const convertedAmountLeads = periodConvertedAmount.filter((lead) => lead.assigned === person.name);
    const advPaidLeads = periodAdvPaid.filter((lead) => lead.assigned === person.name);
    const advResolvedLeads = periodAdvResolved.filter((lead) => lead.assigned === person.name);
    return {
      ...person,
      sales: sales.reduce((total, lead) => total + (Number(lead.saleAmount) || 0), 0),
      conversions: converted.length,
      convertedAmount: convertedAmountLeads.reduce((total, lead) => total + (Number(lead.advanceAmount) || 0), 0),
      advAmount:
        advPaidLeads.reduce((total, lead) => total + (Number(lead.advanceAmount) || 0), 0) -
        advResolvedLeads.reduce((total, lead) => total + (Number(lead.advanceAmount) || 0), 0),
      monthlyTarget: targetForPerson(person),
    };
  });

  const wonLeads = periodConversions;
  const totalSales = periodSales.reduce((s, l) => s + (Number(l.saleAmount) || 0), 0);
  const totalTarget = people.reduce((s, p) => s + targetForPerson(p), 0);
  const achievementPct = `${Math.round((totalSales / Math.max(1, totalTarget)) * 100)}%`;
  const conversionRate = periodLeads.length > 0 ? `${((periodLeads.filter((lead) => convertedStatuses.includes(lead.status)).length / periodLeads.length) * 100).toFixed(1)}%` : "0%";

  const execWonLeads = executive ? periodConversions.filter((l) => l.assigned === executive.name) : [];
  const execSales = periodSales.filter((lead) => lead.assigned === executive?.name).reduce((s, l) => s + (Number(l.saleAmount) || 0), 0);
  const execTarget = targetForPerson(executive);

  const answeredCalls = periodCalls.filter((c) => c.callStatus === "Answered").length;
  const missedCalls = periodCalls.filter((c) => c.callStatus === "Missed").length;
  const completedFollowups = periodFollowups.filter((f) => f.completed).length;
  const scheduledFollowups = periodFollowups.filter((f) => !f.completed).length;

  return (
    <>
      {page === "performance" && executive && (
        <div className="performance-toolbar">
          <DateRangeFilter value={period} onChange={onPeriodChange} includeLastMonth customStart={customStart} customEnd={customEnd} onCustomStartChange={onCustomStartChange} onCustomEndChange={onCustomEndChange} />
          <label>
            Salesperson
            <select
              value={executiveName}
              onChange={(event) => setSelectedExecutive(event.target.value)}
            >
              {people.map((person) => (
                <option key={person.id} value={person.name}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="stats-grid four">
        {(page === "performance"
          ? [
              ["Sales achieved", money(execSales)],
              ["Monthly target", money(execTarget)],
              [
                "Monthly target achievement",
                `${Math.round((execSales / Math.max(1, execTarget)) * 100)}%`,
              ],
              ["Conversions", execWonLeads.length || executive?.conversions || 0],
            ]
          : isSales
            ? [
                ["Total sales", money(totalSales)],
                ["Monthly target", money(totalTarget)],
                ["Monthly target achievement", achievementPct],
                ["Conversion rate", conversionRate],
              ]
            : page === "lead-reports"
              ? [
                  ["Leads assigned", periodLeads.length],
                  ["Conversions", wonLeads.length],
                  ["Lost leads", periodLeads.filter((l) => l.status === "Lost").length],
                  ["Conversion rate", conversionRate],
                ]
              : page === "call-reports"
                ? [
                    ["Calls logged", periodCalls.length],
                    ["Answered", answeredCalls],
                    ["Missed calls", missedCalls],
                    ["Avg. duration", periodCalls.length > 0 ? "04:15" : "00:00"],
                  ]
                : [
                    ["Follow-ups completed", completedFollowups],
                    ["Scheduled", scheduledFollowups],
                    ["Overdue", periodFollowups.filter((f) => !f.completed && f.date < reportDateKey(new Date())).length],
                    ["Completion rate", periodFollowups.length > 0 ? `${Math.round((completedFollowups / periodFollowups.length) * 100)}%` : "100%"],
                  ]
        ).map(([label, value]) => (
          <StatCard
            key={label}
            label={label}
            value={value}
            icon={TrendingUp}
            showComparison={false}
          />
        ))}
      </div>
      {!validRange && <section className="card" role="status" style={{ padding: 20 }}>{customStart && customEnd ? "Start date must be on or before end date." : "Choose a start and end date to see report results."}</section>}
      {validRange && <div className="two-columns">
        <section className="card">
          <div className="section-heading">
            <h2>
              {isSales ? "Sales performance over time" : "Activity over time"}
            </h2>
            <span className="muted">{period}</span>
          </div>
          {(page === "performance" ? !executive : isSales && totalSales === 0 && totalTarget === 0) ? (
            <EmptyState
              compact
              kind="targets"
              title={isSales ? "No sales data yet" : "No activity yet"}
              description="Sales and target activity will appear here after your team starts working with leads."
            />
          ) : (
            <SalesChart
              period={period}
              leads={page === "performance" ? periodSales.filter((lead) => lead.assigned === executive?.name) : periodSales}
              range={range}
              salesTotal={page === "performance" ? execSales : totalSales}
              targetTotal={page === "performance" ? execTarget : totalTarget}
            />
          )}
        </section>
        <section className="card detail-card">
          <h2>
            {page === "performance"
              ? "Individual activity"
              : page === "lead-reports"
                ? "Lead source analysis"
                : "Conversion analysis"}
          </h2>
          {page === "performance"
            ? [
                ["Leads assigned", periodLeads.filter((l) => l.assigned === executive?.name).length],
                ["Calls made", periodCalls.filter((c) => c.assigned === executive?.name).length],
                ["Follow-ups completed", periodFollowups.filter((f) => f.assigned === executive?.name && f.completed).length],
                ["Conversions", execWonLeads.length],
              ].map(([name, value]) => (
                <div className="source-row" key={name}>
                  <div>
                    <span>{name}</span>
                    <strong>{value}</strong>
                  </div>
                </div>
              ))
              : sources.map((srcName) => {
                const count = periodLeads.filter((l) => l.source === srcName).length;
                const pct = periodLeads.length > 0 ? Math.round((count / periodLeads.length) * 100) : 0;
                return (
                  <div className="source-row" key={srcName}>
                    <div>
                      <span>{srcName}</span>
                      <strong>{pct}% ({count})</strong>
                    </div>
                    <ProgressBar value={pct} />
                  </div>
                );
              })}
        </section>
      </div>}
      <section className="card spaced">
        <div className="section-heading">
          <h2>Salesperson performance</h2>
          <div className="row-actions">
            <ExportMenu onExport={(format) => exportData(exportPeople, "performance", format)} />
          </div>
        </div>
        <DataTable
          rows={exportPeople}
          columns={[
            { key: "name", label: "Executive" },
            {
              key: "sales",
              label: "Sales",
              render: (r) => {
                const won = r.sales || 0;
                return money(won);
              },
            },
            { key: "target", label: "Monthly target", render: (r) => money(r.monthlyTarget) },
            {
              key: "achievement",
              label: "Monthly target achievement",
              render: (r) => {
                const won = r.sales || 0;
                return ((won / Math.max(1, r.monthlyTarget)) * 100).toFixed(1) + "%";
              },
            },
            { key: "convertedAmount", label: "Converted amount", render: (r) => money(r.convertedAmount) },
            { key: "advAmount", label: "Adv amount", render: (r) => money(r.advAmount) },
            {
              key: "leads",
              label: "Leads assigned",
              render: (r) => periodLeads.filter((l) => l.assigned === r.name).length,
            },
            {
              key: "calls",
              label: "Calls made",
              render: (r) => periodCalls.filter((c) => c.assigned === r.name).length,
            },
            {
              key: "followups",
              label: "Follow-ups",
              render: (r) => periodFollowups.filter((f) => f.assigned === r.name && f.completed).length,
            },
            {
              key: "conversions",
              label: "Conversions",
              render: (r) => periodConversions.filter((l) => l.assigned === r.name).length,
            },
            {
              key: "rate",
              label: "Conversion rate",
              render: (r) => {
                const assignedCount = periodLeads.filter((l) => l.assigned === r.name).length;
                const wonCount = periodLeads.filter((l) => l.assigned === r.name && convertedStatuses.includes(l.status)).length;
                return assignedCount > 0 ? `${Math.round((wonCount / assignedCount) * 100)}%` : "0%";
              },
            },
            {
              key: "lost",
              label: "Lost leads",
              render: (r) => periodLeads.filter((l) => l.assigned === r.name && l.status === "Lost").length,
            },
          ]}
        />
      </section>
      {page === "lead-reports" && (
        <section className="card detail-card spaced">
          <h2>Lost lead reasons</h2>
          {[
            ["Budget constraints", 0],
            ["Timing", 0],
            ["Competitor selected", 0],
            ["No response", periodLeads.filter((l) => l.status === "Lost").length],
          ].map(([n, v]) => (
            <div className="source-row" key={n}>
              <div>
                {n}
                <strong>{v}</strong>
              </div>
              <ProgressBar value={v > 0 ? 100 : 0} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export function UsersPage({ users, openModal, onStatusChange, canManage = false, loading = false, loadError = false }) {
  const [tab, setTab] = useState("Users");
  return (
    <section className="card">
      <div className="tabs">
        {["Users", "Role permissions"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Users" ? loading ? (
        <div className="users-table-loading" role="status" aria-label="Loading accounts">
          <div aria-hidden="true">
            <div className="workspace-skeleton-table-head skeleton-block" />
            {Array.from({ length: 6 }, (_, row) => (
              <div className="workspace-skeleton-table-row" key={row}>
                <span className="workspace-skeleton-cell skeleton-block" />
                <span className="workspace-skeleton-cell skeleton-block" />
                <span className="workspace-skeleton-cell skeleton-block" />
                <span className="workspace-skeleton-cell skeleton-block" />
              </div>
            ))}
          </div>
          <span className="workspace-skeleton-status">Loading accounts…</span>
        </div>
      ) : loadError ? (
        <div className="empty-inline" role="alert">Could not load accounts. Refresh the page and check the backend connection.</div>
      ) : (
        <DataTable
          rows={users}
          columns={[
            {
              key: "name",
              label: "Name",
              render: (r) => (
                <div className="person-cell">
                  <UserAvatar name={r.name} />
                  <strong>{r.name}</strong>
                </div>
              ),
            },
            { key: "email", label: "Email" },
            { key: "phone", label: "Phone" },
            { key: "role", label: "Role" },
            {
              key: "status",
              label: "Status",
              render: (r) => <StatusBadge status={r.status} />,
            },
            canManage && {
              key: "actions",
              label: "Actions",
              render: (r) => (
                <div className="row-actions">
                  <button
                    onClick={() => openModal({ type: "user", record: r })}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onStatusChange(r)}
                  >
                    {r.status === "Active" ? "Deactivate" : "Activate"}
                  </button>
                </div>
              ),
            },
          ].filter(Boolean)}
        />
      ) : (
        <div className="permissions-grid">
          {roles.map((role) => (
            <div key={role} className="permission-card">
              <Shield size={19} />
              <h3>{role}</h3>
              {access[role].map((p) => (
                <span key={p}>
                  <Check size={12} />
                  {p.replaceAll("-", " ")}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
export function SettingsPage({ notify }) {
  const sections = [
    "General",
    "Lead Settings",
    "Lead Sources",
    "Lead Statuses",
    "Roles & Permissions",
    "Target Settings",
    "Call Settings",
    "WhatsApp Settings",
    "Notifications",
  ];
  const [section, setSection] = useState("General");
  return (
    <section className="card settings-layout">
      <nav>
        {sections.map((s) => (
          <button
            key={s}
            className={section === s ? "active" : ""}
            onClick={() => setSection(s)}
          >
            {s}
          </button>
        ))}
      </nav>
      <div className="settings-content">
        <h2>{section}</h2>
        <p className="section-subtitle">Manage your workspace preferences.</p>
        {section === "Call Settings" || section === "WhatsApp Settings" ? (
          <div className="integration-placeholder">
            <Shield size={28} />
            <h3>{section.split(" ")[0]} integration</h3>
            <p>{section.split(" ")[0]} integration will be configured later.</p>
            <StatusBadge status="Not connected" />
          </div>
        ) : (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              notify(section + " saved for this demo session");
            }}
          >
            {section === "General" ? (
              <>
                <label>
                  Company name
                  <input defaultValue="ENTRAIN" required />
                </label>
                <label>
                  Workspace email
                  <input
                    type="email"
                    defaultValue="hello@entrain.in"
                    required
                  />
                </label>
                <label>
                  Timezone
                  <select>
                    <option>Asia/Kolkata (GMT +5:30)</option>
                  </select>
                </label>
                <label>
                  Currency
                  <select>
                    <option>INR — Indian Rupee (₹)</option>
                  </select>
                </label>
              </>
            ) : section === "Notifications" ? (
              [
                "Follow-up reminders",
                "New lead assignments",
                "Target milestones",
                "Staff updates",
              ].map((t) => (
                <label className="checkbox-label" key={t}>
                  <input type="checkbox" defaultChecked />
                  {t}
                </label>
              ))
            ) : section === "Roles & Permissions" ? (
              <div>
                {roles.map((r) => (
                  <p key={r}>
                    {r} · {access[r].length} permitted screens
                  </p>
                ))}
              </div>
            ) : (
              <>
                <label>
                  {section === "Target Settings"
                    ? "Default monthly target (₹)"
                    : "Available values"}
                  <textarea
                    defaultValue={
                      section === "Lead Sources"
                        ? sources.join(", ")
                        : section === "Lead Statuses"
                          ? statuses.join(", ")
                            : section === "Target Settings"
                              ? "500000"
                              : `Default priority: ${priorities[1]}`
                    }
                  />
                </label>
                <label className="checkbox-label">
                  <input type="checkbox" defaultChecked />
                  Enable for this workspace
                </label>
              </>
            )}
            <button className="primary">
              <Save size={15} /> Save changes
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
export function TasksPage({ tasks = [], setTasks }) {
  const [newTask, setNewTask] = useState("");
  const currentTasks = tasks || [];

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    const taskObj = {
      id: Date.now(),
      name: newTask,
      date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      done: false,
    };
    if (setTasks) {
      setTasks([taskObj, ...currentTasks]);
    }
    setNewTask("");
  };

  return (
    <section className="card detail-card">
      <div className="section-heading">
        <div>
          <h2>Employee tasks</h2>
          <p className="section-subtitle">Manage assignments and key follow-up activities.</p>
        </div>
      </div>
      <form onSubmit={handleAddTask} className="task-add-form" style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
        <input
          type="text"
          placeholder="Enter a new task..."
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          style={{ flex: 1 }}
        />
        <button className="primary" type="submit">
          <Plus size={15} /> Add Task
        </button>
      </form>
      {currentTasks.length === 0 ? (
        <div className="empty-inline" style={{ padding: "20px 0", color: "#64748b" }}>
          No open tasks. Use the input above to add a new task.
        </div>
      ) : (
        currentTasks.map((t) => (
          <label className="task-row" key={t.id || t._id}>
            <input
              type="checkbox"
              checked={t.done || t.status === "Completed"}
              onChange={() => {
                if (setTasks) {
                  setTasks(
                    currentTasks.map((x) =>
                      x.id === t.id || x._id === t._id
                        ? { ...x, done: !x.done, status: !x.done ? "Completed" : "Pending" }
                        : x,
                    ),
                  );
                }
              }}
            />
            <span style={{ textDecoration: t.done || t.status === "Completed" ? "line-through" : "none" }}>
              {t.name || t.title}
            </span>
            <small>{t.date || (t.createdAt ? new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Today")}</small>
            <StatusBadge status={t.done || t.status === "Completed" ? "Completed" : "Pending"} />
          </label>
        ))
      )}
    </section>
  );
}
