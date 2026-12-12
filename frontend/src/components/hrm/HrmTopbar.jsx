"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  Car,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Contact,
  FileCheck2,
  FileText,
  Fingerprint,
  FolderOpen,
  GraduationCap,
  Home,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Moon,
  Receipt,
  Search,
  Settings,
  Sun,
  Target,
  TrendingUp,
  User,
  UserCheck,
  Wallet,
  X,
  Bed,
  PenTool,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { Suspense, useEffect, useState } from "react";
import useSWR from "swr";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import { UserWorkspaceMenu } from "@/components/navigation/UserWorkspaceMenu";
import { cn } from "@/lib/utils";

const CRUMBS = {
  dashboard: { label: "Dashboard", icon: LayoutDashboard },
  employees: { label: "Directory", icon: Contact },
  attendance: { label: "Attendance", icon: CalendarCheck },
  leave: { label: "Leave", icon: CalendarDays },
  payroll: { label: "Payroll", icon: Wallet },
  recruitment: { label: "Recruitment", icon: Briefcase },
  performance: { label: "Performance", icon: Target },
  training: { label: "Learning", icon: GraduationCap },
  assets: { label: "Assets", icon: FileText },
  documents: { label: "Documents", icon: FileText },
  expenses: { label: "Expenses", icon: ClipboardList },
  reports: { label: "Reports", icon: ClipboardList },
  settings: { label: "Settings", icon: Settings },
  vehicles: { label: "Vehicles", icon: Car },
  accommodation: { label: "Accommodation", icon: Home },
  settlement: { label: "Settlement", icon: Receipt },
  clearance: { label: "Clearance", icon: ClipboardCheck },
  "salary-revision": { label: "Salary Revision", icon: TrendingUp },
  positions: { label: "Positions", icon: Briefcase },
  "employee-status": { label: "Status", icon: UserCheck },
  "bulk-update": { label: "Bulk Update", icon: Layers },
  "employee-files": { label: "Files", icon: FolderOpen },
};

const SUB_CRUMBS = {
  departments: "Departments",
  designations: "Designations",
  "employee-types": "Employee Types",
  probations: "Probations",
  reminders: "Reminders",
  "expense-categories": "Expense Categories",
  sites: "Sites",
  "letter-types": "Letter Types",
  "letter-signatories": "Letter Signatories",
  roles: "Roles",
};

const SCOPE_PILL = { me: "My", team: "Team", approvals: "Approvals" };

