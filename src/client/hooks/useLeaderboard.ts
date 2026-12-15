import { useEffect, useRef, useState, type FormEvent } from "react";
import { leaderboardInviteDelay } from "../../../leaderboard-invite.js";
import { getAccountDataSyncError, initializeAccountDataSync, syncAccountStorageSnapshot, stopAccountDataSync } from "../../../account-data-sync.js";
import { setUserStorageItem } from "../../../user-storage.js";
import { reportClientError } from "../services/clientError";
import type { TelegramLoginData } from "../components/TelegramLoginWidget";
import type { TicketCategory, View } from "../types";

type Leader = { name: string; points: number; telegramAuthenticated?: boolean };
type Profile = Leader & { rank: number | null };
export type LeaderboardData = { profile: Profile; leaders: Leader[]; telegramStatusAvailable?: boolean };
type LeaderboardResponse = LeaderboardData & { dailyReward?: number };
type Score = {
  completionId: string;
  mode: "random" | "ticket" | "topic" | "saved";
  total: number;
  correct: number;
  topic: string | null;
  category: TicketCategory | null;
  ticket: number | null;
};
type TelegramSession = { enabled: boolean; authenticated: boolean; accountId: string | null; firstName: string | null; username: string | null };

const nameDismissedKey = "roadwise-name-prompt-dismissed";
const inviteDismissedKey = "roadwise-leaderboard-invite-dismissed-at";
const telegramOfferShownKey = "roadwise-telegram-offer-shown";

export function pointsLabel(points: number) {
  const lastTwo = points % 100;
  const last = points % 10;
  return lastTwo >= 11 && lastTwo <= 14 ? "пряників" : last === 1 ? "пряник" : last >= 2 && last <= 4 ? "пряники" : "пряників";
}

function isLeaderboardData(value: unknown): value is LeaderboardData {
  if (!value || typeof value !== "object" || !("profile" in value) || !("leaders" in value)) return false;
  const { profile, leaders } = value;
  if (!profile || typeof profile !== "object" || !("name" in profile) || !("points" in profile) || !("rank" in profile)) return false;
  return typeof profile.name === "string" && typeof profile.points === "number" && Number.isSafeInteger(profile.points) && profile.points >= 0 &&
    (profile.rank === null || (typeof profile.rank === "number" && Number.isSafeInteger(profile.rank) && profile.rank > 0)) &&
    Array.isArray(leaders) && leaders.every((leader: unknown) =>
      leader !== null && typeof leader === "object" && "name" in leader && typeof leader.name === "string" &&
      "points" in leader && typeof leader.points === "number" && Number.isSafeInteger(leader.points) && leader.points >= 0 &&
      (!("telegramAuthenticated" in leader) || typeof leader.telegramAuthenticated === "boolean")) &&
    (!("telegramAuthenticated" in profile) || typeof profile.telegramAuthenticated === "boolean") &&
    (!("telegramStatusAvailable" in value) || typeof value.telegramStatusAvailable === "boolean");
}

function isLeaderboardResponse(value: unknown): value is LeaderboardResponse {
  return isLeaderboardData(value) && (!("dailyReward" in value) ||
    (typeof value.dailyReward === "number" && Number.isSafeInteger(value.dailyReward) && value.dailyReward >= 0));
}

function isTelegramSession(value: unknown): value is TelegramSession {
  return Boolean(value && typeof value === "object" && "enabled" in value && typeof value.enabled === "boolean" &&
    "authenticated" in value && typeof value.authenticated === "boolean" &&
    "accountId" in value && (typeof value.accountId === "string" || value.accountId === null) &&
    "firstName" in value && (typeof value.firstName === "string" || value.firstName === null) &&
    "username" in value && (typeof value.username === "string" || value.username === null));
}

