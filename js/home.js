import { dateKey, getDailyState, getEntries, getLongGoals, getProfile, KEYS, saveEntries, uid } from "./storage.js";
import { formatTime, initNavigation, toast } from "./shared.js";
import { compressImage } from "./images.js";

initNavigation();
const today = new Date();
const todayKey = dateKey(today);
let selectedStatus = null;
let pendingPhotos = [];

document.querySelector("#today-date").textContent = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(today);
function renderGreeting() {
  const hour = today.getHours();
  const greeting = hour < 6 ? "夜深了，也要照顾好自己" : hour < 12 ? "早上好，为今天留下一点痕迹" : hour < 18 ? "下午好，记下正在发生的事" : "晚上好，安静地回望今天";
  document.querySelector("#greeting").textContent = `${getProfile().nickname || "我"}，${greeting}`;
}
renderGreeting();

const form = document.querySelector("#journal-form");
const input = document.querySelector("#journal-input");
const statusGrid = document.querySelector("#status-grid");
const customWrap = document.querySelector("#custom-status-wrap");
const customInput = document.querySelector("#custom-status-input");
const quickPhotosInput = document.querySelector("#quick-photos");

quickPhotosInput.addEventListener("change", async (event) => {
  const files = [...event.target.files].slice(0, Math.max(0, 3 - pendingPhotos.length));
  if (!files.length) return;
  toast("正在处理照片…");
  try {
    for (const file of files) pendingPhotos.push(await compressImage(file));
    renderPhotoPreview();
    toast("照片已准备好");
  } catch (error) {
    console.warn(error);
    toast("这张照片无法读取");
  }
  event.target.value = "";
});

function renderPhotoPreview() {
  const preview = document.querySelector("#quick-photo-preview");
  preview.replaceChildren();
  pendingPhotos.forEach((source, index) => {
    const item = document.createElement("div");
    const image = document.createElement("img");
    image.src = source;
    image.alt = `待保存的照片 ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.setAttribute("aria-label", `移除照片 ${index + 1}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => { pendingPhotos.splice(index, 1); renderPhotoPreview(); });
    item.append(image, remove);
    preview.append(item);
  });
}

statusGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-status]");
  if (!button) return;
  const clear = selectedStatus?.type === button.dataset.status;
  statusGrid.querySelectorAll("[data-status]").forEach((chip) => { chip.classList.remove("is-selected"); chip.setAttribute("aria-pressed", "false"); });
  selectedStatus = clear ? null : { type: button.dataset.status, icon: button.dataset.icon, label: button.dataset.label };
  if (selectedStatus) { button.classList.add("is-selected"); button.setAttribute("aria-pressed", "true"); }
  customWrap.hidden = selectedStatus?.type !== "custom";
  if (selectedStatus?.type === "custom") customInput.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const content = input.value.trim();
  if (!content) { input.focus(); toast("先写下一句话吧"); return; }
  if (selectedStatus?.type === "custom") {
    const label = customInput.value.trim();
    if (!label) { customInput.focus(); toast("请填写自定义状态"); return; }
    selectedStatus = { ...selectedStatus, label };
  }
  const now = new Date();
  const entries = getEntries();
  entries.push({ id: uid(), category: "quick", status: selectedStatus ? { ...selectedStatus } : null, content, dateKey: dateKey(now), createdAt: now.toISOString(), updatedAt: now.toISOString(), photos: [...pendingPhotos] });
  if (!saveEntries(entries)) { toast("保存失败，浏览器空间可能不足"); return; }
  form.reset(); selectedStatus = null; customWrap.hidden = true; pendingPhotos = []; renderPhotoPreview();
  statusGrid.querySelectorAll("[data-status]").forEach((chip) => { chip.classList.remove("is-selected"); chip.setAttribute("aria-pressed", "false"); });
  renderOverview(); toast("这一刻已经记下");
});

function renderOverview() {
  const entries = getEntries();
  const daily = getDailyState(todayKey);
  const todayEntries = entries.filter((entry) => (entry.dateKey || dateKey(new Date(entry.createdAt))) === todayKey);
  document.querySelector("#record-overview").textContent = `${todayEntries.length} 个片刻`;
  const completed = daily.goals.filter((goal) => goal.completed).length;
  document.querySelector("#daily-goal-overview").textContent = daily.goals[0]?.text || "还没有写下目标";
  document.querySelector("#daily-goal-detail").textContent = daily.goals.length ? `${completed} / ${daily.goals.length} 已完成` : "让方向轻一点，也清楚一点";
  const goals = getLongGoals();
  const active = goals.find((goal) => goal.status !== "completed") || goals[0];
  document.querySelector("#long-goal-overview").textContent = active?.name || "还没有长期目标";
  document.querySelector("#long-goal-detail").textContent = active ? `当前进度 ${Number(active.progress) || 0}%` : "想一想，你正在成为谁";
  renderMoments(todayEntries);
}

function renderMoments(todayEntries) {
  const section = document.querySelector("#home-moments");
  const list = document.querySelector("#moment-list");
  const sorted = [...todayEntries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3);
  section.hidden = sorted.length === 0;
  list.replaceChildren();
  sorted.forEach((entry) => {
    const article = document.createElement("article");
    article.className = "moment-card";
    const header = document.createElement("div");
    header.className = "moment-meta";
    const status = document.createElement("span");
    status.textContent = `${entry.status?.icon || "○"} ${entry.status?.label || "今日记录"}`;
    const time = document.createElement("time");
    time.textContent = formatTime(entry.createdAt);
    header.append(status, time);
    const content = document.createElement("p");
    content.textContent = entry.content || entry.title || "";
    article.append(header, content);
    if (entry.photos?.length) {
      const photos = document.createElement("div");
      photos.className = "moment-photos";
      entry.photos.forEach((source, index) => { const image = document.createElement("img"); image.src = source; image.alt = `今日记录照片 ${index + 1}`; photos.append(image); });
      article.append(photos);
    }
    list.append(article);
  });
}

window.addEventListener("become:data-changed", (event) => { if (event.detail?.key === KEYS.profile) renderGreeting(); });
window.addEventListener("storage", (event) => { if (event.key === KEYS.profile) { renderGreeting(); renderOverview(); } });

renderOverview();