const HRM_MODULE_CATEGORIES = [
  {
    category: "My Space",
    tagline: "Personal workforce actions & employee self-service",
    items: [
      {
        name: "Home Dashboard",
        path: "/hrm/dashboard",
        icon: LayoutDashboard,
        tag: "Overview",
        gradient: "from-emerald-400 via-emerald-500 to-teal-600",
        shadow: "shadow-emerald-500/25",
        hoverBorder: "hover:border-emerald-500/50",
        glowBg: "rgba(16,185,129,0.12)",
        badge:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
        desc: "Workforce summary & quick actions",
        subItems: [
          { name: "Activity Feed", path: "/hrm/dashboard" },
          { name: "My Shortlisted Tasks", path: "/hrm/dashboard#tasks" },
        ],
      },
      {
        name: "My Attendance",
        path: "/hrm/attendance?scope=me",
        icon: CalendarCheck,
        tag: "Punch & Time",
        gradient: "from-blue-500 via-indigo-500 to-cyan-600",
        shadow: "shadow-blue-500/25",
        hoverBorder: "hover:border-blue-500/50",
        glowBg: "rgba(59,130,246,0.12)",
        badge:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20",
        desc: "Daily punch, live clock & work hours",
        subItems: [
          { name: "Live Clock In", path: "/hrm/attendance?clock=1" },
          { name: "My Shift Schedule", path: "/hrm/attendance?scope=me" },
          { name: "Punches History", path: "/hrm/attendance?scope=me&tab=logs" },
        ],
      },
      {
        name: "My Leave",
        path: "/hrm/leave?scope=me",
        icon: CalendarDays,
        tag: "Time Off",
        gradient: "from-amber-400 via-amber-500 to-orange-500",
        shadow: "shadow-amber-500/25",
        hoverBorder: "hover:border-amber-500/50",
        glowBg: "rgba(245,158,11,0.12)",
        badge:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
        desc: "Annual, sick balances & online requests",
        subItems: [
          { name: "Apply For Leave", path: "/hrm/leave?scope=me&action=apply" },
          { name: "Leave Balances", path: "/hrm/leave?scope=me&tab=balances" },
          { name: "Holiday Calendar", path: "/hrm/leave?scope=me&tab=holidays" },
        ],
      },
      {
        name: "My Payslips",
        path: "/hrm/payroll?scope=me",
        icon: Wallet,
        tag: "Vouchers",
        gradient: "from-violet-500 via-purple-600 to-indigo-700",
        shadow: "shadow-violet-500/25",
        hoverBorder: "hover:border-violet-500/50",
        glowBg: "rgba(139,92,246,0.12)",
        badge:
          "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20",
        desc: "Salary vouchers, EPF/ETF cards & tax receipts",
        subItems: [
          { name: "Latest Payslip", path: "/hrm/payroll?scope=me" },
          { name: "EPF Statements", path: "/hrm/payroll?scope=me" },
          { name: "Earnings Summary", path: "/hrm/payroll?scope=me" },
        ],
      },
      {
        name: "My Expenses",
        path: "/hrm/expenses?scope=me",
        icon: ClipboardList,
        tag: "Claims",
        gradient: "from-pink-500 via-rose-500 to-red-600",
        shadow: "shadow-pink-500/25",
        hoverBorder: "hover:border-pink-500/50",
        glowBg: "rgba(236,72,153,0.12)",
        badge:
          "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/10 dark:text-pink-300 dark:border-pink-500/20",
        desc: "Expense claims & reimbursement requests",
        subItems: [
          { name: "Submit Claim", path: "/hrm/expenses?scope=me&action=new" },
          { name: "Claims History", path: "/hrm/expenses?scope=me" },
        ],
      },
      {
        name: "My Documents & Files",
        path: "/hrm/documents?scope=me",
        icon: FolderOpen,
        tag: "Vault",
        gradient: "from-teal-500 via-emerald-600 to-cyan-700",
        shadow: "shadow-teal-500/25",
        hoverBorder: "hover:border-teal-500/50",
        glowBg: "rgba(20,184,166,0.12)",
        badge:
          "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:border-teal-500/20",
        desc: "Service letters, appointment copies & identity vault",
        subItems: [
          { name: "My Letters", path: "/hrm/documents?scope=me" },
          { name: "Document Vault", path: "/hrm/employee-files" },
        ],
      },
    ],
  },
  {
    category: "Workforce & Attendance",
    tagline: "Biometric attendance, employee directory & shift rosters",
    items: [
      {
        name: "Employee Directory",
        path: "/hrm/employees",
        icon: Contact,
        tag: "Workforce",
        gradient: "from-teal-400 via-teal-500 to-emerald-600",
        shadow: "shadow-teal-500/25",
        hoverBorder: "hover:border-teal-500/50",
        glowBg: "rgba(20,184,166,0.12)",
        badge:
          "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:border-teal-500/20",
        desc: "360° staff profiles, contracts & registration",
        subItems: [
          { name: "All Employees", path: "/hrm/employees" },
          { name: "+ Add Employee", path: "/hrm/employees?mode=create" },
          { name: "Organization Tree", path: "/hrm/employees?view=org" },
        ],
      },
      {
        name: "Attendance & Biometrics",
        path: "/hrm/attendance",
        icon: Fingerprint,
        tag: "Live Terminals",
        gradient: "from-blue-600 via-indigo-600 to-violet-700",
        shadow: "shadow-blue-500/25",
        hoverBorder: "hover:border-blue-500/50",
        glowBg: "rgba(37,99,235,0.12)",
        badge:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20",
        desc: "Live machine sync, muster sheet, overtime & GPS punches",
        subItems: [
          { name: "Biometric Hardware", path: "/hrm/attendance?tab=hardware" },
          { name: "Monthly Muster Roll", path: "/hrm/attendance?tab=muster" },
          { name: "Regularization Approvals", path: "/hrm/attendance?tab=approvals" },
        ],
      },
      {
        name: "Leave Management",
        path: "/hrm/leave?scope=approvals",
        icon: CalendarDays,
        tag: "Approvals",
        gradient: "from-amber-500 via-orange-500 to-rose-500",
        shadow: "shadow-orange-500/25",
        hoverBorder: "hover:border-orange-500/50",
        glowBg: "rgba(249,115,22,0.12)",
        badge:
          "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/20",
        desc: "Company leave sign-offs & policy accruals",
        subItems: [
          { name: "Leave Approvals", path: "/hrm/leave?scope=approvals" },
          { name: "Accrual Runs", path: "/hrm/leave?tab=accruals" },
        ],
      },
      {
        name: "Positions & Transfers",
        path: "/hrm/positions",
        icon: Briefcase,
        tag: "Titles",
        gradient: "from-violet-500 via-purple-600 to-indigo-700",
        shadow: "shadow-violet-500/25",
        hoverBorder: "hover:border-violet-500/50",
        glowBg: "rgba(139,92,246,0.12)",
        badge:
          "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20",
        desc: "Designation changes, promotions & department relocations",
        subItems: [{ name: "Positions Roster", path: "/hrm/positions" }],
      },
      {
        name: "Employee Status & Access",
        path: "/hrm/employee-status",
        icon: UserCheck,
        tag: "Lifecycle",
        gradient: "from-green-500 via-emerald-600 to-teal-700",
        shadow: "shadow-green-500/25",
        hoverBorder: "hover:border-green-500/50",
        glowBg: "rgba(34,197,94,0.12)",
        badge:
          "bg-green-50 text-green-700 border-green-200 dark:bg-green-500/10 dark:text-green-300 dark:border-green-500/20",
        desc: "Active, probation, suspended & resigned status access control",
        subItems: [{ name: "Status Audit", path: "/hrm/employee-status" }],
      },
      {
        name: "Bulk Mass Updates",
        path: "/hrm/bulk-update",
        icon: Layers,
        tag: "Mass Edit",
        gradient: "from-zinc-600 via-neutral-700 to-stone-800",
        shadow: "shadow-zinc-500/25",
        hoverBorder: "hover:border-zinc-500/50",
        glowBg: "rgba(113,113,122,0.12)",
        badge:
          "bg-muted text-muted-foreground border-border",
        desc: "Mass update shifts, departments & statuses across many employees",
        subItems: [{ name: "Mass Update", path: "/hrm/bulk-update" }],
      },
    ],
  },
  {
    category: "Payroll & Compensation",
    tagline: "Monthly payroll, increments, loans & tax compliance",
    items: [
      {
        name: "Payroll Engine",
        path: "/hrm/payroll",
        icon: Wallet,
        tag: "Salary & EPF",
        gradient: "from-emerald-500 via-teal-600 to-cyan-700",
        shadow: "shadow-emerald-500/25",
        hoverBorder: "hover:border-emerald-500/50",
        glowBg: "rgba(16,185,129,0.12)",
        badge:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
        desc: "Monthly payroll processing, statutory EPF/ETF & bank files",
        subItems: [
          { name: "Process Monthly Run", path: "/hrm/payroll" },
          { name: "Staff Loans & Advances", path: "/hrm/payroll?tab=loans" },
          { name: "Bank Transfer Files", path: "/hrm/payroll?tab=bank" },
        ],
      },
      {
        name: "Salary Revisions",
        path: "/hrm/salary-revision",
        icon: TrendingUp,
        tag: "Increments",
        gradient: "from-amber-500 via-orange-500 to-rose-500",
        shadow: "shadow-amber-500/25",
        hoverBorder: "hover:border-amber-500/50",
        glowBg: "rgba(245,158,11,0.12)",
        badge:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
        desc: "Annual increments, promotion hikes & compensation journey",
        subItems: [
          { name: "Revisions Register", path: "/hrm/salary-revision" },
          { name: "Career Timeline", path: "/hrm/salary-revision?tab=timeline" },
        ],
      },
      {
        name: "Expense Reimbursements",
        path: "/hrm/expenses",
        icon: ClipboardList,
        tag: "Claims",
        gradient: "from-pink-500 via-rose-500 to-red-600",
        shadow: "shadow-pink-500/25",
        hoverBorder: "hover:border-pink-500/50",
        glowBg: "rgba(236,72,153,0.12)",
        badge:
          "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/10 dark:text-pink-300 dark:border-pink-500/20",
        desc: "Staff claims approval, receipt audits & payout disbursement",
        subItems: [
          { name: "Claims Queue", path: "/hrm/expenses" },
          { name: "Reimbursement Payouts", path: "/hrm/expenses?tab=payouts" },
        ],
      },
      {
        name: "Exit Clearance",
        path: "/hrm/clearance",
        icon: ClipboardCheck,
        tag: "Offboarding",
        gradient: "from-indigo-500 via-blue-600 to-cyan-700",
        shadow: "shadow-indigo-500/25",
        hoverBorder: "hover:border-indigo-500/50",
        glowBg: "rgba(99,102,241,0.12)",
        badge:
          "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20",
        desc: "Department sign-offs & real-time asset return enforcement",
        subItems: [{ name: "Clearance Sign-offs", path: "/hrm/clearance" }],
      },
      {
        name: "Full & Final Settlement",
        path: "/hrm/settlement",
        icon: Receipt,
        tag: "F&F Payout",
        gradient: "from-rose-500 via-pink-600 to-red-700",
        shadow: "shadow-rose-500/25",
        hoverBorder: "hover:border-rose-500/50",
        glowBg: "rgba(244,63,94,0.12)",
        badge:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
        desc: "Sri Lanka Gratuity Act No. 12 computation, leave encashment & vouchers",
        subItems: [
          { name: "Settlement Vouchers", path: "/hrm/settlement" },
          { name: "New Settlement Wizard", path: "/hrm/settlement?action=new" },
        ],
      },
    ],
  },
  {
    category: "Operations, Fleet & Logistics",
    tagline: "Hardware custody, fleet vehicles, housing & letters",
    items: [
      {
        name: "Assets & Fixed Assets",
        path: "/hrm/assets",
        icon: FileText,
        tag: "CapEx & Custody",
        gradient: "from-teal-500 via-cyan-600 to-sky-700",
        shadow: "shadow-teal-500/25",
        hoverBorder: "hover:border-teal-500/50",
        glowBg: "rgba(20,184,166,0.12)",
        badge:
          "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:border-teal-500/20",
        desc: "Laptops, equipment custody, exit handovers & monthly SLM depreciation",
        subItems: [
          { name: "Asset Registry", path: "/hrm/assets" },
          { name: "Depreciation Schedule", path: "/hrm/assets?tab=depreciation" },
        ],
      },
      {
        name: "Fleet & Vehicle Pool",
        path: "/hrm/vehicles",
        icon: Car,
        tag: "Transport",
        gradient: "from-blue-500 via-indigo-600 to-cyan-600",
        shadow: "shadow-blue-500/25",
        hoverBorder: "hover:border-blue-500/50",
        glowBg: "rgba(59,130,246,0.12)",
        badge:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20",
        desc: "Company vehicles, trip dispatch logs, mileage & statutory license alerts",
        subItems: [
          { name: "Fleet Inventory", path: "/hrm/vehicles" },
          { name: "Trip Dispatch Logs", path: "/hrm/vehicles?tab=trips" },
          { name: "Statutory Expiries", path: "/hrm/vehicles?tab=expiries" },
        ],
      },
      {
        name: "Staff Accommodation",
        path: "/hrm/accommodation",
        icon: Home,
        tag: "Housing & Camps",
        gradient: "from-purple-500 via-indigo-600 to-teal-700",
        shadow: "shadow-purple-500/25",
        hoverBorder: "hover:border-purple-500/50",
        glowBg: "rgba(168,85,247,0.12)",
        badge:
          "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/20",
        desc: "Hostels, labor camps, room & bed allocation with live occupancy rates",
        subItems: [
          { name: "Camps & Facilities", path: "/hrm/accommodation" },
          { name: "Occupants Roster", path: "/hrm/accommodation?tab=allocations" },
        ],
      },
      {
        name: "Official Documents & Letters",
        path: "/hrm/documents",
        icon: FileText,
        tag: "Generator",
        gradient: "from-sky-500 via-blue-500 to-indigo-600",
        shadow: "shadow-sky-500/25",
        hoverBorder: "hover:border-sky-500/50",
        glowBg: "rgba(14,165,233,0.12)",
        badge:
          "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/20",
        desc: "1-Click generation of Appointments, Increments & Service Certificates",
        subItems: [
          { name: "Issued Documents", path: "/hrm/documents" },
          { name: "Letter Templates", path: "/hrm/documents?tab=templates" },
        ],
      },
      {
        name: "Employee Digital Files",
        path: "/hrm/employee-files",
        icon: FolderOpen,
        tag: "File Vault",
        gradient: "from-amber-400 via-orange-500 to-rose-500",
        shadow: "shadow-amber-500/25",
        hoverBorder: "hover:border-amber-500/50",
        glowBg: "rgba(245,158,11,0.12)",
        badge:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
        desc: "Uploaded NICs, passports, police reports & contract sign-offs",
        subItems: [
          { name: "All Vault Files", path: "/hrm/employee-files" },
          { name: "Pending Approvals", path: "/hrm/employee-files?status=pending" },
        ],
      },
    ],
  },
  {
    category: "Talent & Strategy",
    tagline: "Hiring ATS, performance reviews, learning & statutory reporting",
    items: [
      {
        name: "Recruitment & ATS",
        path: "/hrm/recruitment",
        icon: Briefcase,
        tag: "Hiring",
        gradient: "from-orange-400 via-amber-500 to-orange-600",
        shadow: "shadow-orange-500/25",
        hoverBorder: "hover:border-orange-500/50",
        glowBg: "rgba(249,115,22,0.12)",
        badge:
          "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/20",
        desc: "Job openings, candidate pipelines & interview schedules",
        subItems: [
          { name: "Job Openings", path: "/hrm/recruitment" },
          { name: "Candidates Pipeline", path: "/hrm/recruitment?tab=candidates" },
        ],
      },
      {
        name: "Performance & Appraisals",
        path: "/hrm/performance",
        icon: Target,
        tag: "OKRs",
        gradient: "from-rose-500 via-pink-600 to-purple-600",
        shadow: "shadow-rose-500/25",
        hoverBorder: "hover:border-rose-500/50",
        glowBg: "rgba(244,63,94,0.12)",
        badge:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
        desc: "Review cycles, employee appraisals & goal setting",
        subItems: [
          { name: "Review Cycles", path: "/hrm/performance" },
          { name: "Goals & OKRs", path: "/hrm/performance?tab=goals" },
        ],
      },
      {
        name: "Learning & Academy",
        path: "/hrm/training",
        icon: GraduationCap,
        tag: "Courses",
        gradient: "from-indigo-500 via-purple-600 to-indigo-700",
        shadow: "shadow-indigo-500/25",
        hoverBorder: "hover:border-indigo-500/50",
        glowBg: "rgba(99,102,241,0.12)",
        badge:
          "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20",
        desc: "Training catalog, skill paths & certifications",
        subItems: [
          { name: "Course Catalog", path: "/hrm/training" },
          { name: "Certifications", path: "/hrm/training?tab=certs" },
        ],
      },
      {
        name: "Statutory HR Reports",
        path: "/hrm/reports",
        icon: ClipboardList,
        tag: "Compliance",
        gradient: "from-cyan-500 via-teal-600 to-emerald-700",
        shadow: "shadow-cyan-500/25",
        hoverBorder: "hover:border-cyan-500/50",
        glowBg: "rgba(6,182,212,0.12)",
        badge:
          "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:border-cyan-500/20",
        desc: "Headcount demographics, EPF/ETF returns & muster roll audits",
        subItems: [
          { name: "Headcount Reports", path: "/hrm/reports?type=headcount" },
          { name: "Attendance Reports", path: "/hrm/reports?type=attendance" },
        ],
      },
      {
        name: "HR System Settings",
        path: "/hrm/settings",
        icon: Settings,
        tag: "Configuration",
        gradient: "from-neutral-700 via-stone-800 to-zinc-900",
        shadow: "shadow-neutral-500/25",
        hoverBorder: "hover:border-neutral-500/50",
        glowBg: "rgba(82,82,91,0.12)",
        badge:
          "bg-muted text-muted-foreground border-border",
        desc: "Departments, designations, work shifts & holiday calendars",
        subItems: [
          { name: "Departments", path: "/hrm/settings?panel=dept" },
          { name: "Designations", path: "/hrm/settings?panel=desig" },
          { name: "Work Shifts", path: "/hrm/settings?panel=shift" },
          { name: "Public Holidays", path: "/hrm/settings?panel=holiday" },
        ],
      },
    ],
  },
];

