"use client";

import { createContext, useContext } from "react";
import { usePart } from "@/components/profile/parts";

const PlanContext = createContext(null);

/** Loads the plan once for all subscription pages, so moving between them is instant. */
export function PlanProvider({ children }) {
  const part = usePart("/billing/overview");
  return <PlanContext.Provider value={part}>{children}</PlanContext.Provider>;
}

export const usePlan = () => useContext(PlanContext);
