"use client";

import useSWR from "swr";
import { CANONICAL_INDUSTRIES, CANONICAL_SALES_MODELS } from "@/lib/taxonomy";

const fetcher = async (url) => {
  const response = await fetch(url);
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.status !== "success") {
    throw new Error(body?.message || "Unable to load tenant taxonomy");
  }
  return body.data;
};

/** DB-backed taxonomy with static fallback so forms never render empty offline. */
export function useTenantTaxonomy() {
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
  const { data, error, isLoading } = useSWR(`${base}/taxonomy`, fetcher, {
    revalidateOnFocus: false,
  });

  return {
    industries: data?.industries?.length
      ? data.industries
      : CANONICAL_INDUSTRIES,
    salesModels: data?.salesModels?.length
      ? data.salesModels
      : CANONICAL_SALES_MODELS,
    isLoading,
    error,
  };
}