const api = async (url, token) => {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json().catch(() => ({}));
  return j?.data ?? j;
};

function initials(name) {
  const p = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!p.length) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

function BarInner() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const { resolvedTheme } = useTheme();
  const { toggleTheme } = useThemeTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [gridQuery, setGridQuery] = useState("");
  const [gridCategory, setGridCategory] = useState("all");
  // Open/close grid modal on Ctrl+K / Cmd+K or ESC
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setGridOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setGridOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
  const token = session?.accessToken;

  const { data: userStats } = useSWR(
    token ? [`${base}/hrm/attendance/me/summary`, token] : null,
    ([u, t]) => api(u, t),
    { refreshInterval: 60000 },
  );

  const segments = (pathname || "")
    .split("/")
    .filter(Boolean)
    .filter((s) => s !== "hrm");
  const rootSeg = segments[0] || "dashboard";
  const subSeg = segments[1];
  const rootMeta = CRUMBS[rootSeg] || {
    label: rootSeg.charAt(0).toUpperCase() + rootSeg.slice(1),
    icon: LayoutDashboard,
  };
  const RootIcon = rootMeta.icon;

  const scope = search.get("scope");
  const scopeBadge = scope && SCOPE_PILL[scope] ? SCOPE_PILL[scope] : null;

  const user = session?.user || {};
  const userInitials = initials(user.name || user.email || "HR");

  // Filtered Grid Modules
  const filteredCategories = HRM_MODULE_CATEGORIES.map((cat) => {
    const matchesCat =
      gridCategory === "all" ||
      cat.category.toLowerCase().includes(gridCategory.toLowerCase());
    if (!matchesCat) return null;

    const filteredItems = cat.items.filter((item) => {
      if (!gridQuery.trim()) return true;
      const q = gridQuery.toLowerCase();
      const inName = item.name.toLowerCase().includes(q);
      const inDesc = item.desc.toLowerCase().includes(q);
      const inTag = item.tag?.toLowerCase().includes(q);
      const inSub = item.subItems?.some((sub) =>
        sub.name.toLowerCase().includes(q),
      );
      return inName || inDesc || inTag || inSub;
    });

    if (filteredItems.length === 0) return null;
    return { ...cat, items: filteredItems };
  }).filter(Boolean);

  return (
    <>
      <header className="sticky top-0 z-30 h-14 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="flex h-full items-center justify-between px-3 md:px-5">
          {/* Left: App Switcher Grid Icon & Breadcrumb */}
          <div className="flex items-center gap-2 md:gap-3">
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-all hover:border-emerald-500/50 hover:bg-muted cursor-pointer"
              title="Open Navigation Grid (Shortcut: Ctrl+K)"
            >
              <LayoutGrid className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">HRM Apps</span>
              <kbd className="hidden lg:inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-mono font-medium text-muted-foreground bg-muted border border-border">
                Ctrl K
              </kbd>
            </button>

            <span className="text-border">/</span>

            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <RootIcon className="size-3.5 text-muted-foreground" />
              <span className="text-foreground">
                {rootMeta.label}
              </span>

              {scopeBadge && (
                <span className="ml-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  {scopeBadge}
                </span>
              )}

              {subSeg && SUB_CRUMBS[subSeg] && (
                <>
                  <ChevronRight className="size-3 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    {SUB_CRUMBS[subSeg]}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Quick actions & Profile */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              title="Toggle Theme"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-border">
              <UserWorkspaceMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Modern App Switcher Grid Modal */}
      {gridOpen && (
        <div 
          onClick={() => setGridOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 md:p-6 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-3xl max-w-5xl w-full p-5 md:p-7 shadow-2xl space-y-5 max-h-[92vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-2xs border border-emerald-500/20">
                  <LayoutGrid className="size-5" />
                </div>
                <div>
                  <h2 className="text-[17px] font-black text-foreground">
                    HRM Workspace Applications
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Clean organized workforce navigation across all enterprise human resource modules. Press <kbd className="px-1.5 py-0.5 rounded-md bg-muted text-[10px] font-mono border border-border text-foreground font-semibold">ESC</kbd> to exit.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setGridOpen(false)}
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Search Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <div className="relative flex-1 w-full">
                <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search app or workflow (e.g. Payroll, Vehicle, Gratuity, Attendance, Shifts)..."
                  value={gridQuery}
                  onChange={(e) => setGridQuery(e.target.value)}
                  autoFocus
                  className="w-full pl-10 pr-9 py-2.5 text-xs rounded-xl border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition-all font-medium shadow-2xs"
                />
                {gridQuery && (
                  <button
                    onClick={() => setGridQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto p-1 rounded-2xl bg-muted/60 border border-border text-xs font-semibold">
                {[
                  { key: "all", label: "All Apps" },
                  { key: "My Space", label: "My Space" },
                  { key: "Workforce", label: "Workforce" },
                  { key: "Compensation", label: "Compensation" },
                  { key: "Logistics", label: "Logistics" },
                  { key: "Talent", label: "Talent" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setGridCategory(tab.key)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-xl capitalize whitespace-nowrap transition-all cursor-pointer font-bold text-[12px]",
                      gridCategory === tab.key
                        ? "bg-card text-emerald-600 dark:text-emerald-400 shadow-xs border border-border/50"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Module Sections (Scrollable) */}
            <div className="flex-1 overflow-y-auto space-y-6 pr-1">
              {filteredCategories.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground space-y-1.5 rounded-2xl border border-border bg-card">
                  <p className="text-sm font-semibold text-foreground">No modules matching &quot;{gridQuery}&quot;</p>
                  <p className="text-xs">Try searching for Payroll, Attendance, Clearance, or Assets.</p>
                </div>
              ) : (
                filteredCategories.map((cat, idx) => (
                  <div key={idx} className="space-y-3">
                    <div className="flex items-baseline justify-between border-b border-border pb-2">
                      <h3 className="text-xs font-black tracking-wider uppercase text-foreground/80 flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{cat.category}</span>
                      </h3>
                      <span className="text-[11.5px] text-muted-foreground font-medium hidden sm:inline">
                        {cat.tagline}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                      {cat.items.map((item, iIdx) => {
                        const ItemIcon = item.icon || FileText;

                        return (
                          <div
                            key={iIdx}
                            className={cn(
                              "group relative p-4 rounded-2xl border border-border bg-card shadow-2xs hover:border-emerald-500/50 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden",
                              item.hoverBorder,
                            )}
                          >
                            {/* Subtle radial ambient hover glow */}
                            <div className="absolute -top-12 -right-12 w-28 h-28 rounded-full bg-emerald-500/5 group-hover:bg-emerald-500/10 blur-xl pointer-events-none transition-all duration-300" />

                            <div className="space-y-2.5 relative">
                              <div className="flex items-center justify-between">
                                <div
                                  className={cn(
                                    "size-9 rounded-xl text-white shadow-xs flex items-center justify-center bg-gradient-to-br transition-transform duration-200 group-hover:scale-105",
                                    item.gradient,
                                  )}
                                >
                                  <ItemIcon className="size-4.5" />
                                </div>
                                {item.tag && (
                                  <span
                                    className={cn(
                                      "text-[10px] font-bold px-2.5 py-0.5 rounded-full border shadow-2xs",
                                      item.badge,
                                    )}
                                  >
                                    {item.tag}
                                  </span>
                                )}
                              </div>

                              <div>
                                <Link
                                  href={item.path}
                                  onClick={() => setGridOpen(false)}
                                  className="font-bold text-[13.5px] text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center justify-between gap-1"
                                >
                                  <span>{item.name}</span>
                                  <ArrowRight className="size-3.5 text-muted-foreground opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-all duration-200 shrink-0" />
                                </Link>
                                <p className="text-[11.5px] text-muted-foreground leading-snug line-clamp-2 mt-1">
                                  {item.desc}
                                </p>
                              </div>
                            </div>

                            {/* Sub items quick shortcuts */}
                            {item.subItems && item.subItems.length > 0 && (
                              <div className="pt-2.5 mt-3 border-t border-border/80 flex flex-wrap gap-1.5 relative">
                                {item.subItems.map((sub, sIdx) => (
                                  <Link
                                    key={sIdx}
                                    href={sub.path}
                                    onClick={() => setGridOpen(false)}
                                    className="text-[10.5px] font-medium px-2.5 py-1 rounded-lg bg-muted/60 text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 border border-transparent hover:border-emerald-500/20 transition-all flex items-center gap-1"
                                  >
                                    <span className="w-1 h-1 rounded-full bg-emerald-500/70" />
                                    <span>{sub.name}</span>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function HrmTopbar() {
  return (
    <Suspense
      fallback={
        <header className="h-14 border-b border-border bg-background" />
      }
    >
      <BarInner />
    </Suspense>
  );
}
