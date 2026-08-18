export const KEYS = {
  journal: "become:journal-entries:v1",
  longGoals: "become:long-term-goals:v1",
  timedGoals: "become:timed-goals:v1",
  profile: "become:profile:v1",
};

export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function uid() {
  return window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn(`无法读取本地数据：${key}`, error);
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("become:data-changed", { detail: { key } }));
    return true;
  } catch (error) {
    console.warn(`无法保存本地数据：${key}`, error);
    return false;
  }
}

export function getEntries() {
  const value = read(KEYS.journal, []);
  return Array.isArray(value) ? value.filter((item) => item && item.id && item.createdAt) : [];
}

export function saveEntries(entries) { return write(KEYS.journal, entries); }
export function getLongGoals() { const value = read(KEYS.longGoals, []); return Array.isArray(value) ? value : []; }
export function saveLongGoals(goals) { return write(KEYS.longGoals, goals); }
export function getTimedGoals() { const value = read(KEYS.timedGoals, []); return Array.isArray(value) ? value : []; }
export function saveTimedGoals(goals) { return write(KEYS.timedGoals, goals); }

export function getDailyState(key = dateKey()) {
  const defaults = { goals: [], habits: { read: false, exercise: false, focus: false, sleep: false } };
  const value = read(`become:daily:${key}`, defaults);
  return {
    goals: Array.isArray(value?.goals) ? value.goals : [],
    habits: { ...defaults.habits, ...(value?.habits || {}) },
  };
}

export function saveDailyState(state, key = dateKey()) { return write(`become:daily:${key}`, state); }

export function getProfile() {
  const defaults = { avatar: "", nickname: "成为更好的自己", bio: "", belief: "每天进步一点点，一年后的我会感谢现在的坚持。", futureMessage: "" };
  const value = read(KEYS.profile, defaults);
  return { ...defaults, ...(value && typeof value === "object" ? value : {}) };
}

export function saveProfile(profile) { return write(KEYS.profile, profile); }
