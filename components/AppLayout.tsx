import Link from "next/link";
import { ReactNode } from "react";

type Props = {
  userEmail?: string;
  onLogout?: () => void;
  children: ReactNode;
};

export default function AppLayout({ userEmail, onLogout, children }: Props) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/boards" className="app-logo">
            Task Board
          </Link>
          <div className="app-header-right">
            {userEmail && <span className="app-header-email">{userEmail}</span>}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="button button--ghost"
              >
                Logout
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}
