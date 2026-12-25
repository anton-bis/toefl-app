const pendingWrites = new Map();
const lastValues = new Map();
const desktopWrites = new Set();
const pendingFinalizations = new Map();
const FINALIZE_RETRY_DELAYS = [1000, 3000, 10000, 30000];
let suspended = false;
let desktopValues;

const available = () => typeof localStorage !== 'undefined';
const desktopData = () => globalThis.window?.electronAPI?.data;

export function configureDesktopPersistence({ settings = {}, examSessions = [] } = {}) {
  desktopValues = new Map(
    Object.entries(settings).map(([key, value]) => [key, JSON.stringify(value)])
  );
  examSessions.forEach(session => {
    const key = `toefl:exam:${encodeURIComponent(session.tpoId)}:${encodeURIComponent(session.section)}`;
    desktopValues.set(key, JSON.stringify(session));
  });
}

function trackDesktopWrite(promise) {
  desktopWrites.add(promise);
  promise.finally(() => desktopWrites.delete(promise)).catch(() => {});
}

export { trackDesktopWrite };

function desktopExamId(key) {
  const match = key.match(/^toefl:exam:([^:]+):([^:]+)$/);
  return match ? `tpo-${decodeURIComponent(match[1])}-${decodeURIComponent(match[2])}` : null;
}

function persistDesktop(key, value) {
  const api = desktopData();
  if (!api) return;
  const id = desktopExamId(key);
  if (!id) {
    trackDesktopWrite(api.settings.set(key, value));
    return;
  }
  const promise = api.exam.save({ ...value, id });
  trackDesktopWrite(promise);
}

function scheduleFinalizationRetry(entry) {
  if (entry.timer) clearTimeout(entry.timer);
  const delays = FINALIZE_RETRY_DELAYS;
  const delay = delays[Math.min(Math.max(entry.attempts - 1, 0), delays.length - 1)];
  entry.timer = setTimeout(() => {
    entry.timer = null;
    attemptFinalization(entry).catch(() => {});
  }, delay);
}

function attemptFinalization(entry) {
  if (entry.inFlight) return entry.inFlight;
  if (entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = null;
  }
  const api = desktopData()?.attempt;
  if (!api || typeof api.finalize !== 'function') {
    return Promise.reject(new Error('Desktop attempt storage is unavailable'));
  }
  let raw;
  try {
    raw = api.finalize(entry.session);
  } catch (error) {
    raw = Promise.reject(error);
  }
  entry.attempts += 1;
  const flight = Promise.resolve(raw).then(
    () => {
      if (pendingFinalizations.get(entry.key) === entry) pendingFinalizations.delete(entry.key);
      try {
        entry.onFinalized?.(entry.session);
      } catch (error) {
        console.warn('Could not clear the finalized attempt cache:', error?.message);
      }
      return true;
    },
    error => {
      if (entry.inFlight === flight) entry.inFlight = null;
      if (pendingFinalizations.get(entry.key) === entry) scheduleFinalizationRetry(entry);
      throw error;
    }
  );
  entry.inFlight = flight;
  return flight;
}

export function queueDesktopFinalization(session, onFinalized) {
  const api = desktopData()?.attempt;
  if (!api || typeof api.finalize !== 'function') return Promise.resolve(false);
  const key = String(session?.clientAttemptId || '');
  if (!key) return Promise.reject(new TypeError('Invalid client attempt id'));
  let entry = pendingFinalizations.get(key);
  if (entry) {
    if (onFinalized) entry.onFinalized = onFinalized;
    return attemptFinalization(entry);
  }
  let frozen;
  try {
    frozen = JSON.parse(JSON.stringify(session));
  } catch (error) {
    return Promise.reject(error);
  }
  entry = {
    key,
    session: frozen,
    attempts: 0,
    timer: null,
    inFlight: null,
    onFinalized
  };
  pendingFinalizations.set(key, entry);
  return attemptFinalization(entry);
}

function removeDesktop(key) {
  const id = desktopExamId(key);
  const promise = id ? desktopData().exam.delete(id) : desktopData().settings.set(key, null);
  trackDesktopWrite(promise);
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function commit(key, serialized) {
  if ((!available() && !desktopValues) || suspended) return false;
  const current = desktopValues ? desktopValues.get(key) : localStorage.getItem(key);
  if (lastValues.get(key) === serialized || current === serialized) {
    lastValues.set(key, serialized);
    return true;
  }
  try {
    if (desktopValues) {
      desktopValues.set(key, serialized);
      persistDesktop(key, JSON.parse(serialized));
    } else localStorage.setItem(key, serialized);
    lastValues.set(key, serialized);
    return true;
  } catch {
    return false;
  }
}

function commitJson(key, value) {
  return commit(key, JSON.stringify(value));
}

export function readLocalJson(key, fallback) {
  if (!available() && !desktopValues) return fallback;
  try {
    const serialized = desktopValues ? desktopValues.get(key) : localStorage.getItem(key);
    return JSON.parse(serialized) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeLocalJson(key, value) {
  cancelLocalWrite(key);
  return commitJson(key, value);
}

export function scheduleLocalJson(key, value, delay = 300) {
  if ((!available() && !desktopValues) || suspended) return;
  const pending = pendingWrites.get(key);
  if (pending) clearTimeout(pending.timer);
  pendingWrites.set(key, {
    value,
    timer: setTimeout(() => {
      pendingWrites.delete(key);
      commitJson(key, value);
    }, delay)
  });
}

export function cancelLocalWrite(key) {
  const pending = pendingWrites.get(key);
  if (pending) clearTimeout(pending.timer);
  pendingWrites.delete(key);
}

export function removeLocalValue(key) {
  cancelLocalWrite(key);
  lastValues.delete(key);
  if (desktopValues) {
    desktopValues.delete(key);
    removeDesktop(key);
  } else if (available()) localStorage.removeItem(key);
}

export async function flushLocalWrites() {
  do {
    const writes = [...pendingWrites.entries()];
    pendingWrites.clear();
    writes.forEach(([key, pending]) => {
      clearTimeout(pending.timer);
      commitJson(key, pending.value);
    });
    await Promise.all([...desktopWrites]);
    if (pendingFinalizations.size) {
      await Promise.all([...pendingFinalizations.values()].map(attemptFinalization));
    }
  } while (pendingWrites.size || desktopWrites.size || pendingFinalizations.size);
}

export function suspendLocalWrites() {
  pendingWrites.forEach(pending => clearTimeout(pending.timer));
  pendingWrites.clear();
  pendingFinalizations.forEach(entry => {
    if (entry.timer) clearTimeout(entry.timer);
    entry.timer = null;
  });
  suspended = true;
}

export function resetLocalPersistenceForTests() {
  suspendLocalWrites();
  suspended = false;
  lastValues.clear();
  desktopValues = undefined;
  desktopWrites.clear();
  pendingFinalizations.clear();
}
