"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X, Search, ArrowUpRight, Download, Calendar, ChevronDown } from "lucide-react";
export function HeaderActionPortal({ children }) {
  const [node, setNode] = useState(null);
  useEffect(() => {
    setNode(document.getElementById("page-header-actions"));
  }, []);
  if (!node) return null;
  return createPortal(<span className="header-action-portal">{children}</span>, node);
}
export function ExportMenu({ onExport, label = "Export" }) {
  return (
    <label className="export-menu">
      <Download size={15} aria-hidden="true" />
      <select aria-label={`${label} format`} value="" onChange={(event) => onExport(event.target.value)}>
        <option value="" disabled>{label}</option>
        <option value="csv">CSV</option>
        <option value="xlsx">Excel (.xlsx)</option>
        <option value="pdf">PDF</option>
      </select>
    </label>
  );
}
export function UserAvatar({ name = "Shamil", size = "", index = 0 }) {
  return (
    <span className={`avatar avatar-${index % 5} ${size}`}>
      {name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function StatusBadge({ status }) {
  const label = status || "No status";
  return (
    <span
      className={`badge badge-${label.toLowerCase().replaceAll(" ", "-")}`}
    >
      <i />
      {label}
    </span>
  );
}
export function ProgressBar({ value }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}
export function PageHeader({ title, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
      </div>
      <div className="header-actions" id="page-header-actions">{children}</div>
    </div>
  );
}
export function StatCard({
  label,
  value,
  change,
  icon: Icon,
  negative = false,
  showComparison = false,
  onClick,
}) {
  return (
    <div
      className={`stat-card${onClick ? " clickable" : ""}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
    >
      <div className="stat-label">
        {label}
        {Icon && <Icon size={16} />}
      </div>
      <strong>{value}</strong>
      {(change || showComparison) && (
        <div className="stat-change">
          {change && (
            <span className={negative ? "negative" : ""}>
              <ArrowUpRight size={12} />
              {change}
            </span>
          )}
          {showComparison && <small>vs. previous period</small>}
        </div>
      )}
    </div>
  );
}
export function SearchInput({ value, onChange, placeholder = "Search…" }) {
  return (
    <div className="search-input">
      <Search size={15} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
export function FilterDropdown({ value, onChange, options, label, allLabel = label }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {label && <option value="">{allLabel}</option>}
      {options.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
// Multi-select filter. `value` is an array of selected options; an empty array means "all".
export function MultiFilterDropdown({ value = [], onChange, options, label, allLabel = label }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const selected = value.filter((item) => options.includes(item));
  const summary = selected.length === 0
    ? allLabel
    : selected.length === 1
      ? selected[0]
      : `${label}: ${selected.length} selected`;
  const visible = options.filter((option) => String(option).toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (option) => onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option]);
  return (
    <div className={`multi-filter${selected.length ? " active" : ""}`} ref={rootRef}>
      <button type="button" className="multi-filter-trigger" aria-haspopup="listbox" aria-expanded={open}
        aria-label={label} onClick={() => setOpen((current) => !current)}>
        <span>{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="multi-filter-panel" role="listbox" aria-multiselectable="true" aria-label={label}>
          {options.length > 8 && (
            <input type="text" className="multi-filter-search" placeholder={`Search ${String(label).toLowerCase()}…`}
              value={query} onChange={(event) => setQuery(event.target.value)} autoFocus />
          )}
          <div className="multi-filter-options">
            {visible.map((option) => (
              <label key={option} role="option" aria-selected={value.includes(option)}>
                <input type="checkbox" checked={value.includes(option)} onChange={() => toggle(option)} />
                <span>{option}</span>
              </label>
            ))}
            {visible.length === 0 && <span className="multi-filter-empty">No matches</span>}
          </div>
          <div className="multi-filter-footer">
            <button type="button" disabled={value.length === 0} onClick={() => onChange([])}>Clear</button>
            <button type="button" className="primary" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
export function DateRangeFilter({ value = "This Month", onChange, customStart = "", customEnd = "", onCustomStartChange, onCustomEndChange, includeLastMonth = false }) {
  const options = ["Today", "This Week", "This Month", ...(includeLastMonth ? ["Last Month"] : []), "Custom"];
  return (
    <div className="date-filter">
      <div className="filter-chips-bar" role="tablist" aria-label="Filter period">
        {options.map((x) => (
          <button
            type="button"
            role="tab"
            aria-selected={value === x}
            className={`filter-chip${value === x ? " active" : ""}`}
            key={x}
            onClick={() => onChange(x)}
          >
            {x}
          </button>
        ))}
      </div>
      {value === "Custom" && (
        <div className="custom-dates">
          <input aria-label="Start date" type="date" value={customStart} onChange={(event) => onCustomStartChange?.(event.target.value)} />
          <span>to</span>
          <input aria-label="End date" type="date" value={customEnd} onChange={(event) => onCustomEndChange?.(event.target.value)} />
        </div>
      )}
    </div>
  );
}
export function EmptyState({
  title = "No matching records",
  description = "Try changing your search or filters.",
  compact = false,
}) {
  return (
    <div className={`empty ${compact ? "empty-compact" : ""}`}>
      <Image
        className="empty-illustration"
        src="/images/no-data-found-transparent.png"
        alt=""
        width={1627}
        height={967}
        loading="eager"
      />
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
export function DataTable({ columns, rows, onRow, rowClassName, rowStyle, emptyTitle, emptyDescription }) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Scrollable table"
    >
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.id ?? i}
              tabIndex={onRow ? 0 : undefined}
              onKeyDown={(e) => {
                if (
                  onRow &&
                  e.target === e.currentTarget &&
                  (e.key === "Enter" || e.key === " ")
                ) {
                  e.preventDefault();
                  onRow(row);
                }
              }}
              onClick={() => onRow?.(row)}
              className={[onRow && "clickable", rowClassName?.(row)].filter(Boolean).join(" ")}
              style={rowStyle?.(row)}
            >
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(row, i) : row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <EmptyState title={emptyTitle} description={emptyDescription} />}
    </div>
  );
}
export function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const old = document.activeElement;
    const el = ref.current;
    el?.focus();
    const fn = (e) => {
      if (e.key === "Escape" && !document.querySelector('[data-slot="combobox-content"][data-open]')) onCloseRef.current();
      if (e.key === "Tab") {
        const list = el.querySelectorAll(
          'button,input,select,textarea,[tabindex="0"]',
        );
        const first = list[0],
          last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", fn);
    return () => {
      document.removeEventListener("keydown", fn);
      old?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className="modal-heading">
          <h2>{title}</h2>
          <button
            aria-label="Close dialog"
            className="icon-button"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function ConfirmDialog({ title, message = "Are you sure you want to sign out? You can sign back in anytime.", confirmLabel = "Log out", destructive = false, onClose, onConfirm }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="modal-copy">
        {message}
      </p>
      <div className="modal-footer">
        <button onClick={onClose}>Cancel</button>
        <button className={destructive ? "danger-button" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
export function ActivityTimeline({ items }) {
  return (
    <div className="timeline">
      {items.map((x, i) => (
        <div key={i}>
          <span className="timeline-dot" />
          <strong>{x.text}</strong>
          <p>{x.time}</p>
        </div>
      ))}
    </div>
  );
}
export function LoadingSkeleton() {
  return <div className="skeleton" aria-label="Loading content" />;
}
