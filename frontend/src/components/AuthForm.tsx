"use client";

import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import { callApi, SIGN_IN } from "@/lib/api";
import { changeUser } from "@/lib/session";
import { Disclaimer } from "./Disclaimer";

const TEXT = {
  signin: {
    title: "Sign in",
    intro: "Welcome back. Your documents are waiting.",
    path: SIGN_IN,
    other: { question: "New to Prelegal?", link: "Create an account", href: "/signup/" },
  },
  signup: {
    title: "Create your account",
    intro: "Draft legal documents by chatting, and come back to them later.",
    path: "/api/auth/signup",
    other: { question: "Already have an account?", link: "Sign in", href: "/signin/" },
  },
};

export function AuthForm({ mode }: { mode: keyof typeof TEXT }) {
  const { title, intro, path, other } = TEXT[mode];
  const signingUp = mode === "signup";
  const hydrated = useHydrated();
  // The browser keeps the values, so anything typed before React loads isn't lost.
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await callApi("POST", path, {
        email: email.current!.value,
        password: password.current!.value,
      });
      changeUser("/");
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <p className="brand">Prelegal</p>
        <h1>{title}</h1>
        <p className="small-print">{intro}</p>
        <form onSubmit={handleSubmit}>
          {/* There are no `name`s, so the browser can never put a password in a URL. */}
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            // The server's rule. The browser's own accepts an address without a dot.
            pattern="[^@\s]+@[^@\s]+\.[^@\s]+"
            title="A full email address, such as ada@example.com"
            autoComplete="username"
            required
            maxLength={254}
            ref={email}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            aria-describedby={signingUp ? "password-hint" : undefined}
            required
            minLength={signingUp ? 8 : undefined}
            maxLength={128}
            ref={password}
          />
          {signingUp && (
            <p id="password-hint" className="small-print">
              Use at least 8 characters.
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="primary" disabled={!hydrated || busy}>
            {busy ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
          </button>
        </form>
        <p>
          {other.question} <Link href={other.href}>{other.link}</Link>
        </p>
        <Disclaimer />
      </div>
    </main>
  );
}
