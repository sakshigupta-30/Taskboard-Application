import type { NextApiRequest, NextApiResponse } from "next";
import dbConnect from "../../../lib/dbConnect";
import Board from "../../../models/Board";
import { getUserFromRequest } from "../../../lib/auth";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { method } = req;

  await dbConnect();
  const user = await getUserFromRequest(req);

  if (!user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  switch (method) {
    case "GET": {
      const boards = await Board.find({
        $or: [{ owner: user._id }, { members: user._id }],
      })
        .sort({ updatedAt: -1 })
        .lean();

      return res.status(200).json({
        boards: boards.map((b: any) => ({
          id: b._id.toString(),
          title: b.title,
          description: b.description ?? "",
        })),
      });
    }
    case "POST": {
      const { title, description } = req.body as {
        title?: string;
        description?: string;
      };

      if (!title) {
        return res.status(400).json({ message: "Title is required" });
      }

      const board = await Board.create({
        title,
        description,
        owner: user._id,
        members: [user._id],
        lists: [
          { title: "To Do", position: 0, cards: [] },
          { title: "In Progress", position: 1, cards: [] },
          { title: "Done", position: 2, cards: [] },
        ],
      });

      return res.status(201).json({
        board: {
          id: (board._id as any).toString(),
          title: board.title,
          description: board.description ?? "",
        },
      });
    }
    default: {
      res.setHeader("Allow", ["GET", "POST"]);
      return res.status(405).json({ message: "Method not allowed" });
    }
  }
}
