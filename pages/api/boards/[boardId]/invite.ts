import type { NextApiRequest, NextApiResponse } from "next";
import mongoose from "mongoose";
import dbConnect from "../../../../lib/dbConnect";
import Board from "../../../../models/Board";
import User from "../../../../models/User";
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

  const { email } = req.body as { email?: string };

  if (!email) {
    return res.status(400).json({ message: "Email is required" });
  }

  const board: any = await Board.findOne({
    _id: boardId,
    $or: [{ owner: user._id }, { members: user._id }],
  });

  if (!board) {
    return res.status(404).json({ message: "Board not found" });
  }

  const invitee = await User.findOne({ email });
  if (!invitee) {
    return res.status(404).json({
      message: "User with this email was not found. Ask them to sign up first.",
    });
  }

  const alreadyMember = (board.members || []).some((m: any) =>
    m.toString() === (invitee._id as any).toString()
  );

  if (!alreadyMember) {
    board.members.push(invitee._id);
    await board.save();
  }

  return res.status(200).json({
    boardId: board._id.toString(),
    invitedUser: {
      id: (invitee._id as any).toString(),
      email: invitee.email,
      name: invitee.name,
    },
  });
}
