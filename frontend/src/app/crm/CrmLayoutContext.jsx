"use client";

import React, { createContext, useContext, useState } from "react";

const CrmLayoutContext = createContext();

export function CrmLayoutProvider({ children }) {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);

  return (
    <CrmLayoutContext.Provider value={{ isSidebarExpanded, setIsSidebarExpanded }}>
      {children}
    </CrmLayoutContext.Provider>
  );
}

export function useCrmLayout() {
  return useContext(CrmLayoutContext);
}
