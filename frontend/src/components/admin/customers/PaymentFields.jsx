"use client";

import { CreditCard, FileText } from "lucide-react";
import { formatLkr } from "@/lib/platform";
import { Field, MoneyInput } from "../plans/shared";
import { Choice, IconInput, StyledSelect } from "./shared";

export const BLANK_PAYMENT = {
  amount: "",
  payment_status: "Paid",
  payment_method: "Bank Transfer",
  notes: "",
};

/** The payment written in the customer's history. Empty amount = the bill. */
export default function PaymentFields({ value, onChange, total, lifetime }) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      <Field
        label="Amount"
        htmlFor="pay-amount"
        required={lifetime}
        optional={!lifetime}
        hint={
          lifetime
            ? "The agreed amount for the whole licence."
            : "Leave empty to use the calculated total."
        }
      >
        <MoneyInput
          id="pay-amount"
          required={lifetime}
          value={value.amount}
          onChange={(e) => onChange({ amount: e.target.value })}
          placeholder={
            lifetime || total === undefined ? "" : formatLkr(total).slice(3)
          }
        />
      </Field>
      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-foreground">
          Payment status
        </p>
        <Choice
          label="Payment"
          value={value.payment_status}
          onChange={(payment_status) => onChange({ payment_status })}
          options={[
            { id: "Paid", label: "Paid" },
            { id: "Pending", label: "Pending" },
          ]}
        />
      </div>
      <Field label="Payment method" htmlFor="pay-method">
        <StyledSelect
          icon={CreditCard}
          id="pay-method"
          value={value.payment_method}
          onChange={(e) => onChange({ payment_method: e.target.value })}
        >
          {["Bank Transfer", "Cash", "Card", "Cheque", "Other"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </StyledSelect>
      </Field>
      <Field label="Reference note" htmlFor="pay-note" optional>
        <IconInput
          icon={FileText}
          id="pay-note"
          maxLength={500}
          value={value.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Receipt number or transfer reference"
        />
      </Field>
    </div>
  );
}
