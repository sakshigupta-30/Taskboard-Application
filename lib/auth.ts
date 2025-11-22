import type { NextApiRequest, NextApiResponse } from "next";
import jwt from "jsonwebtoken";
import User, { IUser } from "../models/User";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

export interface AuthTokenPayload {
  sub: string;
  email: string;
}

export function signUserToken(user: IUser) {
  const payload: AuthTokenPayload = {
    sub: (user._id as any).toString(),
    email: user.email,
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(token: string | undefined): AuthTokenPayload | null {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined) {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const [key, ...rest] = pair.trim().split("=");
    if (!key) continue;
    cookies[key] = decodeURIComponent(rest.join("="));
  }

  return cookies;
}

export async function getUserFromRequest(req: NextApiRequest) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies["token"];
  const payload = verifyToken(token);
  if (!payload) return null;

  const user = await User.findById(payload.sub);
  return user;
}

export function setAuthCookie(res: NextApiResponse, token: string) {
  const maxAge = 7 * 24 * 60 * 60; // 7 days
  res.setHeader(
    "Set-Cookie",
    `token=${token}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Lax`
  );
}
