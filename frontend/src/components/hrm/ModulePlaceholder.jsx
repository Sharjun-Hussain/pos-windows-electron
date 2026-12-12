import { Construction } from "lucide-react";
import Link from "next/link";

export default function ModulePlaceholder({ title, desc }) {
  return (
    <div className="flex w-full flex-col items-center justify-center px-4 py-20 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-300 dark:border-slate-800 dark:bg-[#0f1116] dark:text-slate-600">
        <Construction className="size-6" />
      </div>
      <h1 className="text-lg font-bold text-slate-900 dark:text-white">
        {title}
      </h1>
      <p className="mt-1 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">
        {desc || "This module is on the roadmap and will be built out next."}
      </p>
      <Link
        href="/hrm/dashboard"
        className="mt-6 h-9 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
