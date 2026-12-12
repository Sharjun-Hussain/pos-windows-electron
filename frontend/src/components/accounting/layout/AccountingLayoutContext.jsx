"use client";

import React, { createContext, useContext, useState } from "react";

const AccountingLayoutContext = createContext({
  isSidebarExpanded: true,
  setIsSidebarExpanded: () => {},
  isMobileSidebarOpen: false,
  setIsMobileSidebarOpen: () => {},
  selectedPeriod: "FY_ACTIVE",
  setSelectedPeriod: () => {},
  branchFilter: "all",
  setBranchFilter: () => {},
});

export function AccountingLayoutProvider({ children }) {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState("FY_ACTIVE");
  const [branchFilter, setBranchFilter] = useState("all");

  return (
    <AccountingLayoutContext.Provider
      value={{
        isSidebarExpanded,
        setIsSidebarExpanded,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        selectedPeriod,
        setSelectedPeriod,
        branchFilter,
        setBranchFilter,
      }}
    >
      {children}
    </AccountingLayoutContext.Provider>
  );
}

export function useAccountingLayout() {
  return useContext(AccountingLayoutContext);
}

