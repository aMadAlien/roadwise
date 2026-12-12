const maxUserStorageKeys = 100;
const maxUserStorageSize = 5_000_000;

export function isUserStorageKey(key) {
  return typeof key === "string" &&
    /^(?:roadwise-|roadwise_)[a-zA-Z0-9_-]{1,120}$/.test(key) &&
    !key.startsWith("roadwise-sync-");
}

export function validateUserStorageSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new TypeError("Некоректний формат даних користувача.");
  }
  const entries = Object.entries(snapshot);
  if (entries.length > maxUserStorageKeys) throw new RangeError("Забагато ключів у сховищі користувача.");
  let size = 0;
  for (const [key, value] of entries) {
    if (!isUserStorageKey(key) || typeof value !== "string") {
      throw new TypeError("Некоректний ключ або значення сховища користувача.");
    }
    size += key.length + value.length;
    if (size > maxUserStorageSize) throw new RangeError("Дані користувача завеликі.");
  }
  return Object.fromEntries(entries);
}

export function mergeUserStorage(remoteSnapshot, incomingSnapshot) {
  const merged = { ...remoteSnapshot };
  for (const [key, incomingRaw] of Object.entries(incomingSnapshot)) {
    const remoteRaw = merged[key];
    if (typeof remoteRaw !== "string") {
      merged[key] = incomingRaw;
      continue;
    }

    const remote = parseStoredValue(remoteRaw);
    const incoming = parseStoredValue(incomingRaw);
    if (!remote.isJson || !incoming.isJson) {
      merged[key] = incomingRaw;
      continue;
    }
    if (key === "roadwise-test-progress" && remote.value !== null && incoming.value !== null &&
        !sameTest(remote.value, incoming.value)) {
      const alternatesKey = "roadwise-test-progress-alternates";
      const alternates = parseStoredValue(merged[alternatesKey] || "[]");
      const previousTests = alternates.isJson && Array.isArray(alternates.value) ? alternates.value : [];
      merged[alternatesKey] = JSON.stringify(uniqueArray([...previousTests, remote.value]));
      merged[key] = incomingRaw;
      continue;
    }
    merged[key] = JSON.stringify(mergeValues(remote.value, incoming.value));
  }
  return merged;
}

function parseStoredValue(value) {
  try {
    return { isJson: true, value: JSON.parse(value) };
  } catch {
    return { isJson: false, value };
  }
}

function sameTest(first, second) {
  if (!first || !second || typeof first !== "object" || typeof second !== "object") return false;
  return first.mode === second.mode && first.topic === second.topic &&
    first.ticket === second.ticket && first.category === second.category;
}

function mergeValues(remote, incoming) {
  if (remote === null) return incoming;
  if (incoming === null) return remote;
  if (Array.isArray(remote) && Array.isArray(incoming)) {
    return uniqueArray([...remote, ...incoming], mergeValues);
  }
  if (isPlainObject(remote) && isPlainObject(incoming)) {
    const merged = { ...remote };
    const remoteTime = timestamp(remote);
    const incomingTime = timestamp(incoming);
    const preferIncoming = incomingTime !== null
      ? remoteTime === null || incomingTime >= remoteTime
      : remoteTime === null;
    for (const [key, incomingValue] of Object.entries(incoming)) {
      if (!(key in merged)) merged[key] = incomingValue;
      else if (isPlainObject(merged[key]) && isPlainObject(incomingValue)) {
        merged[key] = mergeValues(merged[key], incomingValue);
      } else if (Array.isArray(merged[key]) && Array.isArray(incomingValue)) {
        merged[key] = mergeValues(merged[key], incomingValue);
      } else if (preferIncoming) {
        merged[key] = incomingValue;
      } else if (remoteTime === null && !hasTimestamp(merged[key]) && !hasTimestamp(incomingValue)) {
        merged[key] = incomingValue;
      }
    }
    return merged;
  }
  return incoming;
}

function uniqueArray(items, merge = mergeValues) {
  const unique = new Map();
  for (const item of items) {
    const key = itemIdentity(item);
    unique.set(key, unique.has(key) ? merge(unique.get(key), item) : item);
  }
  return [...unique.values()];
}

function itemIdentity(item) {
  if (typeof item === "string" || typeof item === "number") return `${typeof item}:${item}`;
  if (!isPlainObject(item)) return JSON.stringify(item);
  if (typeof item.id === "string") return `id:${item.id}`;
  if (typeof item.date === "string" && item.mode) return `history:${item.date}:${item.mode}:${item.topic || ""}`;
  if (typeof item.topic === "string" && item.mode) return `mode:${item.mode}:topic:${item.topic}`;
  if (typeof item.topic === "string" && Array.isArray(item.questions)) return `topic:${item.topic}`;
  return JSON.stringify(item);
}

function hasTimestamp(value) {
  return isPlainObject(value) && ["updatedAt", "completedAt", "savedAt", "date", "startedAt"]
    .some((key) => typeof value[key] === "string");
}

function timestamp(value) {
  if (!isPlainObject(value)) return null;
  for (const key of ["updatedAt", "completedAt", "savedAt", "date", "startedAt"]) {
    if (typeof value[key] === "string") {
      const parsed = Date.parse(value[key]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
