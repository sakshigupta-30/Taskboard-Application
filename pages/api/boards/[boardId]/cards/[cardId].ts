import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../../../lib/dbConnect";
import Board from "../../../../../models/Board";
import { getUserFromRequest } from "../../../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const {
    query: { boardId, cardId },
    method,
  } = req;

  if (
    typeof boardId !== "string" ||
    !mongoose.Types.ObjectId.isValid(boardId) ||
    typeof cardId !== "string" ||
    !mongoose.Types.ObjectId.isValid(cardId)
  ) {
    return res.status(400).json({ message: "Invalid ids" });
  }

  if (method !== "PATCH") {
    res.setHeader("Allow", ["PATCH"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  await dbConnect();
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const { title, description, dueDate, listId } = req.body as {
    title?: string;
    description?: string;
    dueDate?: string | null;
    listId?: string;
  };

  const board: any = await Board.findOne({
    _id: boardId,
    $or: [{ owner: user._id }, { members: user._id }],
  });

  if (!board) {
    return res.status(404).json({ message: "Board not found" });
  }

  let sourceList: any | null = null;
  let card: any | null = null;

  for (const list of board.lists || []) {
    const found = list.cards.id(cardId);
    if (found) {
      sourceList = list;
      card = found;
      break;
    }
  }

  if (!sourceList || !card) {
    return res.status(404).json({ message: "Card not found" });
  }

  if (title !== undefined) card.title = title;
  if (description !== undefined) card.description = description;
  if (dueDate !== undefined) {
    card.dueDate = dueDate ? new Date(dueDate) : undefined;
  }

  if (listId && listId !== sourceList._id.toString()) {
    const targetList = board.lists.id(listId);
    if (!targetList) {
      return res.status(404).json({ message: "Target list not found" });
    }

    const cardObject = card.toObject();
    sourceList.cards.id(cardId)?.deleteOne();
    targetList.cards.push(cardObject);
  }

  await board.save();

  return res.status(200).json({ message: "Updated" });
}
