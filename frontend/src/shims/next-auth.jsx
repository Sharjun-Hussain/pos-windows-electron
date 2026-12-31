import React, { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SIGN_IN_ERRORS } from '@/lib/signInErrors';

const isShownSignInError = (code) =>
  ['REQUIRES_2FA', 'INVALID_2FA_CODE'].includes(code) ||
  Object.hasOwn(SIGN_IN_ERRORS, code ?? '');

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      status: 'unauthenticated',
      setSession: (user, accessToken, refreshToken = null) =>
        set({
          user,
          accessToken,
          refreshToken: refreshToken ?? get().refreshToken,
          status: user && accessToken ? 'authenticated' : 'unauthenticated',
        }),
      updateUser: (patch) => {
        const current = get().user;
        if (!current || !patch) return null;
        const next = { ...current };
        if (patch.name !== undefined) next.name = patch.name;
        // null means the photo was removed.
        if (patch.image !== undefined) next.image = patch.image;
        if (patch.profile_image !== undefined) next.profile_image = patch.profile_image;
        if (patch.totp_enabled !== undefined) next.totp_enabled = patch.totp_enabled;
        if (patch.user && typeof patch.user === 'object') Object.assign(next, patch.user);
        set({ user: next });
        return next;
      },
      clearSession: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          status: 'unauthenticated',
        }),
    }),
    {
      name: 'pos-windows-auth',
    }
  )
);

export function SessionProvider({ children }) {
  return <>{children}</>;
}

function normalizeUser(rawUser) {
  if (!rawUser) return null;
  const rawRoles = Array.isArray(rawUser.roles) ? rawUser.roles : [];
  const normalizedRoles = rawRoles
    .map((r) => (typeof r === 'string' ? r : r?.name))
    .filter(Boolean);

  const permSet = new Set(Array.isArray(rawUser.permissions) ? rawUser.permissions : []);
  rawRoles.forEach((r) => {
    if (r && Array.isArray(r.permissions)) {
      r.permissions.forEach((p) => {
        const pName = typeof p === 'string' ? p : p?.name;
        if (pName) permSet.add(pName);
      });
    }
  });

  return {
    ...rawUser,
    image: rawUser.image || rawUser.profile_image || null,
    roles: normalizedRoles,
    permissions: Array.from(permSet),
  };
}

export function useSession() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const status = useAuthStore((s) => s.status);

  return useMemo(() => {
    if (status !== 'authenticated' || !user) {
      return { data: null, status: 'unauthenticated', update: async () => null };
    }
    const normalizedUser = normalizeUser(user);
    return {
      data: { user: normalizedUser, accessToken },
      status: 'authenticated',
      update: async (patch) => {
        const updated = patch ? useAuthStore.getState().updateUser(patch) : user;
        const finalUser = normalizeUser(updated || user);
        return { user: finalUser, accessToken };
      },
    };
  }, [user, accessToken, status]);
}

export async function getSession() {
  const { user, accessToken, status } = useAuthStore.getState();
  if (status !== 'authenticated' || !user) return null;
  return { user, accessToken };
}

export async function signIn(_provider, options = {}) {
  try {
    const { default: api } = await import('@/lib/axios');
    const isChallenge = Boolean(options.challenge);
    const endpoint = isChallenge ? '/auth/2fa/finish' : '/auth/login';
    const body = {
      ...(isChallenge
        ? { challenge: options.challenge }
        : {
            email: options.email || options.username,
            password: options.password,
          }),
      isDesktop: true,
      ...(options.totp_code ? { totp_code: options.totp_code } : {}),
    };
    const res = await api.post(endpoint, body);
    const payload = res.data?.data || res.data;
    const token =
      payload?.auth_token ||
      payload?.token ||
      payload?.accessToken ||
      payload?.access_token ||
      res.data?.auth_token ||
      res.data?.token ||
      res.data?.accessToken ||
      res.data?.access_token ||
      payload?.user?.token;
    const refreshToken = payload?.refresh_token || res.data?.refresh_token || null;
    const rawUser = payload?.user || payload;

    if (!token) {
      return { ok: false, error: 'Invalid login response from server', status: 401 };
    }

    const user = normalizeUser(rawUser);

    useAuthStore.getState().setSession(user, token, refreshToken);
    return { ok: true, error: null, status: 200, url: options.callbackUrl || '/' };
  } catch (err) {
    const parsed = err?.response?.data;
    const reason = parsed?.errors?.code;
    if (Object.hasOwn(SIGN_IN_ERRORS, reason ?? '')) {
      return { ok: false, error: reason, status: err?.response?.status || 403 };
    }
    if (parsed?.errors?.requires2fa) {
      const invalidTotp =
        Boolean(options?.totp_code) ||
        parsed?.errors?.invalid_totp ||
        (typeof parsed?.message === 'string' && parsed.message.includes('Invalid'));
      return {
        ok: false,
        error: invalidTotp ? 'INVALID_2FA_CODE' : 'REQUIRES_2FA',
        status: err?.response?.status || 401,
      };
    }
    const rawErr = parsed?.error;
    if (isShownSignInError(rawErr)) {
      return { ok: false, error: rawErr, status: err?.response?.status || 401 };
    }
    return { ok: false, error: 'CredentialsSignin', status: err?.response?.status || 401 };
  }
}

export async function signOut() {
  const { accessToken, refreshToken } = useAuthStore.getState();
  if (accessToken) {
    try {
      const { default: api } = await import('@/lib/axios');
      await api.post(
        '/auth/logout',
        refreshToken ? { refresh_token: refreshToken } : {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
    } catch {
      /* always finish local sign-out even if server is unreachable */
    }
  }
  useAuthStore.getState().clearSession();
  window.location.hash = '#/login';
}

