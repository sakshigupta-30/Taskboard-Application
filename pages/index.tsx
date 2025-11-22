import Link from "next/link";

export default function Home() {
  return (
    <main className="page-landing">
      <div className="landing-card">
        <div>
          <h1 className="landing-title">Task Board</h1>
          <p className="landing-subtitle">
            A simplified Trello-style board with smart task recommendations.
          </p>
        </div>
        <div className="landing-actions">
          <Link href="/auth/register" className="button button--primary">
            Create an account
          </Link>
          <Link href="/auth/login" className="button button--ghost">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
