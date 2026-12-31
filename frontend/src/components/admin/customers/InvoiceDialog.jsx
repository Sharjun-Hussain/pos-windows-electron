"use client";

import { useState } from "react";
import InvoicePaper from "@/components/subscription/InvoicePaper";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDay, formatLkr, usePlatform } from "@/lib/platform";
import { Field, Tag, useSave } from "../plans/shared";
import {
  Blank,
  dangerButton,
  inputClass,
  LoadError,
  primaryButton,
  quietButton,
} from "../ui";
import { StyledSelect } from "./shared";

export const PAY_METHODS = ["Bank Transfer", "Cash", "Card", "Cheque", "Other"];

/** Paid, late or waiting. */
export function InvoiceTag({ invoice }) {
  if (invoice.status === "paid") return <Tag tone="good">Paid</Tag>;
  if (invoice.status === "cancelled") return <Tag>Cancelled</Tag>;
  const late = invoice.due_at && new Date(invoice.due_at) < new Date();
  return <Tag tone="warn">{late ? "Late" : "Not paid"}</Tag>;
}

function PayForm({ invoice, busy, onPay, onClose }) {
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState(true);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onPay({ payment_method: method, reference }, email);
      }}
      className="mb-4 rounded-xl border border-border p-4"
    >
      <p className="mb-3 text-[13px]">
        You got <strong>{formatLkr(invoice.total)}</strong> from{" "}
        {invoice.organization?.name}.
        {invoice.kind === "renewal" &&
          " Their plan goes on for the next period."}
      </p>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Paid with" htmlFor="inv-method">
          <StyledSelect
            id="inv-method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {PAY_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </StyledSelect>
        </Field>
        <Field label="Reference" htmlFor="inv-ref" optional>
          <input
            id="inv-ref"
            maxLength={255}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
      <label className="mt-3 flex items-center gap-2 text-[12.5px]">
        <input
          type="checkbox"
          checked={email}
          onChange={(e) => setEmail(e.target.checked)}
          className="size-4 accent-emerald-600"
        />
        Email the receipt to the customer
      </label>
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          Save payment
        </button>
        <button type="button" onClick={onClose} className={quietButton}>
          Back
        </button>
      </div>
    </form>
  );
}

/** One invoice: look, print, email, mark as paid or cancel. */
export default function InvoiceDialog({ id, canEdit, onClose, onChanged }) {
  const { data, error, reload } = usePlatform(`/platform/invoices/${id}`, {
    revalidateIfStale: true,
  });
  const { save, busy } = useSave();
  const [step, setStep] = useState(null);
  const act = async (path, body, message) => {
    const done = await save(
      "POST",
      `/platform/invoices/${id}/${path}`,
      body,
      message,
    );
    if (done && path !== "send") {
      setStep(null);
      await reload();
      onChanged?.();
    }
    return done;
  };
  const open = data?.status === "unpaid";
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 px-5 py-4 text-left">
          <DialogTitle className="flex items-center gap-2 text-[16px]">
            {data?.number || "Invoice"}
            {data && <InvoiceTag invoice={data} />}
          </DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {data
              ? `${data.organization?.name || data.bill_to.name}, made on ${formatDay(data.issued_at)}${data.reference ? `. Reference: ${data.reference}` : ""}`
              : "Loading"}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {error ? (
            <LoadError error={error} onRetry={reload} />
          ) : !data ? (
            <Blank className="h-80" />
          ) : (
            <>
              {step === "pay" && open && (
                <PayForm
                  invoice={data}
                  busy={busy}
                  onClose={() => setStep(null)}
                  onPay={async (body, email) => {
                    if ((await act("pay", body, "Payment saved")) && email)
                      await act("send", {}, "Receipt sent");
                  }}
                />
              )}
              {step === "cancel" && open && (
                <div className="mb-4 rounded-xl border border-border p-4 text-[13px]">
                  <p>
                    Cancel {data.number}? It can't be opened again.
                    {data.kind === "payment" &&
                      " The customer's plan stays as it is."}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className={dangerButton}
                      onClick={() => act("cancel", {}, "Invoice cancelled")}
                    >
                      Cancel invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(null)}
                      className={quietButton}
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              )}
              <InvoicePaper invoice={data}>
                {canEdit && data.status !== "cancelled" && (
                  <button
                    type="button"
                    disabled={busy}
                    className={quietButton}
                    onClick={() =>
                      act("send", {}, open ? "Invoice sent" : "Receipt sent")
                    }
                  >
                    {open ? "Email invoice" : "Email receipt"}
                  </button>
                )}
                {canEdit && open && !step && (
                  <>
                    <button
                      type="button"
                      className={primaryButton}
                      onClick={() => setStep("pay")}
                    >
                      Mark as paid
                    </button>
                    <button
                      type="button"
                      className={quietButton}
                      onClick={() => setStep("cancel")}
                    >
                      Cancel
                    </button>
                  </>
                )}
              </InvoicePaper>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
