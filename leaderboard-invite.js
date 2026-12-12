import { setUserStorageItem } from "./user-storage.js";

const DISMISSED_KEY = "roadwise-leaderboard-invite-dismissed-at";
const REMINDER_DELAY = 24 * 60 * 60 * 1000;

export function leaderboardInviteDelay(profile, dismissedAt, now = Date.now()) {
  if (!profile || typeof profile.name !== "string" || profile.name.trim() ||
      !Number.isSafeInteger(profile.points) || profile.points < 15) return null;
  return Number.isFinite(dismissedAt) && dismissedAt > 0
    ? Math.max(0, dismissedAt + REMINDER_DELAY - now)
    : 0;
}

export function initLeaderboardInvite({ openNameModal, pluralizeUk }) {
  const modal = document.querySelector("#leaderboard-invite-modal");
  const closeButton = document.querySelector("#leaderboard-invite-close");
  const tryButton = document.querySelector("#leaderboard-invite-try");
  const points = document.querySelector("#leaderboard-invite-points");
  let profile = null;
  let timer = null;
  let previousFocus = null;

  function schedule() {
    window.clearTimeout(timer);
    const delay = leaderboardInviteDelay(profile, Number(localStorage.getItem(DISMISSED_KEY)));
    if (delay === null || !modal.classList.contains("hidden")) return;
    timer = window.setTimeout(showWhenReady, Math.max(delay, 1000));
  }

  function showWhenReady() {
    const delay = leaderboardInviteDelay(profile, Number(localStorage.getItem(DISMISSED_KEY)));
    if (delay === null) return;
    if (delay > 0) {
      schedule();
      return;
    }
    if (document.hidden ||
        document.querySelector('[aria-modal="true"]:not(.hidden)') ||
        document.querySelector("#home-view.is-visible #express-panel:not([hidden])") ||
        document.querySelector("#test-view.is-visible #question-layout:not(.hidden)")) {
      timer = window.setTimeout(showWhenReady, 1000);
      return;
    }
    points.textContent = `${profile.points} ${pluralizeUk(profile.points, "пряник", "пряники", "пряників")}`;
    previousFocus = document.activeElement;
    modal.classList.remove("hidden");
    closeButton.focus();
  }

  function dismiss(restoreFocus = true) {
    setUserStorageItem(DISMISSED_KEY, String(Date.now()));
    modal.classList.add("hidden");
    if (restoreFocus && previousFocus instanceof HTMLElement) previousFocus.focus();
    schedule();
  }

  closeButton.addEventListener("click", () => dismiss());
  tryButton.addEventListener("click", () => {
    dismiss(false);
    openNameModal();
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) dismiss();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) dismiss();
  });

  return {
    update(nextProfile) {
      profile = nextProfile;
      schedule();
    }
  };
}
