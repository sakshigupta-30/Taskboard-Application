import mongoose, {
  Schema,
  Document,
  Model,
  Types,
} from "mongoose";

export interface ICard extends Document {
  title: string;
  description?: string;
  dueDate?: Date;
  position: number;
  createdBy?: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  status?: string;
}

export interface IList extends Document {
  title: string;
  position: number;
  cards: Types.DocumentArray<ICard>;
}

export interface IBoard extends Document {
  title: string;
  description?: string;
  owner: Types.ObjectId;
  members: Types.ObjectId[];
  lists: Types.DocumentArray<IList>;
  createdAt: Date;
  updatedAt: Date;
}

const CardSchema = new Schema<ICard>(
  {
    title: { type: String, required: true },
    description: { type: String },
    dueDate: { type: Date },
    position: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String },
  },
  { _id: true, timestamps: true }
);

const ListSchema = new Schema<IList>(
  {
    title: { type: String, required: true },
    position: { type: Number, default: 0 },
    cards: [CardSchema],
  },
  { _id: true }
);

const BoardSchema = new Schema<IBoard>(
  {
    title: { type: String, required: true },
    description: { type: String },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
    lists: [ListSchema],
  },
  { timestamps: true }
);

const Board: Model<IBoard> =
  mongoose.models.Board || mongoose.model<IBoard>("Board", BoardSchema);

export default Board;
