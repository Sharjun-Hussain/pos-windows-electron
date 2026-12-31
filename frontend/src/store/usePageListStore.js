import { create } from "zustand";

/** The pages in the side menu, already cut to what this person may open. The search reads them. */
export const usePageListStore = create((set) => ({
  sections: [],
  setSections: (sections) => set({ sections }),
}));
