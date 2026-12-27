"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { callApi, type User } from "@/lib/api";
import { signOut, watchSession } from "@/lib/session";

/** The bar on every signed-in page. */
export function TopBar() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(watchSession, []);
  useEffect(() => {
    callApi<User>("GET", "/api/auth/me").then(
      (user) => setEmail(user.email),
      () => {}, // The page reports its own errors.
    );
  }, []);

  return (
    <header className="top-bar">
      <Link href="/" className="brand">
        Prelegal
      </Link>
      <nav aria-label="Main">
        <Link href="/">My documents</Link>
      </nav>
      {error && <p role="alert">{error}</p>}
      <span className="account">{email}</span>
      <button type="button" onClick={() => signOut().catch((e: Error) => setError(e.message))}>
        Sign out
      </button>
    </header>
  );
}
