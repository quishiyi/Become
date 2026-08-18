import { getProfile, KEYS } from "./storage.js";

export function initNavigation() {
  const page = document.body.dataset.page;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  renderGlobalProfile();
}

export function renderGlobalProfile(profile = getProfile()) {
  document.querySelectorAll("[data-global-nickname]").forEach((element) => { element.textContent = profile.nickname || "我"; });
  document.querySelectorAll("[data-global-avatar]").forEach((element) => {
    element.replaceChildren();
    if (profile.avatar) {
      const image = document.createElement("img");
      image.src = profile.avatar;
      image.alt = `${profile.nickname || "我"}的头像`;
      element.append(image);
    } else {
      element.textContent = (profile.nickname || "我").slice(0, 1);
    }
  });
  document.querySelectorAll("[data-global-belief]").forEach((element) => { element.textContent = profile.belief || "记录今天，成为更好的自己。"; });
  document.querySelectorAll("[data-global-future]").forEach((element) => { element.textContent = profile.futureMessage || "写一句话，留给未来的自己。"; });
  document.querySelectorAll("[data-has-future]").forEach((element) => { element.hidden = !profile.futureMessage; });
}

window.addEventListener("become:data-changed", (event) => { if (event.detail?.key === KEYS.profile) renderGlobalProfile(); });
window.addEventListener("storage", (event) => { if (event.key === KEYS.profile) renderGlobalProfile(); });

let toastTimer;
export function toast(message) {
  let element = document.querySelector("#toast");
  if (!element) {
    element = document.createElement("div");
    element.id = "toast";
    element.className = "toast";
    element.setAttribute("role", "status");
    element.setAttribute("aria-live", "polite");
    document.body.append(element);
  }
  clearTimeout(toastTimer);
  element.textContent = message;
  element.classList.add("is-visible");
  toastTimer = setTimeout(() => element.classList.remove("is-visible"), 2200);
}

export function formatDate(key, includeYear = true) {
  const date = new Date(`${key}T12:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    ...(includeYear ? { year: "numeric" } : {}), month: "long", day: "numeric", weekday: "short",
  }).format(date);
}

export function formatTime(iso) {
  return new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function openDialog(dialog) { if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", ""); }
export function closeDialog(dialog) { if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open"); }

export function daysUntil(dateString) {
  const end = new Date(`${dateString}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((end - today) / 86400000);
}

export function escapeText(value = "") { return String(value); }
