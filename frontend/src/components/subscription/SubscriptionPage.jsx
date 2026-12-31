"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Failed, Section, usePart, Waiting } from "@/components/profile/parts";
import InvoicePaper from "./InvoicePaper";
import { usePlan } from "./PlanContext";
import { Overview } from "./Subscription";

function OneInvoice({ id }) {
  const { data, failed, load } = usePart(
    `/billing/invoices/${encodeURIComponent(id)}`,
  );
  return (
    <>
      <Link
        href="/subscription"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to subscription
      </Link>
      {data ? (
        <div className="max-w-4xl">
          <InvoicePaper invoice={data} />
        </div>
      ) : (
        <Section title="Invoice">
          {failed ? <Failed onRetry={load} /> : <Waiting rows={4} />}
        </Section>
      )}
    </>
  );
}

export default function SubscriptionPage() {
  const invoice = useSearchParams().get("invoice");
  const plan = usePlan();
  return (
    <div className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-foreground">
        Subscription
      </h1>
      {invoice ? (
        <OneInvoice key={invoice} id={invoice} />
      ) : (
        <Overview part={plan} />
      )}
    </div>
  );
}
