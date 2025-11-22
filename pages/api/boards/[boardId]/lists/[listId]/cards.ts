import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../../../../lib/dbConnect";
import Board from "../../../../../../models/Board";
import { getUserFromRequest } from "../../../../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {
    query: { boardId, listId },
    method,
  } = req;

  if (
    typeof boardId !== "string" ||
    !mongoose.Types.ObjectId.isValid(boardId) ||
    typeof listId !== "string" ||
    !mongoose.Types.ObjectId.isValid(listId)
  ) {
    return res.status(400).json({ message: "Invalid ids" });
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

  const { title, description, dueDate } = req.body as {
    title?: string;
    description?: string;
    dueDate?: string | null;
  };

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

  const list = board.lists.id(listId);
  if (!list) {
    return res.status(404).json({ message: "List not found" });
  }

  const position = (list.cards?.length || 0) as number;
  list.cards.push({
    title,
    description,
    dueDate: dueDate ? new Date(dueDate) : undefined,
    position,
  });

  await board.save();

  const card = list.cards[list.cards.length - 1];

  return res.status(201).json({
    card: {
      id: card._id.toString(),
      title: card.title,
      description: card.description ?? "",
      dueDate: card.dueDate ? card.dueDate.toISOString() : null,
      position: card.position ?? 0,
    },
  });
}
