"use client";

import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronDown,
  ChevronsUpDown,
  Copy,
  Eye,
  EyeOff,
  Filter,
  Inbox,
  List,
  ListChecks,
  ListTodo,
  MoveLeft,
  MoveRight,
  Pencil,
  Phone,
  Plus,
  Sheet,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * OwnerBadge - ERP styled compact owner pill
 */
export function CrmOwnerBadge({ name, avatarText }) {
  if (!name) return <span className="text-slate-400 font-normal">—</span>;
  const initials =
    avatarText ||
    String(name)
      .split(" ")
      .map((x) => x[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ||
    "U";
  return (
    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#222428] border border-slate-200/80 dark:border-[#2e3035] text-slate-700 dark:text-slate-200 text-[12px] font-normal">
      <span className="w-4 h-4 rounded-full bg-[#248259] text-white text-[9px] font-semibold flex items-center justify-center shrink-0">
        {initials}
      </span>
      <span className="truncate max-w-[120px]">{name}</span>
    </div>
  );
}

/**
 * Animated ERP Checkbox with checked/indeterminate micro-transition
 */
function TableCheckBox({
  checked,
  indeterminate = false,
  onChange,
  label,
  disabled,
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : !!checked}
      aria-label={label || "Select row"}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange?.(!checked);
      }}
      className={cn(
        "inline-flex items-center justify-center w-4 h-4 rounded-[4px] border transition-all duration-150 ease-out cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-90",
        checked || indeterminate
          ? "bg-[#248259] border-[#248259] text-white shadow-2xs"
          : "bg-white dark:bg-[#1a1b1e] border-slate-300 dark:border-slate-600 hover:border-[#248259]",
      )}
    >
      <Check
        className={cn(
          "w-3 h-3 stroke-[3] transition-transform duration-150 ease-out",
          checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
          indeterminate && "hidden",
        )}
      />
      {indeterminate && (
        <span className="w-2 h-[2px] rounded-full bg-white transition-transform duration-150 scale-100" />
      )}
    </button>
  );
}

const QUICK_CREATE_ITEMS = [
  { type: "task", label: "Create a Task", icon: ListTodo },
  { type: "event", label: "Create an Event", icon: Calendar },
  { type: "call", label: "Log a Call", icon: Phone },
];

const readPrefs = (tableId) => {
  if (!tableId || typeof window === "undefined") return {};
  try {
    return (
      JSON.parse(window.localStorage.getItem(`crm-table:${tableId}`) || "{}") ||
      {}
    );
  } catch {
    return {};
  }
};

const keyOf = (col, i) => col.key || `col-${i}`;

/**
 * Reusable CrmTable component with Zoho Bigin layout:
 * - Sheet / List density views (persisted per tableId)
 * - Vertical gridlines, sticky header, cell focus ring
 * - Column sorting, header column menu (sort / hide / move)
 * - Select all / row selection, bulk-friendly
 * - Copyable + inline-editable cells
 * - Row quick-create (+ Task / Event / Call) and hover row menu
 * - Hover quick-preview popover on the primary cell
 */
