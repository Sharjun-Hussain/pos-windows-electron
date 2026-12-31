"use client";

import { Building2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { usePlatform } from "@/lib/platform";
import {
  normalizeToCanonicalIndustry,
  normalizeToCanonicalSalesModel,
} from "@/lib/taxonomy";
import { useSave } from "../plans/shared";
import {
  AdminPage,
  Blank,
  LoadError,
  Panel,
  primaryButton,
  quietButton,
} from "../ui";
import BusinessFields, { BLANK_BUSINESS } from "./BusinessFields";

const fromCustomer = (org) => ({
  ...Object.fromEntries(
    Object.keys(BLANK_BUSINESS).map((k) => [k, org[k] ?? ""]),
  ),
  industry_key:
    org.industry_key || normalizeToCanonicalIndustry(org.business_type),
  sales_model:
    org.sales_model || normalizeToCanonicalSalesModel(org.business_mode),
});

function EditForm({ org }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { save, busy } = useSave();
  const [start] = useState(() => fromCustomer(org));
  const [value, setValue] = useState(start);
  const [logo, setLogo] = useState(null);
  const back = `/admin/customers?open=${org.id}`;

  const submit = async (e) => {
    e.preventDefault();
    const body = new FormData();
    // Only what changed, so nothing else about the customer is touched.
    for (const [k, v] of Object.entries(value))
      if (k !== "email" && v !== start[k]) body.append(k, v);
    if (logo) body.append("logo", logo);
    if ([...body.keys()].length === 0) return router.push(back);
    if (!(await save("PUT", `/organizations/${org.id}`, body, "Details saved")))
      return;
    // Forget the old details, or the next page would show them first.
    mutate(
      (key) =>
        Array.isArray(key) &&
        key[0] === "platform" &&
        /^\/(organizations|platform)\//.test(key[1] || ""),
      undefined,
      { revalidate: false },
    );
    router.push(back);
  };

  return (
    <form onSubmit={submit}>
      <Panel title="The business" icon={Building2}>
        <BusinessFields
          value={value}
          onChange={(c) => setValue((v) => ({ ...v, ...c }))}
          logo={logo}
          onLogo={setLogo}
          savedLogo={org.logo}
          lockEmail
        />
      </Panel>
      <p className="mt-3 text-[12px] text-muted-foreground">
        Plan, price, add-ons and modules are on the customer's own page.
      </p>
      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 flex justify-end gap-2 border-t border-border bg-background px-4 py-3 sm:-mx-5 sm:px-5 lg:-mx-6 lg:-mb-5 lg:px-6">
        <Link href={back} className={quietButton}>
          Cancel
        </Link>
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

export default function CustomerEdit({ id }) {
  const { data, error, reload, refreshing } = usePlatform(
    `/organizations/${id}`,
    { revalidateIfStale: true, dedupingInterval: 0 },
  );
  // Taken once, so a background reload never replaces what is being typed.
  const [org, setOrg] = useState(null);
  useEffect(() => {
    if (data && !refreshing && !org) setOrg(data);
  }, [data, refreshing, org]);
  return (
    <AdminPage
      title={org ? `Edit ${org.name}` : "Edit customer"}
      icon={Building2}
      maxWidth="max-w-[860px]"
    >
      {error && !org ? (
        <LoadError error={error} onRetry={reload} />
      ) : org ? (
        <EditForm org={org} />
      ) : (
        <Blank className="h-96" />
      )}
    </AdminPage>
  );
}
