import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import AppLayout from "../../components/AppLayout";
import { fetchJson } from "../../lib/fetcher";

interface CardDto {
  id: string;
  title: string;
  description: string;
  dueDate: string | null;
}

interface ListDto {
  id: string;
  title: string;
  position: number;
  cards: CardDto[];
}

interface BoardDto {
  id: string;
  title: string;
  description: string;
  lists: ListDto[];
}

interface RecommendationsDto {
  dueDateSuggestions: {
    cardId: string;
    cardTitle: string;
    listTitle: string;
    suggestedDueDate: string;
    reason: string;
  }[];
  movementSuggestions: {
    cardId: string;
    cardTitle: string;
    fromListTitle: string;
    toListTitle: string;
    reason: string;
  }[];
  relatedCardSuggestions: {
    cardIds: string[];
    titles: string[];
    reason: string;
  }[];
}

export default function BoardPage() {
  const router = useRouter();
  const { id } = router.query;

  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [board, setBoard] = useState<BoardDto | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationsDto | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [newListTitle, setNewListTitle] = useState("");
  const [newCardTitleByList, setNewCardTitleByList] = useState<Record<string, string>>(
    {}
  );
  const [newCardDescByList, setNewCardDescByList] = useState<Record<string, string>>(
    {}
  );

  useEffect(() => {
    if (!id || typeof id !== "string") return;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const me = await fetchJson("/api/auth/me");
        setUserEmail(me.user.email);
        const data = await fetchJson(`/api/boards/${id}`);
        setBoard(data.board);
        const rec = await fetchJson(`/api/boards/${id}/recommendations`);
        setRecommendations(rec.recommendations);
      } catch (err: any) {
        if (err.status === 401) {
          router.replace("/auth/login");
          return;
        }
        setError(err.message || "Failed to load board");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, router]);

  async function handleLogout() {
    try {
      await fetchJson("/api/auth/logout", { method: "POST" });
    } catch {
    } finally {
      router.replace("/auth/login");
    }
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!id || typeof id !== "string" || !inviteEmail.trim()) return;
    setError(null);
    try {
      await fetchJson(`/api/boards/${id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      setInviteEmail("");
    } catch (err: any) {
      setError(err.message || "Failed to invite user");
    }
  }

  async function handleCreateList(e: FormEvent) {
    e.preventDefault();
    if (!id || typeof id !== "string" || !newListTitle.trim()) return;
    setError(null);
    try {
      const data = await fetchJson(`/api/boards/${id}/lists`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newListTitle.trim() }),
      });
      setBoard((prev) =>
        prev
          ? { ...prev, lists: [...prev.lists, data.list].sort((a, b) => a.position - b.position) }
          : prev
      );
      setNewListTitle("");
    } catch (err: any) {
      setError(err.message || "Failed to create list");
    }
  }

  async function handleCreateCard(listId: string) {
    if (!id || typeof id !== "string") return;
    const title = (newCardTitleByList[listId] || "").trim();
    const description = (newCardDescByList[listId] || "").trim();
    if (!title) return;
    setError(null);
    try {
      const data = await fetchJson(`/api/boards/${id}/lists/${listId}/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      });
      setBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === listId ? { ...l, cards: [...l.cards, data.card] } : l
          ),
        };
      });
      setNewCardTitleByList((prev) => ({ ...prev, [listId]: "" }));
      setNewCardDescByList((prev) => ({ ...prev, [listId]: "" }));
      const rec = await fetchJson(`/api/boards/${id}/recommendations`);
      setRecommendations(rec.recommendations);
    } catch (err: any) {
      setError(err.message || "Failed to create card");
    }
  }

  if (loading || !board) {
    return (
      <AppLayout userEmail={userEmail} onLogout={handleLogout}>
        <p>Loading board...</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout userEmail={userEmail} onLogout={handleLogout}>
      <div className="board-layout">
        <div className="board-main">
          <div className="board-header">
            <div>
              <h1 className="board-header-title">{board.title}</h1>
              {board.description && (
                <p className="board-header-description">{board.description}</p>
              )}
            </div>
            <form onSubmit={handleInvite} className="board-invite-form">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite user by email"
                className="form-input board-invite-input"
              />
              <button type="submit" className="button button--ghost">
                Invite
              </button>
            </form>
          </div>

          <form onSubmit={handleCreateList} className="board-newlist-form">
            <input
              type="text"
              value={newListTitle}
              onChange={(e) => setNewListTitle(e.target.value)}
              placeholder="Add list (e.g. Backlog, In Progress, Done)"
              className="form-input"
            />
            <button type="submit" className="button button--primary">
              Add list
            </button>
          </form>

          {error && <p className="form-error">{error}</p>}

          <div className="board-lists">
            {board.lists
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((list) => (
                <div key={list.id} className="board-list">
                  <div className="board-list-header">
                    <h2 className="board-list-title">{list.title}</h2>
                    <span className="board-list-meta">
                      {list.cards.length} cards
                    </span>
                  </div>
                  <div className="board-list-cards">
                    {list.cards.map((card) => (
                      <div key={card.id} className="board-card-item">
                        <div className="board-card-title-main">{card.title}</div>
                        {card.description && (
                          <p className="board-card-text line-clamp-3">
                            {card.description}
                          </p>
                        )}
                        {card.dueDate && (
                          <p className="board-card-meta-line">
                            Due {new Date(card.dueDate).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="board-newcard">
                    <input
                      type="text"
                      value={newCardTitleByList[list.id] || ""}
                      onChange={(e) =>
                        setNewCardTitleByList((prev) => ({
                          ...prev,
                          [list.id]: e.target.value,
                        }))
                      }
                      placeholder="Card title"
                      className="form-input board-newcard-input"
                    />
                    <textarea
                      value={newCardDescByList[list.id] || ""}
                      onChange={(e) =>
                        setNewCardDescByList((prev) => ({
                          ...prev,
                          [list.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional description"
                      rows={2}
                      className="form-textarea board-newcard-textarea"
                    />
                    <button
                      type="button"
                      onClick={() => handleCreateCard(list.id)}
                      className="button button--ghost"
                    >
                      Add card
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>

        <aside className="board-recommendations">
          <h2 className="board-recommendations-title">Recommendations</h2>
          {!recommendations && (
            <p className="board-recommendations-empty">Loading recommendations...</p>
          )}
          {recommendations && (
            <div className="space-y-4">
              <section>
                <h3 className="board-recommendations-section-title">
                  Suggested due dates
                </h3>
                {recommendations.dueDateSuggestions.length === 0 && (
                  <p className="board-recommendations-empty">
                    No suggestions right now.
                  </p>
                )}
                <ul className="board-recommendations-list">
                  {recommendations.dueDateSuggestions.map((s) => (
                    <li key={s.cardId} className="board-recommendations-item">
                      <div className="board-recommendations-item-title">
                        {s.cardTitle}
                      </div>
                      <p className="board-recommendations-item-text">
                        Suggest due {new Date(s.suggestedDueDate).toLocaleDateString()} in
                        list "{s.listTitle}".
                      </p>
                      <p className="board-recommendations-item-subtext">{s.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="board-recommendations-section-title">
                  Suggested list movement
                </h3>
                {recommendations.movementSuggestions.length === 0 && (
                  <p className="board-recommendations-empty">
                    No movement suggestions right now.
                  </p>
                )}
                <ul className="board-recommendations-list">
                  {recommendations.movementSuggestions.map((s) => (
                    <li key={s.cardId} className="board-recommendations-item">
                      <div className="board-recommendations-item-title">
                        {s.cardTitle}
                      </div>
                      <p className="board-recommendations-item-text">
                        Consider moving from "{s.fromListTitle}" to "{s.toListTitle}".
                      </p>
                      <p className="board-recommendations-item-subtext">{s.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="board-recommendations-section-title">
                  Related cards
                </h3>
                {recommendations.relatedCardSuggestions.length === 0 && (
                  <p className="board-recommendations-empty">
                    No related-card suggestions yet.
                  </p>
                )}
                <ul className="board-recommendations-list">
                  {recommendations.relatedCardSuggestions.map((g, idx) => (
                    <li key={idx} className="board-recommendations-item">
                      <div className="board-recommendations-item-title">
                        {g.titles.join(" • ")}
                      </div>
                      <p className="board-recommendations-item-subtext">{g.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </aside>
      </div>
    </AppLayout>
  );
}
