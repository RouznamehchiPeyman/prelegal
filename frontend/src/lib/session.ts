/** Keeps one user's data from staying on screen for the next user of the browser. */
import { callApi } from "./api";

const channel = typeof window === "undefined" ? null : new BroadcastChannel("prelegal-session");

/** Load a page from scratch, which forgets everything in memory, and refresh other tabs. */
export function changeUser(page: string) {
  channel?.postMessage("changed");
  window.location.replace(page);
}

export async function signOut() {
  await callApi("POST", "/api/auth/signout");
  changeUser("/signin/");
}

/** Start again if the user changes in another tab, or the Back button restores an old page. */
export function watchSession(): () => void {
  const restart = () => window.location.replace("/");
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) restart();
  };
  channel?.addEventListener("message", restart);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    channel?.removeEventListener("message", restart);
    window.removeEventListener("pageshow", onPageShow);
  };
}
