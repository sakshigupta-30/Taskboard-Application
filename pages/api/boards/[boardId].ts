import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../lib/dbConnect";
import Board from "../../../models/Board";
import { getUserFromRequest } from "../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {
    query: { boardId },
    method,
  } = req;

  if (typeof boardId !== "string" || !mongoose.Types.ObjectId.isValid(boardId)) {
    return res.status(400).json({ message: "Invalid board id" });
  }

  await dbConnect();
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  switch (method) {
    case "GET": {
      const board: any = await Board.findOne({
        _id: boardId,
        $or: [{ owner: user._id }, { members: user._id }],
      }).lean();

      if (!board) {
        return res.status(404).json({ message: "Board not found" });
      }

      return res.status(200).json({
        board: {
          id: board._id.toString(),
          title: board.title,
          description: board.description ?? "",
          owner: board.owner?.toString?.() ?? null,
          members: (board.members || []).map((m: any) => m.toString()),
          lists: (board.lists || []).map((list: any) => ({
            id: list._id.toString(),
            title: list.title,
            position: list.position ?? 0,
            cards: (list.cards || []).map((card: any) => ({
              id: card._id.toString(),
              title: card.title,
              description: card.description ?? "",
              dueDate: card.dueDate ? new Date(card.dueDate).toISOString() : null,
            })),
          })),
        },
      });
    }
    default: {
      res.setHeader("Allow", ["GET"]);
      return res.status(405).json({ message: "Method not allowed" });
    }
  }
}
