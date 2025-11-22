import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import AppLayout from "../../components/AppLayout";
import { fetchJson } from "../../lib/fetcher";

interface BoardSummary {
  id: string;
  title: string;
  description: string;
}

export default function BoardsPage() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const me = await fetchJson("/api/auth/me");
        setUserEmail(me.user.email);
        const data = await fetchJson("/api/boards");
        setBoards(data.boards);
      } catch (err: any) {
        if (err.status === 401) {
          router.replace("/auth/login");
          return;
        }
        setError(err.message || "Failed to load boards");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [router]);

  async function handleCreateBoard(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newTitle.trim()) return;

    try {
      const data = await fetchJson("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, description: newDescription }),
      });
      setBoards((prev) => [data.board, ...prev]);
      setNewTitle("");
      setNewDescription("");
    } catch (err: any) {
      setError(err.message || "Failed to create board");
    }
  }

  async function handleLogout() {
    try {
      await fetchJson("/api/auth/logout", { method: "POST" });
    } catch {
    } finally {
      router.replace("/auth/login");
    }
  }

  if (loading) {
    return (
      <AppLayout userEmail={userEmail} onLogout={handleLogout}>
        <p>Loading boards...</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout userEmail={userEmail} onLogout={handleLogout}>
      <div className="boards-page">
        <div>
          <h1 className="boards-header-title">Your boards</h1>
          <p className="boards-header-subtitle">
            Create boards, then add lists and cards for your workflows.
          </p>
        </div>

        <form onSubmit={handleCreateBoard} className="board-create">
          <div className="board-create-row">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New board title"
              className="form-input board-create-input"
            />
            <button type="submit" className="button button--primary">
              Create board
            </button>
          </div>
          <textarea
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Optional description"
            rows={2}
            className="form-textarea board-create-textarea"
          />
          {error && <p className="form-error">{error}</p>}
        </form>

        <div className="boards-grid">
          {boards.map((board) => (
            <Link
              key={board.id}
              href={`/boards/${board.id}`}
              className="board-card"
            >
              <div>
                <h2>{board.title}</h2>
                {board.description && (
                  <p className="board-card-description line-clamp-3">
                    {board.description}
                  </p>
                )}
              </div>
              <span className="board-card-footer">Open board</span>
            </Link>
          ))}
          {boards.length === 0 && (
            <p className="board-recommendations-empty">
              You have no boards yet. Create one to get started.
            </p>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
