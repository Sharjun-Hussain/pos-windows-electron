import { signOut } from "next-auth/react";

/**
 * Global App Logout helper — revokes active database Refresh Tokens
 * before destroying NextAuth client session.
 */
export async function handleAppLogout(session, options = {}) {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    const token = session?.accessToken;
    const refreshToken = session?.refreshToken;

    if (apiUrl && (token || refreshToken)) {
      await fetch(`${apiUrl}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          refresh_token: refreshToken || "",
        }),
      }).catch((e) => console.error("[Logout API Error]", e));
    }
  } catch (err) {
    console.error("[Logout Exception]", err);
  } finally {
    await signOut({ callbackUrl: options.callbackUrl || "/login" });
  }
}
