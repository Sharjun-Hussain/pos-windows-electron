"use client";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const Editor = dynamic(
  () => import("@tinymce/tinymce-react").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => (
      <div className="h-[300px] flex items-center justify-center bg-white dark:bg-[#1a1b1e] rounded-xl border border-border">
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-[#005bd3] dark:border-[#4790fd] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-[#616161] dark:text-[#9ca3af]">Loading editor...</span>
        </div>
      </div>
    ),
  },
);

export default function RichTextEditor({
  value,
  onChange,
  placeholder,
  disabled,
}) {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[300px] w-full bg-white dark:bg-[#1a1b1e] rounded-xl border border-border animate-pulse" />
    );
  }

  return (
    <div className="w-full rounded-xl border border-border overflow-hidden focus-within:ring-2 focus-within:ring-[#005bd3]/20 dark:focus-within:ring-[#4790fd]/20 focus-within:border-[#005bd3] dark:focus-within:border-[#4790fd] transition-all">
      <Editor
        key={isDark ? "dark" : "light"}
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        value={value || ""}
        disabled={disabled}
        onEditorChange={(content) => onChange(content)}
        init={{
          height: 320,
          menubar: false,
          branding: false,
          promotion: false,
          skin: isDark ? "oxide-dark" : "oxide",
          content_css: isDark ? "dark" : "default",
          plugins: [
            "advlist",
            "autolink",
            "lists",
            "link",
            "charmap",
            "searchreplace",
            "visualblocks",
            "code",
            "insertdatetime",
            "table",
            "wordcount",
          ],
          toolbar:
            "undo redo | blocks | " +
            "bold italic underline strikethrough | forecolor | " +
            "alignleft aligncenter alignright | " +
            "bullist numlist | outdent indent | " +
            "link | removeformat | code",
          content_style: `
            body { 
              font-family: Inter, Helvetica, Arial, sans-serif; 
              font-size: 14px; 
              line-height: 1.6;
              margin: 12px;
              background-color: ${isDark ? "#222428" : "#ffffff"} !important;
              color: ${isDark ? "#f3f4f6" : "#1e293b"} !important;
              caret-color: ${isDark ? "#f3f4f6" : "#1e293b"};
            }
            body p, body span, body div, body li, body td, body th {
              color: ${isDark ? "#f3f4f6" : "#1e293b"};
            }
            /* High visibility placeholder styling for dark mode */
            .mce-content-body[data-mce-placeholder]:not(.mce-visualblocks)::before {
              color: ${isDark ? "#9ca3af" : "#94a3b8"} !important;
              opacity: 0.85 !important;
            }
          `,
          placeholder: placeholder || "Type your content here...",
        }}
      />
    </div>
  );
}
