import React, { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      status: 'unauthenticated',
      setSession: (user, accessToken) =>
        set({
          user,
          accessToken,
          status: user && accessToken ? 'authenticated' : 'unauthenticated',
        }),
      clearSession: () =>
        set({
          user: null,
          accessToken: null,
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
      update: async () => ({ user: normalizedUser, accessToken }),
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
    const res = await api.post('/auth/login', {
      email: options.email || options.username,
      password: options.password,
      isDesktop: true,
      ...(options.totp_code ? { totp_code: options.totp_code } : {}),
    });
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
    const rawUser = payload?.user || payload;

    if (!token) {
      return { ok: false, error: 'Invalid login response from server', status: 401 };
    }

    const user = normalizeUser(rawUser);

    useAuthStore.getState().setSession(user, token);
    return { ok: true, error: null, status: 200, url: options.callbackUrl || '/' };
  } catch (err) {
    const msg = err?.response?.data?.message || err.message || 'Invalid credentials';
    return { ok: false, error: msg, status: err?.response?.status || 401 };
  }
}

export async function signOut() {
  useAuthStore.getState().clearSession();
  window.location.hash = '#/login';
}

