"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

const HrmLayoutContext = createContext({
  collapsed: false,
  setCollapsed: () => {},
  mobileOpen: false,
  setMobileOpen: () => {},
  favorites: [],
  toggleFavorite: () => {},
  recents: [],
  pushRecent: () => {},
});

const read = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};

export function HrmLayoutProvider({ children }) {
  const [collapsed, setCollapsedState] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [recents, setRecents] = useState([]);

  useEffect(() => {
    setCollapsedState(read("hrm:nav-collapsed", false));
    setFavorites(read("hrm:nav-favs", []));
    setRecents(read("hrm:nav-recent", []));
  }, []);

  const setCollapsed = useCallback((v) => {
    setCollapsedState((prev) => {
      const next = typeof v === "function" ? v(prev) : v;
      try {
        localStorage.setItem("hrm:nav-collapsed", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((path) => {
    setFavorites((prev) => {
      const next = prev.includes(path)
        ? prev.filter((p) => p !== path)
        : [...prev, path];
      try {
        localStorage.setItem("hrm:nav-favs", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const pushRecent = useCallback((path, label) => {
    setRecents((prev) => {
      const next = [
        { path, label },
        ...prev.filter((r) => r.path !== path),
      ].slice(0, 4);
      try {
        localStorage.setItem("hrm:nav-recent", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return (
    <HrmLayoutContext.Provider
      value={{
        collapsed,
        setCollapsed,
        mobileOpen,
        setMobileOpen,
        favorites,
        toggleFavorite,
        recents,
        pushRecent,
      }}
    >
      {children}
    </HrmLayoutContext.Provider>
  );
}

export function useHrmLayout() {
  return useContext(HrmLayoutContext);
}
