import { getProfile, saveProfile } from "./storage.js";
import { initNavigation, renderGlobalProfile, toast } from "./shared.js";
import { compressImage } from "./images.js";

initNavigation();
let profile = getProfile();
let pendingAvatar = profile.avatar;
const form = document.querySelector("#profile-form");
const preview = document.querySelector("#avatar-preview");

function render() {
  document.querySelector("#profile-nickname").value = profile.nickname;
  document.querySelector("#profile-bio").value = profile.bio;
  document.querySelector("#profile-belief").value = profile.belief;
  document.querySelector("#profile-future").value = profile.futureMessage;
  renderAvatar(profile.avatar);
}

function renderAvatar(source) {
  preview.replaceChildren();
  if (source) { const image = document.createElement("img"); image.src = source; image.alt = "我的头像"; preview.append(image); }
  else preview.textContent = (document.querySelector("#profile-nickname").value || "我").slice(0, 1);
}

document.querySelector("#avatar-input").addEventListener("change", async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try { pendingAvatar = await compressImage(file, { maxSize: 420, quality: .8, square: true }); renderAvatar(pendingAvatar); document.querySelector("#profile-save-state").textContent = "头像已选择，记得保存"; }
  catch (error) { console.warn(error); toast("无法读取这张图片"); }
});

form.addEventListener("input", () => { document.querySelector("#profile-save-state").textContent = "有尚未保存的修改"; });
form.addEventListener("submit", (event) => {
  event.preventDefault();
  profile = { avatar: pendingAvatar, nickname: document.querySelector("#profile-nickname").value.trim(), bio: document.querySelector("#profile-bio").value.trim(), belief: document.querySelector("#profile-belief").value.trim(), futureMessage: document.querySelector("#profile-future").value.trim(), updatedAt: new Date().toISOString() };
  if (!saveProfile(profile)) { toast("保存失败，头像文件可能过大"); return; }
  renderGlobalProfile(profile);
  document.querySelector("#profile-save-state").textContent = "已保存到当前浏览器"; toast("我的资料已保存");
});
render();
