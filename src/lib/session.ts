import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

export const OWNER_COOKIE = "td_owner";

export async function getOwnerToken(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(OWNER_COOKIE)?.value;
  return value && /^[a-f0-9]{48}$/.test(value) ? value : null;
}

export function newOwnerToken(): string {
  return randomBytes(24).toString("hex");
}

const secureCookie = process.env.NODE_ENV === "production";

export const ownerCookieOptions = {
  httpOnly: true,
  sameSite: secureCookie ? ("none" as const) : ("lax" as const),
  secure: secureCookie,
  partitioned: secureCookie,
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};