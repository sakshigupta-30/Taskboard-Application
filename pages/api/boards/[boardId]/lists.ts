import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../../lib/dbConnect";
import Board from "../../../../models/Board";
import { getUserFromRequest } from "../../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {
    query: { boardId },
    method,
  } = req;

  if (typeof boardId !== "string" || !mongoose.Types.ObjectId.isValid(boardId)) {
    return res.status(400).json({ message: "Invalid board id" });
  }

  if (method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  await dbConnect();
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const { title } = req.body as { title?: string };

  if (!title) {
    return res.status(400).json({ message: "Title is required" });
  }

  const board: any = await Board.findOne({
    _id: boardId,
    $or: [{ owner: user._id }, { members: user._id }],
  });

  if (!board) {
    return res.status(404).json({ message: "Board not found" });
  }

  const position = (board.lists?.length || 0) as number;
  board.lists.push({ title, position, cards: [] });
  await board.save();

  const list = board.lists[board.lists.length - 1];

  return res.status(201).json({
    list: {
      id: list._id.toString(),
      title: list.title,
      position: list.position ?? 0,
      cards: [],
    },
  });
}