export function useLeaderboard(view: View, promptsReady: boolean, showTestAttemptLimit: (message: string) => void) {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [nameOpen, setNameOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [dailyReward, setDailyReward] = useState(0);
  const [name, setName] = useState("");
  const [nameStatus, setNameStatus] = useState("");
  const [nameSending, setNameSending] = useState(false);
  const nameSendingRef = useRef(false);
  const [scoreSending, setScoreSending] = useState(false);
  const [failedScores, setFailedScores] = useState<Score[]>([]);
  const [telegramSession, setTelegramSession] = useState<TelegramSession>({
    enabled: false, authenticated: false, accountId: null, firstName: null, username: null
  });
  const [telegramLoginOpen, setTelegramLoginOpen] = useState(false);
  const [telegramLoginLoading, setTelegramLoginLoading] = useState(false);
  const [telegramLoginStatus, setTelegramLoginStatus] = useState("");
  const [telegramBotUsername, setTelegramBotUsername] = useState("");
  const [telegramChallenge, setTelegramChallenge] = useState("");
  const telegramLoginSending = useRef(false);
  const [telegramLogoutSending, setTelegramLogoutSending] = useState(false);
  const telegramLogoutSendingRef = useRef(false);

  async function loadLeaderboard(dailyCheckIn = true) {
    const endpoint = dailyCheckIn ? "/api/leaderboard?dailyCheckIn=1" : "/api/leaderboard";
    const response = await fetch(endpoint, { cache: "no-store" });
    if (!response.ok) throw new Error(`Не вдалося завантажити рейтинг (${response.status}).`);
    const payload: unknown = await response.json();
    if (!isLeaderboardResponse(payload) || (dailyCheckIn && typeof payload.dailyReward !== "number")) {
      throw new Error("Сервер повернув некоректні дані рейтингу.");
    }
    setData(payload);
    return payload;
  }

  useEffect(() => {
    const syncError = getAccountDataSyncError();
    if (syncError) setStatus(syncError);
    const handleSyncError = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail?.message === "string") setStatus(event.detail.message);
    };
    window.addEventListener("roadwise:account-sync-error", handleSyncError);
    return () => window.removeEventListener("roadwise:account-sync-error", handleSyncError);
  }, []);

  useEffect(() => {
    void loadLeaderboard().then((payload) => {
      if ((payload.dailyReward ?? 0) > 0) setDailyReward(payload.dailyReward ?? 0);
    }).catch((error: unknown) => {
      reportClientError(error instanceof Error ? error : String(error));
      setStatus("Не вдалося завантажити рейтинг. Спробуй оновити сторінку.");
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void fetch("/api/auth/session", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error(`Не вдалося перевірити вхід (${response.status}).`);
      const payload: unknown = await response.json();
      if (!isTelegramSession(payload)) throw new Error("Сервер повернув некоректний стан входу.");
      setTelegramSession(payload);
    }).catch((error: unknown) => {
      reportClientError(error instanceof Error ? error : String(error));
    });
  }, []);

  useEffect(() => {
    if (!data || !promptsReady || view !== "home" || nameOpen || inviteOpen || welcomeOpen ||
        telegramLoginOpen || dailyReward > 0 || !telegramSession.enabled || telegramSession.authenticated ||
        data.profile.points < 70 || localStorage.getItem(telegramOfferShownKey) === "1") return;
    let timer: number;
    const openWhenReady = () => {
      if (document.hidden || document.querySelector('[aria-modal="true"]')) {
        timer = window.setTimeout(openWhenReady, 1000);
        return;
      }
      setUserStorageItem(telegramOfferShownKey, "1");
      void openTelegramLogin();
    };
    timer = window.setTimeout(openWhenReady, 1000);
    return () => window.clearTimeout(timer);
  }, [data, promptsReady, view, nameOpen, inviteOpen, welcomeOpen, telegramLoginOpen, dailyReward, telegramSession.enabled, telegramSession.authenticated]);

  useEffect(() => {
    if (!data || !promptsReady || view !== "home" || nameOpen || inviteOpen || welcomeOpen || telegramLoginOpen || dailyReward > 0) return;
    const profile = data.profile;
    if (profile.name.trim()) return;
    const inviteDelay = leaderboardInviteDelay(profile, Number(localStorage.getItem(inviteDismissedKey)));
    const showName = profile.points < 15 && localStorage.getItem(nameDismissedKey) !== "1";
    if (!showName && inviteDelay === null) return;
    let timer: number;
    const showWhenReady = () => {
      if (document.hidden || document.querySelector('[aria-modal="true"]')) {
        timer = window.setTimeout(showWhenReady, 1000);
        return;
      }
      if (showName) {
        setName(profile.name);
        setNameStatus("");
        setNameOpen(true);
      } else {
        const delay = leaderboardInviteDelay(profile, Number(localStorage.getItem(inviteDismissedKey)));
        if (delay === null) return;
        if (delay > 0) timer = window.setTimeout(showWhenReady, delay);
        else setInviteOpen(true);
      }
    };
    timer = window.setTimeout(showWhenReady, Math.max(showName ? 1000 : inviteDelay ?? 1000, 1000));
    return () => window.clearTimeout(timer);
  }, [data, promptsReady, view, nameOpen, inviteOpen, welcomeOpen, telegramLoginOpen, dailyReward]);

  function openName() {
    setName(data?.profile.name ?? "");
    setNameStatus("");
    setNameOpen(true);
  }

  function closeName() {
    if (nameSending) return;
    setUserStorageItem(nameDismissedKey, "1");
    setNameOpen(false);
  }

  function dismissInvite(openForm = false) {
    setUserStorageItem(inviteDismissedKey, String(Date.now()));
    setInviteOpen(false);
    if (openForm) openName();
  }

  function dismissDailyReward() {
    setDailyReward(0);
  }

  async function openTelegramLogin() {
    setTelegramLoginOpen(true);
    setTelegramLoginLoading(true);
    setTelegramLoginStatus("");
    setTelegramChallenge("");
    try {
      const response = await fetch("/api/auth/challenge", { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error : "Не вдалося підготувати вхід через Telegram.";
        throw new Error(message);
      }
      if (!payload || typeof payload !== "object" || !("challenge" in payload) ||
          typeof payload.challenge !== "string" || !/^[a-f0-9]{64}$/.test(payload.challenge) ||
          !("botUsername" in payload) || typeof payload.botUsername !== "string") {
        throw new Error("Сервер повернув некоректні дані для входу.");
      }
      setTelegramChallenge(payload.challenge);
      setTelegramBotUsername(payload.botUsername);
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      setTelegramLoginStatus(error instanceof Error ? error.message : "Не вдалося підготувати вхід через Telegram.");
    } finally {
      setTelegramLoginLoading(false);
    }
  }

  function closeTelegramLogin() {
    if (telegramLoginSending.current) return;
    setTelegramLoginOpen(false);
    setTelegramChallenge("");
    setTelegramLoginStatus("");
  }

  function failTelegramWidget() {
    setTelegramLoginStatus("Не вдалося завантажити віджет Telegram. Спробуй ще раз.");
    setTelegramChallenge("");
  }

  async function completeTelegramLogin(auth: TelegramLoginData) {
    if (telegramLoginSending.current || !telegramChallenge) return;
    telegramLoginSending.current = true;
    setTelegramLoginLoading(true);
    setTelegramLoginStatus("");
    try {
      const response = await fetch("/api/auth/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge: telegramChallenge, auth })
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error : "Не вдалося увійти через Telegram.";
        throw new Error(message);
      }
      if (!isTelegramSession(payload) || payload.authenticated !== true || !payload.accountId) {
        throw new Error("Сервер повернув некоректний стан Telegram-входу.");
      }
      setTelegramSession(payload);
      setTelegramLoginOpen(false);
      setTelegramChallenge("");
      try {
        await syncAccountStorageSnapshot(payload.accountId);
        window.location.reload();
      } catch (error) {
        reportClientError(error instanceof Error ? error : String(error));
        setStatus("Telegram підключено, але дані ще не синхронізовано. Спробуй оновити сторінку.");
        void initializeAccountDataSync().then((synced) => {
          if (synced) window.location.reload();
        });
      }
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      setTelegramLoginStatus(error instanceof Error ? error.message : "Не вдалося увійти через Telegram.");
      setTelegramChallenge("");
    } finally {
      telegramLoginSending.current = false;
      setTelegramLoginLoading(false);
    }
  }

  async function logoutTelegram() {
    if (telegramLogoutSendingRef.current) return;
    telegramLogoutSendingRef.current = true;
    setTelegramLogoutSending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const payload: unknown = await response.json();
      if (!response.ok || !payload || typeof payload !== "object" ||
          !("authenticated" in payload) || payload.authenticated !== false) {
        throw new Error("Не вдалося завершити сесію Telegram.");
      }
      setTelegramSession((current) => ({ ...current, authenticated: false, accountId: null, firstName: null, username: null }));
      stopAccountDataSync();
      await loadLeaderboard(false);
      setStatus("Ви вийшли з Telegram-профілю.");
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      setStatus(error instanceof Error ? error.message : "Не вдалося завершити сесію Telegram.");
    } finally {
      telegramLogoutSendingRef.current = false;
      setTelegramLogoutSending(false);
    }
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (nameSendingRef.current) return;
    nameSendingRef.current = true;
    setNameSending(true);
    setNameStatus("");
    try {
      const response = await fetch("/api/leaderboard/name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error : "Не вдалося зберегти ім’я.";
        throw new Error(message);
      }
      if (!isLeaderboardData(payload) || !("welcomeBonus" in payload) || !Number.isSafeInteger(payload.welcomeBonus)) {
        throw new Error("Сервер повернув некоректні дані рейтингу.");
      }
      setData(payload);
      setStatus("");
      setUserStorageItem(nameDismissedKey, "1");
      setNameOpen(false);
      if (Number(payload.welcomeBonus) > 0) setWelcomeOpen(true);
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      setNameStatus(error instanceof Error ? error.message : "Не вдалося зберегти ім’я.");
    } finally {
      nameSendingRef.current = false;
      setNameSending(false);
    }
  }

  async function submitScore(score: Score) {
    setScoreSending(true);
    try {
      const response = await fetch("/api/leaderboard/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(score),
        keepalive: true,
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : `Не вдалося зарахувати пряники (${response.status}).`;
        if (response.status === 429) {
          setFailedScores((scores) => scores.filter((item) => item.completionId !== score.completionId));
          showTestAttemptLimit(message);
          return;
        }
        throw new Error(message);
      }
      if (!payload || typeof payload !== "object" || !("awardedPoints" in payload) ||
          !Number.isSafeInteger(payload.awardedPoints) || !("duplicate" in payload) || typeof payload.duplicate !== "boolean") {
        throw new Error("Сервер повернув некоректні дані про винагороду.");
      }
      setFailedScores((scores) => scores.filter((item) => item.completionId !== score.completionId));
      const awarded = Number(payload.awardedPoints);
      const message = score.mode === "saved" ? "" : payload.duplicate ? "Пряники за цей тест уже нараховано."
        : awarded ? `За цей тест додано ${awarded} ${pointsLabel(awarded)}.` : "За цей результат пряники не нараховано.";
      try {
        await loadLeaderboard();
        setStatus(message);
      } catch (error) {
        reportClientError(error instanceof Error ? error : String(error));
        setStatus(`${message} Не вдалося оновити рейтинг. Онови сторінку.`);
      }
    } catch (error) {
      reportClientError(error instanceof Error ? error : String(error));
      setFailedScores((scores) => scores.some((item) => item.completionId === score.completionId) ? scores : [...scores, score]);
      setStatus("Не вдалося зарахувати пряники за тест. Спробуй ще раз.");
    } finally {
      setScoreSending(false);
    }
  }

  function recordScore(
    mode: Score["mode"],
    total: number,
    correct: number,
    details: Pick<Score, "topic" | "category" | "ticket">,
  ) {
    void submitScore({ completionId: crypto.randomUUID(), mode, total, correct, ...details });
  }

  return {
    data, loading, status, nameOpen, inviteOpen, welcomeOpen, setWelcomeOpen, dailyReward, dismissDailyReward, name, setName,
    nameStatus, nameSending, scoreSending, failedScores, openName, closeName, dismissInvite, saveName,
    telegramSession, telegramLoginOpen, telegramLoginLoading, telegramLoginStatus, telegramBotUsername,
    telegramChallenge, openTelegramLogin, closeTelegramLogin, completeTelegramLogin, logoutTelegram, telegramLogoutSending, failTelegramWidget,
    recordScore, retryScore: () => { if (failedScores[0]) void submitScore(failedScores[0]); },
  };
}
