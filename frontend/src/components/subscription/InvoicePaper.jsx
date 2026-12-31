"use client";

import { Printer } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { invoiceHtml } from "@/lib/invoiceHtml";

/** The invoice on white paper, with a button to print it or save it as PDF. */
export default function InvoicePaper({ invoice, children }) {
  const frame = useRef(null);
  const [height, setHeight] = useState(560);
  const html = useMemo(() => invoiceHtml(invoice), [invoice]);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => frame.current?.contentWindow?.print()}
        >
          <Printer className="h-4 w-4" />
          Print or save PDF
        </Button>
        {children}
      </div>
      {/* No scripts run in here; allow-modals is for the print window. */}
      <iframe
        ref={frame}
        title={invoice.number}
        srcDoc={html}
        sandbox="allow-same-origin allow-modals"
        onLoad={(e) =>
          setHeight(e.currentTarget.contentDocument.body.scrollHeight + 4)
        }
        style={{ height, colorScheme: "light" }}
        className="w-full rounded-xl border border-border bg-white"
      />
    </div>
  );
}
