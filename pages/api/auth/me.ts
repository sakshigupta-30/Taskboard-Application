import type { NextApiRequest, NextApiResponse } from "next";
import dbConnect from "../../../lib/dbConnect";
import { getUserFromRequest } from "../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  await dbConnect();
  const user = await getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  return res.status(200).json({
    user: {
      id: (user._id as any).toString(),
      name: user.name,
      email: user.email,
    },
  });
}
