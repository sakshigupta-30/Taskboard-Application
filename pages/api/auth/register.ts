import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import dbConnect from "../../../lib/dbConnect";
import User from "../../../models/User";
import { setAuthCookie, signUserToken } from "../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { name, email, password } = req.body as {
    name?: string;
    email?: string;
    password?: string;
  };

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  await dbConnect();

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ message: "User with this email already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });
  const token = signUserToken(user);
  setAuthCookie(res, token);

  return res.status(201).json({
    user: {
      id: (user._id as any).toString(),
      name: user.name,
      email: user.email,
    },
  });
}