export default function CrmTable({
  columns = [],
  data = [],
  keyField = "id",
  loading = false,
  emptyText = "No records found",
  selectable = true,
  selectedIds = [],
  onSelectRow,
  onSelectAll,
  onRowClick,
  sort = { key: null, dir: "asc" },
  onSort,
  onAddColumn,
  onTableSettings,
  tableId = null,
  defaultView = "list",
  view: controlledView,
  onViewChange,
  showViewToggle = true,
  onCellSave,
  onQuickCreate,
  rowMenuItems,
  renderPreview,
  onFilterColumn,
  onRenameColumn,
  onBulkUpdate,
  bulkActions,
  showBulkBar = true,
  onClearSelection,
  resizable = true,
  className,
}) {
  const [innerView, setInnerView] = useState(
    () => readPrefs(tableId).view || defaultView,
  );
  const view = controlledView || innerView;
  const setView = (v) => {
    if (!controlledView) setInnerView(v);
    onViewChange?.(v);
    if (tableId) {
      try {
        window.localStorage.setItem(
          `crm-table:${tableId}`,
          JSON.stringify({ ...readPrefs(tableId), view: v }),
        );
      } catch {}
    }
  };

  const [order, setOrder] = useState(() => {
    const saved = readPrefs(tableId).order;
    if (Array.isArray(saved) && saved.length) return saved;
    return columns.map((c, i) => c.key || `col-${i}`);
  });
  const [hidden, setHidden] = useState(() => {
    const saved = readPrefs(tableId).hidden;
    return Array.isArray(saved) ? saved : [];
  });
  const [widths, setWidths] = useState(() => {
    const saved = readPrefs(tableId).widths;
    return saved && typeof saved === "object" ? saved : {};
  });
  const [resizing, setResizing] = useState(null);

  // Narrower than this and headers/actions start clipping — Bigin-style floor.
  const MIN_COL_WIDTH = 80;

  useEffect(() => {
    if (!tableId) return;
    try {
      window.localStorage.setItem(
        `crm-table:${tableId}`,
        JSON.stringify({ ...readPrefs(tableId), widths }),
      );
    } catch {}
  }, [widths, tableId]);

  useEffect(() => {
    if (!resizing) return;
    const move = (e) => {
      const w = Math.max(
        MIN_COL_WIDTH,
        Math.round(resizing.startW + (e.clientX - resizing.startX)),
      );
      setWidths((prev) => ({ ...prev, [resizing.key]: w }));
    };
    const up = () => setResizing(null);
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [resizing]);

  const resetLayout = () => {
    setOrder(columns.map((c, i) => keyOf(c, i)));
    setHidden([]);
    setWidths({});
    if (!controlledView) setInnerView(defaultView);
    if (tableId) {
      try {
        window.localStorage.removeItem(`crm-table:${tableId}`);
      } catch {}
    }
  };

  const persistLayout = (nextOrder, nextHidden) => {
    if (!tableId) return;
    try {
      window.localStorage.setItem(
        `crm-table:${tableId}`,
        JSON.stringify({
          ...readPrefs(tableId),
          order: nextOrder,
          hidden: nextHidden,
        }),
      );
    } catch {}
  };

  const [focusCell, setFocusCell] = useState(null);
  const [editing, setEditing] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [menu, setMenu] = useState(null);
  const [preview, setPreview] = useState(null);
  const [copiedCell, setCopiedCell] = useState(null);
  const previewTimer = useRef(null);
  const menuRef = useRef(null);
  const previewRef = useRef(null);

  const visibleColumns = useMemo(() => {
    const byKey = new Map();
    for (let i = 0; i < columns.length; i += 1) {
      byKey.set(keyOf(columns[i], i), { col: columns[i], idx: i });
    }
    const known = [];
    for (const k of order) {
      const entry = byKey.get(k);
      if (entry) known.push(entry);
    }
    for (const [k, v] of byKey) {
      if (!order.includes(k)) known.push(v);
    }
    return known.filter(({ col, idx }) => !hidden.includes(keyOf(col, idx)));
  }, [columns, order, hidden]);

  const hiddenColumns = useMemo(() => {
    const byKey = new Map();
    for (let i = 0; i < columns.length; i += 1) {
      byKey.set(keyOf(columns[i], i), { col: columns[i], idx: i });
    }
    const out = [];
    for (const k of hidden) {
      const entry = byKey.get(k);
      if (entry) out.push(entry);
    }
    return out;
  }, [columns, hidden]);

  const hideColumn = (key) => {
    const next = [...hidden, key];
    setHidden(next);
    persistLayout(order, next);
    setMenu(null);
  };

  const showColumn = (key) => {
    const next = hidden.filter((k) => k !== key);
    setHidden(next);
    persistLayout(order, next);
  };

  const moveColumn = (key, dir) => {
    const ids = visibleColumns.map(({ col, idx }) => keyOf(col, idx));
    const i = ids.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const hiddenStill = hidden.filter((k) => !ids.includes(k));
    const next = [...ids, ...hiddenStill];
    setOrder(next);
    persistLayout(next, hidden);
    setMenu(null);
  };

  const allSelected = useMemo(() => {
    if (!data.length) return false;
    return data.every((row) => selectedIds.includes(row[keyField]));
  }, [data, selectedIds, keyField]);

  const someSelected = useMemo(() => {
    if (!data.length || allSelected) return false;
    return data.some((row) => selectedIds.includes(row[keyField]));
  }, [data, selectedIds, keyField, allSelected]);

  useEffect(() => {
    if (!menu && !preview) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(null);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenu(null);
        setPreview(null);
        setEditing(null);
      }
    };
    const onScroll = () => {
      setMenu(null);
      setPreview(null);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [menu, preview]);

  useEffect(
    () => () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    },
    [],
  );

  const openMenu = (e, id) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    const W = 232;
    const H = 300;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    const below = r.bottom + 6;
    const top =
      below + H > window.innerHeight ? Math.max(8, r.top - H - 6) : below;
    setMenu({ id, left, top });
  };

  const copyCell = async (e, rowId, key, rawVal) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(String(rawVal ?? ""));
      setCopiedCell(`${rowId}:${key}`);
      setTimeout(() => setCopiedCell(null), 1200);
    } catch {}
  };

  const startEditing = (rowId, key, rawVal) => {
    setEditing({ rowId, key, draft: rawVal ?? "" });
    setFocusCell(null);
  };

  const cancelEditing = () => {
    setEditing(null);
    setSavingEdit(false);
  };

  const commitEditing = async () => {
    if (!editing || savingEdit) return;
    const { rowId, key, draft } = editing;
    setSavingEdit(true);
    try {
      await onCellSave?.(rowId, key, draft);
      setEditing(null);
    } catch {
      /* page toasts the reason; keep the editor open */
    } finally {
      setSavingEdit(false);
    }
  };

  const showPreview = (e, row) => {
    if (!renderPreview) return;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    const r = e.currentTarget.getBoundingClientRect();
    setPreview({
      row,
      left: Math.max(8, Math.min(r.left, window.innerWidth - 340)),
      top: Math.min(r.bottom + 8, window.innerHeight - 120),
    });
  };

  const hidePreviewSoon = () => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => setPreview(null), 150);
  };

  const isSheet = view === "sheet";
  const padY = isSheet ? "py-1.5" : "py-2.5";
  const padX = isSheet ? "px-3" : "px-3.5";
  const bodyText = isSheet
    ? "text-[12px] font-normal"
    : "text-[12.5px] font-normal";
  const headText = "text-[11px] font-medium uppercase tracking-wide";

  const colCount =
    visibleColumns.length +
    (selectable ? 1 : 0) +
    (onAddColumn || onTableSettings || showViewToggle || hiddenColumns.length
      ? 1
      : 0) +
    (onQuickCreate || rowMenuItems ? 1 : 0);

  const menuItemsFor = (col, idx) => {
    const key = keyOf(col, idx);
    const items = [
      {
        id: "sort-asc",
        label: "Sort A to Z",
        icon: ArrowUp,
        run: () => {
          onSort?.(key, "asc");
          setMenu(null);
        },
      },
      {
        id: "sort-desc",
        label: "Sort Z to A",
        icon: ArrowDown,
        run: () => {
          onSort?.(key, "desc");
          setMenu(null);
        },
      },
      { id: "sep-1", sep: true },
      {
        id: "hide",
        label: "Hide column",
        icon: EyeOff,
        run: () => hideColumn(key),
      },
      {
        id: "left",
        label: "Move left",
        icon: MoveLeft,
        disabled: idx === 0,
        run: () => moveColumn(key, -1),
      },
      {
        id: "right",
        label: "Move right",
        icon: MoveRight,
        disabled: idx === visibleColumns.length - 1,
        run: () => moveColumn(key, 1),
      },
    ];
    if (onFilterColumn || onRenameColumn || onBulkUpdate) {
      items.push({ id: "sep-2", sep: true });
      if (onFilterColumn) {
        items.push({
          id: "filter",
          label: "Filter",
          icon: Filter,
          run: () => {
            onFilterColumn(col);
            setMenu(null);
          },
        });
      }
      if (onRenameColumn) {
        items.push({
          id: "rename",
          label: "Rename field",
          icon: Pencil,
          run: () => {
            onRenameColumn(col);
            setMenu(null);
          },
        });
      }
      if (onBulkUpdate) {
        items.push({
          id: "bulk",
          label: "Bulk update",
          icon: ListChecks,
          run: () => {
            onBulkUpdate(col);
            setMenu(null);
          },
        });
      }
    }
    return items;
  };

  const hasCustomWidths = Object.keys(widths).length > 0;

  return (
    <div
      className={cn(
        "w-full overflow-x-auto custom-scrollbar bg-white dark:bg-[#0f0f11]",
        className,
      )}
    >
      <table
        className={cn(
          "w-full text-left border-collapse min-w-[700px]",
          hasCustomWidths && "table-fixed",
        )}
      >
        {/* Table Header */}
        <thead className="sticky top-0 bg-[#fafafa] dark:bg-[#17181b] z-10 border-b border-slate-200 dark:border-[#2a2c32]">
          <tr>
            {selectable && (
              <th
                className={cn(
                  "px-3 w-10 text-center border-r border-slate-200/70 dark:border-[#23252a]",
                  isSheet ? "py-1.5" : "py-2",
                )}
              >
                <TableCheckBox
                  checked={allSelected}
                  indeterminate={someSelected}
                  onChange={() => onSelectAll?.(!allSelected)}
                  label="Select all rows"
                />
              </th>
            )}

            {visibleColumns.map(({ col, idx }) => {
              const key = keyOf(col, idx);
              const isSorted = sort?.key === key;
              return (
                <th
                  key={key}
                  style={{
                    width: widths[key] ?? col.width,
                    minWidth: MIN_COL_WIDTH,
                    ...(col.maxWidth ? { maxWidth: col.maxWidth } : {}),
                  }}
                  className={cn(
                    "relative border-r border-slate-200/70 dark:border-[#23252a] whitespace-nowrap group/th overflow-hidden",
                    headText,
                    isSheet ? "py-1.5 px-3" : "py-2 px-3.5",
                    "text-slate-500 dark:text-slate-400",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.className,
                  )}
                >
                  <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                    {col.sortable !== false && key ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(key)}
                        title={`Sort by ${col.label}`}
                        className={cn(
                          "inline-flex items-center gap-1.5 min-w-0 hover:text-slate-900 dark:hover:text-white transition-colors",
                          isSorted &&
                            "text-[#248259] dark:text-emerald-400 font-semibold",
                        )}
                      >
                        <span className="truncate">{col.label}</span>
                        {isSorted ? (
                          sort.dir === "asc" ? (
                            <ArrowUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3 h-3 text-slate-400 opacity-0 group-hover/th:opacity-100 transition-opacity shrink-0" />
                        )}
                      </button>
                    ) : (
                      <span className="truncate">{col.label}</span>
                    )}
                    <button
                      type="button"
                      aria-label={`Column options for ${col.label}`}
                      onClick={(e) => openMenu(e, `col:${key}`)}
                      className="p-0.5 rounded text-slate-400 opacity-0 group-hover/th:opacity-100 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shrink-0"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </span>
                  {resizable && (
                    // biome-ignore lint/a11y/noStaticElementInteractions: pointer-only drag handle for column resize
                    <span
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const th = e.currentTarget.closest("th");
                        setResizing({
                          key,
                          startX: e.clientX,
                          startW: th ? th.offsetWidth : 120,
                        });
                      }}
                      title="Drag to resize column"
                      className={cn(
                        "absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize opacity-0 group-hover/th:opacity-100 hover:bg-emerald-500 transition-all touch-none select-none",
                        resizing?.key === key && "opacity-100 bg-emerald-500",
                      )}
                    />
                  )}
                </th>
              );
            })}

            {(onQuickCreate || rowMenuItems) && (
              <th
                className={cn(
                  "w-14 text-center whitespace-nowrap",
                  isSheet ? "py-2" : "py-2.5",
                )}
              />
            )}

            {(onAddColumn ||
              onTableSettings ||
              showViewToggle ||
              hiddenColumns.length > 0) && (
              <th className="py-2.5 px-3 w-16 text-center whitespace-nowrap bg-slate-50/50 dark:bg-slate-900/50">
                <div className="flex items-center justify-center gap-1">
                  {showViewToggle && (
                    <>
                      <button
                        type="button"
                        onClick={() => setView("list")}
                        title="List view"
                        aria-pressed={view === "list"}
                        className={cn(
                          "p-1 rounded transition-colors",
                          view === "list"
                            ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10"
                            : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
                        )}
                      >
                        <List className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setView("sheet")}
                        title="Sheet view"
                        aria-pressed={view === "sheet"}
                        className={cn(
                          "p-1 rounded transition-colors",
                          view === "sheet"
                            ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10"
                            : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
                        )}
                      >
                        <Sheet className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {hiddenColumns.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => openMenu(e, "__hidden")}
                      title={`${hiddenColumns.length} hidden columns — click to restore`}
                      className="relative p-1 rounded text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="absolute -top-1 -right-1 min-w-4 h-4 px-0.5 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                        {hiddenColumns.length}
                      </span>
                    </button>
                  )}
                  {onAddColumn && (
                    <button
                      type="button"
                      onClick={onAddColumn}
                      className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                      title="Add Custom Column"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                  {onTableSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        resetLayout();
                        onTableSettings();
                      }}
                      className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                      title="Reset table layout (view, columns, widths)"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </th>
            )}
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-slate-200/75 dark:divide-[#23252a]">
          {loading ? (
            ["sk-1", "sk-2", "sk-3", "sk-4", "sk-5", "sk-6"].map((sk) => (
              <tr
                key={sk}
                className="border-b border-slate-200/60 dark:border-[#23252a]"
              >
                {Array.from({ length: colCount }).map((_, ci) => (
                  <td
                    // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton cell placeholders
                    key={`${sk}-${ci}`}
                    className={cn(
                      "border-r last:border-r-0 border-slate-200/60 dark:border-[#23252a]",
                      padY,
                      padX,
                    )}
                  >
                    <Skeleton className="h-4 w-full max-w-[180px]" />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td
                colSpan={colCount}
                className="py-16 text-center text-slate-500 dark:text-slate-400"
              >
                <div className="flex flex-col items-center justify-center space-y-2">
                  <Inbox className="w-8 h-8 text-slate-300 dark:text-slate-600 opacity-60" />
                  <span className="text-[13px] font-medium">{emptyText}</span>
                </div>
              </td>
            </tr>
          ) : (
            data.map((row, rowIdx) => {
              const rowId = row[keyField];
              const isSelected = selectedIds.includes(rowId);
              const menuItems =
                typeof rowMenuItems === "function" ? rowMenuItems(row) : [];

              return (
                <tr
                  key={rowId || rowIdx}
                  onClick={() => onRowClick?.(row)}
                  className={cn(
                    "group hover:bg-slate-50/80 dark:hover:bg-[#1a1b1e] transition-all duration-150 ease-out cursor-pointer",
                    isSelected &&
                      "bg-emerald-50/60 dark:bg-emerald-500/[0.08] shadow-[inset_2px_0_0_#248259]",
                  )}
                >
                  {selectable && (
                    <td
                      className={cn(
                        "text-center border-r border-slate-200/70 dark:border-[#23252a] transition-[padding] duration-150 ease-out",
                        padY,
                        "px-3",
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <TableCheckBox
                        checked={isSelected}
                        onChange={() => onSelectRow?.(rowId)}
                        label={`Select row ${rowIdx + 1}`}
                      />
                    </td>
                  )}

                  {visibleColumns.map(({ col, idx }) => {
                    const key = keyOf(col, idx);
                    const rawVal = row[key];
                    const isPrimary = idx === 0 || col.preview;
                    const isFocused =
                      focusCell?.rowId === rowId && focusCell?.key === key;
                    const isEditing =
                      editing?.rowId === rowId && editing?.key === key;
                    const content = col.render
                      ? col.render(rawVal, row, rowIdx)
                      : rawVal;

                    return (
                      // biome-ignore lint/a11y/useKeyWithClickEvents: grid cell focus is pointer-driven; row content stays keyboard-reachable via embedded controls
                      <td
                        key={key}
                        style={
                          col.maxWidth ? { maxWidth: col.maxWidth } : undefined
                        }
                        onClick={(e) => {
                          if (
                            e.target.closest("button,a,input,select,textarea")
                          )
                            return;
                          setFocusCell({ rowId, key });
                        }}
                        onDoubleClick={(e) => {
                          if (!col.editable || isEditing) return;
                          if (
                            e.target.closest("button,a,input,select,textarea")
                          )
                            return;
                          startEditing(rowId, key, rawVal);
                        }}
                        onMouseEnter={
                          isPrimary ? (e) => showPreview(e, row) : undefined
                        }
                        onMouseLeave={
                          isPrimary ? () => hidePreviewSoon() : undefined
                        }
                        className={cn(
                          "border-r border-slate-200/70 dark:border-[#23252a] text-slate-700 dark:text-slate-300 whitespace-nowrap relative overflow-hidden transition-[padding,background-color] duration-150 ease-out",
                          col.maxWidth && "truncate",
                          col.copyable && "pr-8",
                          padY,
                          padX,
                          bodyText,
                          idx === 0 &&
                            "font-medium text-slate-900 dark:text-slate-100",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.cellClassName,
                          isFocused && "shadow-[inset_0_0_0_1.5px_#248259]",
                        )}
                      >
                        {isEditing ? (
                          col.editType === "select" ? (
                            <select
                              ref={(el) => el?.focus()}
                              value={editing.draft}
                              disabled={savingEdit}
                              onChange={(e) =>
                                setEditing((s) => ({
                                  ...s,
                                  draft: e.target.value,
                                }))
                              }
                              onBlur={commitEditing}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitEditing();
                                if (e.key === "Escape") cancelEditing();
                              }}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Edit ${col.label}`}
                              className="w-full bg-white dark:bg-slate-900 border border-emerald-500 rounded-md px-1.5 py-0.5 text-[12.5px] outline-none"
                            >
                              {(col.editOptions || []).map((o) => (
                                <option key={o.value ?? o} value={o.value ?? o}>
                                  {o.label ?? o}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              ref={(el) => el?.focus()}
                              type={col.editType || "text"}
                              value={editing.draft}
                              disabled={savingEdit}
                              onChange={(e) =>
                                setEditing((s) => ({
                                  ...s,
                                  draft: e.target.value,
                                }))
                              }
                              onBlur={commitEditing}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitEditing();
                                if (e.key === "Escape") cancelEditing();
                              }}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Edit ${col.label}`}
                              className="w-full bg-white dark:bg-slate-900 border border-emerald-500 rounded-md px-1.5 py-0.5 text-[12.5px] outline-none"
                            />
                          )
                        ) : (
                          <>
                            {content ?? (
                              <span className="text-slate-400 font-normal">
                                —
                              </span>
                            )}
                            {col.copyable &&
                              rawVal !== undefined &&
                              rawVal !== null &&
                              String(rawVal) !== "" && (
                                <button
                                  type="button"
                                  title={`Copy ${col.label}`}
                                  onClick={(e) =>
                                    copyCell(e, rowId, key, rawVal)
                                  }
                                  className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-md bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-emerald-600 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                                >
                                  {copiedCell === `${rowId}:${key}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                          </>
                        )}
                      </td>
                    );
                  })}

                  {(onQuickCreate || menuItems.length > 0) && (
                    <td
                      className={cn("text-center whitespace-nowrap w-14", padY)}
                    >
                      <span className="inline-flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {onQuickCreate && (
                          <button
                            type="button"
                            title="Quick create"
                            aria-label="Quick create task, event or call"
                            onClick={(e) => openMenu(e, `quick:${rowId}`)}
                            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-emerald-600 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                        {menuItems.length > 0 && (
                          <button
                            type="button"
                            title="Row actions"
                            aria-label="Row actions"
                            onClick={(e) => openMenu(e, `row:${rowId}`)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 rotate-90" />
                          </button>
                        )}
                      </span>
                    </td>
                  )}

                  {(onAddColumn ||
                    onTableSettings ||
                    showViewToggle ||
                    hiddenColumns.length > 0) && (
                    <td className="py-2.5 px-3 text-center border-r-0" />
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Floating fixed-position menus */}
      {menu && (
        <div
          ref={menuRef}
          style={{ left: menu.left, top: menu.top }}
          className="fixed z-[100] w-[232px] rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-2xl py-1.5 origin-top-left animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150 ease-out"
        >
          {menu.id.startsWith("col:") &&
            menuItemsFor(
              ...(() => {
                const key = menu.id.slice(4);
                const found = visibleColumns.findIndex(
                  ({ col, idx }) => keyOf(col, idx) === key,
                );
                const entry = visibleColumns[found] || {
                  col: { key, label: key },
                  idx: found,
                };
                return [entry.col, entry.idx];
              })(),
            ).map((item) =>
              item.sep ? (
                <div
                  key={item.id}
                  className="my-1 border-t border-slate-100 dark:border-slate-800"
                />
              ) : (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={item.run}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors disabled:opacity-40 disabled:pointer-events-none text-left"
                >
                  <item.icon className="w-4 h-4 text-slate-400 shrink-0" />
                  {item.label}
                </button>
              ),
            )}

          {menu.id === "__hidden" && (
            <>
              <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Hidden columns
              </p>
              {hiddenColumns.map(({ col, idx }) => (
                <button
                  key={keyOf(col, idx)}
                  type="button"
                  onClick={() => {
                    showColumn(keyOf(col, idx));
                    setMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                >
                  <Eye className="w-4 h-4 text-slate-400 shrink-0" />
                  {col.label}
                </button>
              ))}
            </>
          )}

          {menu.id.startsWith("quick:") &&
            (() => {
              const row = data.find(
                (r) => String(r[keyField]) === menu.id.slice(6),
              );
              if (!row) return null;
              return QUICK_CREATE_ITEMS.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    onQuickCreate?.(item.type, row);
                    setMenu(null);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors text-left"
                >
                  <item.icon className="w-4 h-4 text-slate-400 shrink-0" />
                  {item.label}
                </button>
              ));
            })()}

          {menu.id.startsWith("row:") &&
            (() => {
              const row = data.find(
                (r) => String(r[keyField]) === menu.id.slice(4),
              );
              if (!row) return null;
              const items =
                typeof rowMenuItems === "function" ? rowMenuItems(row) : [];
              return items.map((item, i) => (
                <button
                  key={`${item.label}-${i}`}
                  type="button"
                  onClick={() => {
                    item.onClick?.(row);
                    setMenu(null);
                  }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium transition-colors text-left",
                    item.danger
                      ? "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800",
                  )}
                >
                  {item.icon && (
                    <item.icon className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  {item.label}
                </button>
              ));
            })()}
        </div>
      )}

      {/* Quick preview popover (hover-only; keyboard users get the same content via row activation) */}
      {preview && renderPreview && (
        // biome-ignore lint/a11y/noStaticElementInteractions: hover-intent preview, non-essential
        <div
          ref={previewRef}
          style={{ left: preview.left, top: preview.top }}
          onMouseEnter={() => {
            if (previewTimer.current) clearTimeout(previewTimer.current);
          }}
          onMouseLeave={() => setPreview(null)}
          className="fixed z-[100] w-[300px] rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-2xl p-4 animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150 ease-out"
        >
          {renderPreview(preview.row)}
        </div>
      )}

      {/* Animated Bulk-Select Floating Action Bar */}
      {selectable && showBulkBar && (
        <div
          aria-hidden={selectedIds.length === 0}
          className={cn(
            "fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#2e3035] bg-white dark:bg-[#1a1b1e] shadow-[0_14px_38px_-10px_rgba(0,0,0,0.28)] transition-all duration-200 ease-out",
            selectedIds.length > 0
              ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
              : "opacity-0 translate-y-4 scale-95 pointer-events-none",
          )}
        >
          <div className="flex items-center gap-2 pr-3 border-r border-slate-200 dark:border-[#2e3035]">
            <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#248259] text-white text-[11px] font-semibold tabular-nums transition-transform duration-150">
              {selectedIds.length}
            </span>
            <span className="text-[12.5px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
              selected
            </span>
          </div>

          {!allSelected && data.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectAll?.(true)}
              className="text-[12px] font-medium text-[#248259] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Select all ({data.length})
            </button>
          )}

          {Array.isArray(bulkActions) && bulkActions.length > 0 && (
            <div className="flex items-center gap-1.5">
              {bulkActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    disabled={act.disabled}
                    onClick={() => act.onClick?.(selectedIds)}
                    className={cn(
                      "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap disabled:opacity-40",
                      act.danger
                        ? "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200/70 dark:border-rose-500/20"
                        : "text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#222428] hover:bg-slate-200 dark:hover:bg-[#2b2d33] border border-slate-200/80 dark:border-[#2e3035]",
                    )}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                    {act.label}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (onClearSelection) onClearSelection();
              else onSelectAll?.(false);
            }}
            aria-label="Clear selection"
            title="Clear selection"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#222428] transition-colors ml-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
