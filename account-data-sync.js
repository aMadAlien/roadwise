import {
  USER_STORAGE_CHANGED_EVENT,
  acknowledgeSyncChanges,
  applyUserStorageSnapshot,
  clearPendingSyncChanges,
  clearSyncPending,
  getPendingSyncChanges,
  getSyncAccount,
  getUserStorageSnapshot,
  isUserStorageKey,
  markSyncPending,
  setSyncAccount
} from "./user-storage.js";

const accountSyncErrorEvent = "roadwise:account-sync-error";
let activeAccountId = null;
let queuedChanges = new Map();
let flushTimer = null;
let retryTimer = null;
let snapshotRetryTimer = null;
let isFlushing = false;
let lastAccountSyncError = "";

export function getAccountDataSyncError() {
  return lastAccountSyncError;
}

export async function initializeAccountDataSync() {
  let accountId = null;
  try {
    const sessionResponse = await fetch("/api/auth/session", { cache: "no-store" });
    if (!sessionResponse.ok) throw new Error(`Не вдалося перевірити Telegram-сесію (${sessionResponse.status}).`);
    const session = await sessionResponse.json();
    if (!session.authenticated) return false;
    if (typeof session.accountId !== "string" || !session.accountId) {
      throw new Error("Сервер не повернув ідентифікатор Telegram-акаунта.");
    }
    accountId = session.accountId;

    await syncAccountStorageSnapshot(accountId);
    startAccountDataSync(accountId);
    return true;
  } catch (error) {
    reportAccountSyncError("Could not initialize account data sync.", error);
    if (accountId && error.status !== 401 && (!error.status || error.status >= 500)) scheduleSnapshotRetry(accountId);
    if (error.status === 401) return false;
    if (accountId) startAccountDataSync(accountId);
    return false;
  }
}

export async function syncAccountStorageSnapshot(accountId) {
  const isSameAccount = getSyncAccount() === accountId;
  let response;
  if (!isSameAccount) {
    response = await fetch("/api/account/data/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ snapshot: getUserStorageSnapshot() })
    });
  } else {
    const pendingChanges = getPendingSyncChanges();
    if (pendingChanges.length) {
      const updateResponse = await fetch("/api/account/data", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes: pendingChanges })
      });
      await readResponsePayload(updateResponse, "Не вдалося синхронізувати локальні зміни акаунта.");
      acknowledgeSyncChanges(pendingChanges);
    }
    response = await fetch("/api/account/data", { cache: "no-store" });
  }
  const payload = await readResponsePayload(response, "Не вдалося синхронізувати дані акаунта.");
  applyUserStorageSnapshot(payload.snapshot);
  if (!isSameAccount) clearPendingSyncChanges();
  setSyncAccount(accountId);
  clearSyncPending();
  lastAccountSyncError = "";
  return payload.snapshot;
}

export function stopAccountDataSync() {
  if (!activeAccountId) return;
  window.removeEventListener(USER_STORAGE_CHANGED_EVENT, handleStorageChange);
  window.removeEventListener("storage", handleBrowserStorageChange);
  activeAccountId = null;
  queuedChanges = new Map();
  window.clearTimeout(flushTimer);
  window.clearTimeout(retryTimer);
  window.clearTimeout(snapshotRetryTimer);
  flushTimer = null;
  retryTimer = null;
  snapshotRetryTimer = null;
}

function startAccountDataSync(accountId) {
  if (activeAccountId === accountId) return;
  stopAccountDataSync();
  activeAccountId = accountId;
  window.addEventListener(USER_STORAGE_CHANGED_EVENT, handleStorageChange);
  window.addEventListener("storage", handleBrowserStorageChange);
}

function handleStorageChange(event) {
  queueChange(event.detail);
}

function handleBrowserStorageChange(event) {
  if (!event.key || !isUserStorageKey(event.key)) return;
  queueChange({
    key: event.key,
    value: event.newValue,
    deleted: event.newValue === null
  });
}

function queueChange(change) {
  if (!activeAccountId || !change || typeof change.key !== "string") return;
  queuedChanges.set(change.key, {
    key: change.key,
    value: change.deleted ? null : change.value,
    deleted: change.deleted === true
  });
  markSyncPending();
  scheduleFlush(500);
}

async function flushChanges() {
  if (!activeAccountId || !queuedChanges.size || isFlushing) return;
  isFlushing = true;
  const syncingAccountId = activeAccountId;
  const changes = [...queuedChanges.values()];
  window.clearTimeout(retryTimer);
  retryTimer = null;
  try {
    const response = await fetch("/api/account/data", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ changes })
    });
    const payload = await response.json();
    if (!response.ok) {
      const message = payload && typeof payload === "object" && typeof payload.error === "string"
        ? payload.error : `Не вдалося зберегти дані акаунта (${response.status}).`;
      if (response.status === 401) {
        stopAccountDataSync();
        reportAccountSyncError("Account data sync stopped because the Telegram session expired.", new Error(message));
        return;
      }
      throw new Error(message);
    }
    if (activeAccountId !== syncingAccountId) return;
    acknowledgeSyncChanges(changes);
    for (const change of changes) {
      if (queuedChanges.get(change.key) === change) queuedChanges.delete(change.key);
    }
    if (queuedChanges.size) {
      scheduleFlush(0);
    } else {
      clearSyncPending();
    }
  } catch (error) {
    reportAccountSyncError("Could not sync account data.", error);
    if (activeAccountId === syncingAccountId) {
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        void flushChanges();
      }, 5000);
    }
  } finally {
    isFlushing = false;
    if (activeAccountId && queuedChanges.size && flushTimer === null && retryTimer === null) {
      scheduleFlush(0);
    }
  }
}

function scheduleFlush(delay) {
  window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushChanges();
  }, delay);
}

async function readResponsePayload(response, fallbackMessage) {
  const payload = await response.json();
  if (!response.ok) {
    const message = payload && typeof payload === "object" && typeof payload.error === "string"
      ? payload.error : `${fallbackMessage} (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return payload;
}

function scheduleSnapshotRetry(accountId) {
  window.clearTimeout(snapshotRetryTimer);
  snapshotRetryTimer = window.setTimeout(() => {
    snapshotRetryTimer = null;
    void syncAccountStorageSnapshot(accountId).then(() => {
      startAccountDataSync(accountId);
      window.location.reload();
    }).catch((error) => {
      reportAccountSyncError("Could not retry account data sync.", error);
      if (activeAccountId === accountId && (!error.status || error.status >= 500)) scheduleSnapshotRetry(accountId);
    });
  }, 5000);
}

function reportAccountSyncError(context, error) {
  console.error(`${context}`, error);
  lastAccountSyncError = error instanceof Error ? error.message : String(error);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(accountSyncErrorEvent, { detail: { message: lastAccountSyncError } }));
  }
}
