export const BRANCH_ID_COOKIE = 'selected_branch_id';

const COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

/** Read the selected branch id from cookie or localStorage (supports file:// Electron builds). */
export function getBranchIdClient() {
  if (typeof window === 'undefined') return '';
  try {
    if (typeof document !== 'undefined' && document.cookie) {
      const row = document.cookie
        .split('; ')
        .find((item) => item.startsWith(`${BRANCH_ID_COOKIE}=`));
      if (row) return decodeURIComponent(row.slice(BRANCH_ID_COOKIE.length + 1));
    }
    return window.localStorage.getItem(BRANCH_ID_COOKIE) || '';
  } catch {
    return '';
  }
}

/** Save the selected branch id to both localStorage and document.cookie. */
export function setBranchIdClient(id) {
  if (typeof window === 'undefined') return;
  const value = id == null ? '' : String(id);
  try {
    if (value) {
      window.localStorage.setItem(BRANCH_ID_COOKIE, value);
    } else {
      window.localStorage.removeItem(BRANCH_ID_COOKIE);
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof document !== 'undefined') {
      document.cookie = `${BRANCH_ID_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${value ? COOKIE_MAX_AGE : 0}; SameSite=Lax`;
    }
  } catch {
    /* ignore */
  }
}
