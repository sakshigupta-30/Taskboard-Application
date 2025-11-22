import { IBoard } from "../models/Board";

export interface DueDateSuggestion {
  cardId: string;
  cardTitle: string;
  listTitle: string;
  suggestedDueDate: string;
  reason: string;
}

export interface MovementSuggestion {
  cardId: string;
  cardTitle: string;
  fromListTitle: string;
  toListTitle: string;
  reason: string;
}

export interface RelatedCardsSuggestion {
  cardIds: string[];
  titles: string[];
  reason: string;
}

export interface BoardRecommendations {
  dueDateSuggestions: DueDateSuggestion[];
  movementSuggestions: MovementSuggestion[];
  relatedCardSuggestions: RelatedCardsSuggestion[];
}

function getText(card: any): string {
  return `${card.title || ""} ${card.description || ""}`.toLowerCase();
}

function suggestDueDate(card: any): { days: number; reason: string } | null {
  const text = getText(card);

  if (card.dueDate) return null;

  if (/today|tonight/.test(text)) {
    return { days: 0, reason: "Mentions today/tonight" };
  }
  if (/tomorrow/.test(text)) {
    return { days: 1, reason: "Mentions tomorrow" };
  }
  if (/(next week|coming week)/.test(text)) {
    return { days: 7, reason: "Mentions next week" };
  }
  if (/(urgent|asap|immediately|right away)/.test(text)) {
    return { days: 1, reason: "Marked as urgent" };
  }
  if (/(this week|soon)/.test(text)) {
    return { days: 3, reason: "Mentions this week/soon" };
  }
  if (/(someday|eventually|low priority)/.test(text)) {
    return { days: 14, reason: "Marked as low priority" };
  }

  return { days: 5, reason: "No due date set; suggesting 5 days from now" };
}

function classifyList(title: string): "todo" | "progress" | "done" | "other" {
  const t = title.toLowerCase();
  if (/(todo|to do|backlog|icebox|ideas)/.test(t)) return "todo";
  if (/(progress|doing|active|ongoing|working)/.test(t)) return "progress";
  if (/(done|complete|completed|finished|closed)/.test(t)) return "done";
  return "other";
}

function inferCardStage(card: any): {
  stage: "todo" | "progress" | "done" | "unknown";
  keyword?: string;
} {
  const text = getText(card);

  if (/(done|completed|fixed|merged|finished)/.test(text)) {
    return { stage: "done", keyword: "completed" };
  }
  if (/(in progress|started|starting|working on|implementing|coding|draft)/.test(text)) {
    return { stage: "progress", keyword: "in progress" };
  }
  if (/(blocked|waiting|pending|on hold)/.test(text)) {
    return { stage: "todo", keyword: "blocked/pending" };
  }

  return { stage: "unknown" };
}

const STOP_WORDS = new Set([
  "this",
  "that",
  "with",
  "from",
  "into",
  "about",
  "task",
  "card",
  "project",
  "issue",
  "work",
  "story",
  "feature",
  "board",
  "list",
  "bug",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));
}

export function generateRecommendations(board: IBoard): BoardRecommendations {
  const dueDateSuggestions: DueDateSuggestion[] = [];
  const movementSuggestions: MovementSuggestion[] = [];
  const relatedCardSuggestions: RelatedCardsSuggestion[] = [];

  const lists = (board.lists || []) as any[];

  const listTypeById: Record<string, "todo" | "progress" | "done" | "other"> = {};
  for (const list of lists) {
    listTypeById[list._id.toString()] = classifyList(list.title || "");
  }

  const cardsFlat: {
    card: any;
    listId: string;
    listTitle: string;
  }[] = [];

  for (const list of lists) {
    for (const card of list.cards || []) {
      cardsFlat.push({
        card,
        listId: list._id.toString(),
        listTitle: list.title || "",
      });

      const suggestion = suggestDueDate(card);
      if (suggestion) {
        const now = new Date();
        const suggested = new Date(now.getTime());
        suggested.setDate(now.getDate() + suggestion.days);

        dueDateSuggestions.push({
          cardId: card._id.toString(),
          cardTitle: card.title || "Untitled",
          listTitle: list.title || "",
          suggestedDueDate: suggested.toISOString(),
          reason: suggestion.reason,
        });
      }
    }
  }

  const hasTodoList = Object.values(listTypeById).includes("todo");
  const hasProgressList = Object.values(listTypeById).includes("progress");
  const hasDoneList = Object.values(listTypeById).includes("done");

  for (const item of cardsFlat) {
    const { card, listId, listTitle } = item;
    const currentType = listTypeById[listId] ?? "other";
    const inferred = inferCardStage(card);

    if (inferred.stage === "unknown") continue;

    let targetType: "todo" | "progress" | "done" | null = null;

    if (inferred.stage === "progress" && hasProgressList) targetType = "progress";
    if (inferred.stage === "done" && hasDoneList) targetType = "done";
    if (inferred.stage === "todo" && hasTodoList) targetType = "todo";

    if (!targetType || targetType === currentType) continue;

    const targetList = lists.find(
      (l) => listTypeById[l._id.toString()] === targetType
    );

    if (!targetList) continue;

    movementSuggestions.push({
      cardId: card._id.toString(),
      cardTitle: card.title || "Untitled",
      fromListTitle: listTitle || "",
      toListTitle: targetList.title || "",
      reason:
        inferred.stage === "progress"
          ? "Description suggests work has started (e.g. 'started', 'in progress')."
          : inferred.stage === "done"
          ? "Description suggests the task is completed."
          : "Description suggests the task is blocked/pending.",
    });
  }

  const tokenMap: { cardId: string; title: string; tokens: string[] }[] = cardsFlat.map(
    ({ card }) => ({
      cardId: card._id.toString(),
      title: card.title || "Untitled",
      tokens: tokenize(getText(card)),
    })
  );

  for (let i = 0; i < tokenMap.length; i++) {
    for (let j = i + 1; j < tokenMap.length; j++) {
      const a = tokenMap[i];
      const b = tokenMap[j];
      const setA = new Set(a.tokens);
      const shared = b.tokens.filter((t) => setA.has(t));
      if (shared.length >= 2) {
        relatedCardSuggestions.push({
          cardIds: [a.cardId, b.cardId],
          titles: [a.title, b.title],
          reason: `Cards share keywords: ${shared.slice(0, 3).join(", ")}`,
        });
      }
    }
  }

  return {
    dueDateSuggestions,
    movementSuggestions,
    relatedCardSuggestions: relatedCardSuggestions.slice(0, 10),
  };
}
