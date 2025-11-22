import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../../lib/dbConnect";
import Board from "../../../../models/Board";
import { getUserFromRequest } from "../../../../lib/auth";
import { generateRecommendations } from "../../../../lib/recommendations";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {
    query: { boardId },
    method,
  } = req;

  if (typeof boardId !== "string" || !mongoose.Types.ObjectId.isValid(boardId)) {
    return res.status(400).json({ message: "Invalid board id" });
  }

  if (method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  await dbConnect();
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const board: any = await Board.findOne({
    _id: boardId,
    $or: [{ owner: user._id }, { members: user._id }],
  }).lean();

  if (!board) {
    return res.status(404).json({ message: "Board not found" });
  }

  const recommendations = generateRecommendations(board as any);
  return res.status(200).json({ recommendations });
}
