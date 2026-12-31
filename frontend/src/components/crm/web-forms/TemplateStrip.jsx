import { ArrowRight } from "lucide-react";
import { FORM_TEMPLATES } from "./shared";

/** Ready-made forms on the Web Forms page. Picking one opens the builder filled in. */
export default function TemplateStrip({ onPick }) {
  return (
    <section aria-labelledby="wf-templates">
      <h2
        id="wf-templates"
        className="text-[13px] font-semibold text-slate-900 dark:text-slate-100"
      >
        Start from a template
      </h2>
      <p className="mt-0.5 mb-2.5 text-[12px] text-slate-600 dark:text-slate-400">
        A template is only the list of fields. Your website keeps its own
        design.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {FORM_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPick(t)}
            className="group flex cursor-pointer flex-col rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-[#248259] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#248259] dark:border-[#23252a] dark:bg-[#141518] dark:hover:border-emerald-500"
          >
            <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              {t.name}
              <ArrowRight className="size-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#248259]" />
            </span>
            <span className="mt-1.5 font-mono text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-400">
              {t.fields.map((f) => f.key).join(", ")}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
