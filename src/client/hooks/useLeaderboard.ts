import { useEffect, useRef, useState, type FormEvent } from "react";
import { leaderboardInviteDelay } from "../../../leaderboard-invite.js";
import { reportClientError } from "../services/clientError";
import type { View } from "../types";

type Leader = { name: string; points: number };
type Profile = Leader & { rank: number | null };
export type LeaderboardData = { profile: Profile; leaders: Leader[] };
type LeaderboardResponse = LeaderboardData & { dailyReward: number };
type Score = { completionId: string; mode: "random" | "ticket" | "topic"; total: number; correct: number };

const nameDismissedKey = "roadwise-name-prompt-dismissed";
const inviteDismissedKey = "roadwise-leaderboard-invite-dismissed-at";

export function pointsLabel(points: number) {
  const lastTwo = points % 100;
  const last = points % 10;
  return lastTwo >= 11 && lastTwo <= 14 ? "балів" : last === 1 ? "бал" : last >= 2 && last <= 4 ? "бали" : "балів";
}

function isLeaderboardData(value: unknown): value is LeaderboardData {
  if (!value || typeof value !== "object" || !("profile" in value) || !("leaders" in value)) return false;
  const { profile, leaders } = value;
  if (!profile || typeof profile !== "object" || !("name" in profile) || !("points" in profile) || !("rank" in profile)) return false;
  return typeof profile.name === "string" && typeof profile.points === "number" && Number.isSafeInteger(profile.points) && profile.points >= 0 &&
    (profile.rank === null || (typeof profile.rank === "number" && Number.isSafeInteger(profile.rank) && profile.rank > 0)) &&
    Array.isArray(leaders) && leaders.every((leader: unknown) =>
      leader !== null && typeof leader === "object" && "name" in leader && typeof leader.name === "string" &&
      "points" in leader && typeof leader.points === "number" && Number.isSafeInteger(leader.points) && leader.points >= 0);
}

function isLeaderboardResponse(value: unknown): value is LeaderboardResponse {
  return isLeaderboardData(value) && "dailyReward" in value && typeof value.dailyReward === "number" &&
    Number.isSafeInteger(value.dailyReward) && value.dailyReward >= 0;
}

export function useLeaderboard(view: View, promptsReady: boolean) {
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

  async function loadLeaderboard() {
    const response = await fetch("/api/leaderboard?dailyCheckIn=1", { cache: "no-store" });
    if (!response.ok) throw new Error(`Не вдалося завантажити рейтинг (${response.status}).`);
    const payload: unknown = await response.json();
    if (!isLeaderboardResponse(payload)) {
      throw new Error("Сервер повернув некоректні дані рейтингу.");
    }
    setData(payload);
    return payload;
  }

  useEffect(() => {
    void loadLeaderboard().then((payload) => {
      if (payload.dailyReward > 0) setDailyReward(payload.dailyReward);
    }).catch((error: unknown) => {
      reportClientError(error instanceof Error ? error : String(error));
      setStatus("Не вдалося завантажити рейтинг. Спробуй оновити сторінку.");
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!data || !promptsReady || view !== "home" || nameOpen || inviteOpen || welcomeOpen || dailyReward > 0) return;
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
  }, [data, promptsReady, view, nameOpen, inviteOpen, welcomeOpen, dailyReward]);

  function openName() {
    setName(data?.profile.name ?? "");
    setNameStatus("");
    setNameOpen(true);
  }

  function closeName() {
    if (nameSending) return;
    localStorage.setItem(nameDismissedKey, "1");
    setNameOpen(false);
  }

  function dismissInvite(openForm = false) {
    localStorage.setItem(inviteDismissedKey, String(Date.now()));
    setInviteOpen(false);
    if (openForm) openName();
  }

  function dismissDailyReward() {
    setDailyReward(0);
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
      localStorage.setItem(nameDismissedKey, "1");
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
      if (!response.ok) throw new Error(`Не вдалося зберегти бали (${response.status}).`);
      if (!payload || typeof payload !== "object" || !("awardedPoints" in payload) ||
          !Number.isSafeInteger(payload.awardedPoints) || !("duplicate" in payload) || typeof payload.duplicate !== "boolean") {
        throw new Error("Сервер повернув некоректні дані про бали.");
      }
      setFailedScores((scores) => scores.filter((item) => item.completionId !== score.completionId));
      const awarded = Number(payload.awardedPoints);
      const message = payload.duplicate ? "Бали за цей тест уже враховано."
        : awarded ? `За цей тест додано ${awarded} ${pointsLabel(awarded)}.` : "За цей результат бали не нараховано.";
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
      setStatus("Не вдалося зберегти бали за тест. Спробуй ще раз.");
    } finally {
      setScoreSending(false);
    }
  }

  function recordScore(mode: Score["mode"], total: number, correct: number) {
    void submitScore({ completionId: crypto.randomUUID(), mode, total, correct });
  }

  return {
    data, loading, status, nameOpen, inviteOpen, welcomeOpen, setWelcomeOpen, dailyReward, dismissDailyReward, name, setName,
    nameStatus, nameSending, scoreSending, failedScores, openName, closeName, dismissInvite, saveName,
    recordScore, retryScore: () => { if (failedScores[0]) void submitScore(failedScores[0]); },
  };
}
