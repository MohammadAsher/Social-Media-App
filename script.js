// ---------------- UTILITIES & THEME ----------------
let activeView = "feed";
let activeProfileUsername = null;
let activeProfileTab = "posts";
let activeExploreFilter = "all";
let activeCommentPostId = null;
let pendingDeletePostId = null;
let selectedCoverTheme = "ocean";
let lastLikedPostId = null;
let mediaTapTimers = new Map();

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getUsers() {
  try {
    const raw = JSON.parse(localStorage.getItem("users"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem("users", JSON.stringify(users));
}

function getCurrentUsername() {
  return localStorage.getItem("currentUser");
}

function getUserRecord(users, username) {
  const user = users.find((u) => u.username === username);
  if (!user) return null;
  if (!Array.isArray(user.posts)) user.posts = [];
  if (!Array.isArray(user.followers)) user.followers = [];
  if (!Array.isArray(user.following)) user.following = [];
  if (!Array.isArray(user.bookmarks)) user.bookmarks = [];
  if (!Array.isArray(user.notifications)) user.notifications = [];
  if (!user.displayName) user.displayName = user.username;
  if (typeof user.bio !== "string") user.bio = "";
  if (!user.coverTheme) user.coverTheme = "ocean";
  return user;
}

function getInitials(name) {
  if (!name) return "?";
  const parts = String(name).trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
}

function getAvatarGradient(username) {
  const gradients = [
    "from-blue-600 to-indigo-600",
    "from-emerald-600 to-teal-600",
    "from-rose-600 to-orange-500",
    "from-violet-600 to-purple-600",
    "from-sky-600 to-cyan-600",
    "from-amber-600 to-rose-600",
  ];
  let hash = 0;
  for (let i = 0; i < String(username).length; i++) {
    hash = String(username).charCodeAt(i) + ((hash << 5) - hash);
  }
  return gradients[Math.abs(hash) % gradients.length];
}

function getCoverGradient(theme) {
  switch (theme) {
    case "slate":
      return "from-slate-800 via-zinc-800 to-slate-900";
    case "emerald":
      return "from-emerald-600 via-teal-600 to-cyan-700";
    case "rose":
      return "from-rose-600 via-pink-600 to-amber-500";
    case "ocean":
    default:
      return "from-blue-600 via-indigo-600 to-violet-700";
  }
}

function formatRelativeTime(timestampMs, fallbackStr) {
  if (!timestampMs || typeof timestampMs !== "number") return fallbackStr || "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return fallbackStr || new Date(timestampMs).toLocaleDateString();
}

function renderAvatar(username, sizeClass = "w-10 h-10", withRing = false) {
  const safeName = escapeHtml(username);
  const initials = escapeHtml(getInitials(username));
  const gradient = getAvatarGradient(username);

  const inner = `
    <div class="relative ${sizeClass} rounded-full overflow-hidden bg-gradient-to-br ${gradient} text-white flex items-center justify-center font-display font-bold text-xs shrink-0 select-none">
      <span>${initials}</span>
    </div>
  `;

  if (withRing) {
    return `<div class="avatar-ring rounded-full shrink-0">${inner}</div>`;
  }
  return inner;
}

function formatPostText(text) {
  const escaped = escapeHtml(text || "");
  return escaped.replace(/(#[a-zA-Z0-9_]+)/g, (tag) => {
    return `<button type="button" onclick="event.stopPropagation(); filterByHashtag('${tag}')" class="text-blue-600 dark:text-blue-400 hover:underline font-medium">${tag}</button>`;
  });
}

function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.classList.toggle("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  const label = document.getElementById("themeLabel");
  if (label) {
    label.innerText = isDark ? "Light Mode" : "Dark Mode";
  }
}

function syncThemeLabel() {
  const label = document.getElementById("themeLabel");
  if (label) {
    const isDark = document.documentElement.classList.contains("dark");
    label.innerText = isDark ? "Light Mode" : "Dark Mode";
  }
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPassword = input.type === "password";
  input.type = isPassword ? "text" : "password";
  if (btn) {
    btn.setAttribute("aria-pressed", String(isPassword));
    const eyeOpen = btn.querySelector(".eye-open");
    const eyeClosed = btn.querySelector(".eye-closed");
    if (eyeOpen && eyeClosed) {
      eyeOpen.classList.toggle("hidden", isPassword);
      eyeClosed.classList.toggle("hidden", !isPassword);
    }
  }
}

// ---------------- AUTH SHOWCASE & TRANSITIONS ----------------
const AUTH_SHOWCASE_SLIDES = [
  {
    headline: "Moments worth sharing, captured in real time.",
    tagline: "Publish photo dispatches, spark lively threads, and connect with creators without algorithmic clutter.",
    card1Title: "Maya & 18 others liked your post",
    card1Sub: "Golden hour set · 2m ago",
    card2Author: "@elenalin",
    card2Meta: "128 likes · 19 replies",
    card2Body: "Rooftop espresso and 35mm test shots before dusk settles over the harbor.",
  },
  {
    headline: "Your creative studio, connected to the community.",
    tagline: "Share late-night works in progress, design notes, and behind-the-scenes snapshots.",
    card1Title: "Noah bookmarked your studio note",
    card1Sub: "Lighting & Spatial Design · 6m ago",
    card2Author: "@marcochen",
    card2Meta: "94 likes · 12 replies",
    card2Body: "Warm tungsten desk lamps against twilight skyline—wrapping up tonight's layout sprint.",
  },
  {
    headline: "Curated gatherings, live music, and local culture.",
    tagline: "Discover people who share your taste across photography, vinyl sessions, and creative cities.",
    card1Title: "Sara started following you",
    card1Sub: "Vinyl & Sound Collective · Just now",
    card2Author: "@djtessa",
    card2Meta: "215 likes · 42 replies",
    card2Body: "Spinning rare soul and ambient pressings all evening down on Mercer Street.",
  },
  {
    headline: "Every trail and sunrise, archived in one stream.",
    tagline: "Organize favorite posts into bookmarks and build a profile that reflects your voice.",
    card1Title: "Liam replied: Unreal colors!",
    card1Sub: "Dawn Ridge Trail · 14m ago",
    card2Author: "@clairev",
    card2Meta: "163 likes · 27 replies",
    card2Body: "First light breaking through the sea mist along the Cornwall cliffs. #film",
  },
];

let authSlideIndex = 0;
let authSlideTimer = null;

function applyAuthSlide(index) {
  authSlideIndex = ((index % AUTH_SHOWCASE_SLIDES.length) + AUTH_SHOWCASE_SLIDES.length) % AUTH_SHOWCASE_SLIDES.length;
  const slideData = AUTH_SHOWCASE_SLIDES[authSlideIndex];

  document.querySelectorAll(".auth-slide").forEach((el, idx) => {
    const img = el.querySelector("img");
    if (idx === authSlideIndex) {
      el.classList.remove("opacity-0");
      el.classList.add("opacity-100");
      if (img) {
        img.classList.remove("ken-burns-active");
        void img.offsetWidth;
        img.classList.add("ken-burns-active");
      }
    } else {
      el.classList.remove("opacity-100");
      el.classList.add("opacity-0");
    }
  });

  document.querySelectorAll(".auth-progress-bar").forEach((bar, idx) => {
    bar.classList.remove("animate-slide-progress", "scale-x-0", "scale-x-100");
    void bar.offsetWidth;
    if (idx < authSlideIndex) {
      bar.classList.add("scale-x-100");
    } else if (idx === authSlideIndex) {
      bar.classList.add("animate-slide-progress");
    } else {
      bar.classList.add("scale-x-0");
    }
  });

  const copyWrap = document.getElementById("showcaseCopy");
  const floatTop = document.getElementById("showcaseFloatTop");
  const floatBottom = document.getElementById("showcaseFloatBottom");

  if (copyWrap) copyWrap.style.opacity = "0";
  if (floatTop) floatTop.style.opacity = "0.25";
  if (floatBottom) floatBottom.style.opacity = "0.25";

  setTimeout(() => {
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.innerText = val;
    };
    setTxt("showcaseHeadline", slideData.headline);
    setTxt("showcaseTagline", slideData.tagline);
    setTxt("showcaseCard1Title", slideData.card1Title);
    setTxt("showcaseCard1Sub", slideData.card1Sub);
    setTxt("showcaseCard2Author", slideData.card2Author);
    setTxt("showcaseCard2Meta", slideData.card2Meta);
    setTxt("showcaseCard2Body", slideData.card2Body);

    if (copyWrap) copyWrap.style.opacity = "1";
    if (floatTop) floatTop.style.opacity = "1";
    if (floatBottom) floatBottom.style.opacity = "1";
  }, 180);
}

function goToAuthSlide(index) {
  applyAuthSlide(index);
  if (authSlideTimer) clearInterval(authSlideTimer);
  authSlideTimer = setInterval(() => {
    applyAuthSlide(authSlideIndex + 1);
  }, 3800);
}

function initAuthShowcase() {
  if (!document.getElementById("authSlideImages")) return;
  goToAuthSlide(0);
}

function navigateAuthPage(targetUrl) {
  const shell = document.getElementById("authCardShell");
  if (shell) {
    shell.classList.add("auth-leaving");
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 180);
  } else {
    window.location.href = targetUrl;
  }
}

function setAuthSubmitting(isSubmitting, loadingText, defaultText) {
  const btn = document.getElementById("authSubmitBtn");
  const spinner = document.getElementById("authSubmitSpinner");
  const label = document.getElementById("authSubmitLabel");
  if (btn) btn.disabled = isSubmitting;
  if (spinner) spinner.classList.toggle("hidden", !isSubmitting);
  if (label) label.innerText = isSubmitting ? loadingText : defaultText;
}

// ---------------- TOAST NOTIFICATIONS ----------------
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const palette = {
    success: "bg-white dark:bg-zinc-900 border-emerald-200 dark:border-emerald-900/70 text-slate-900 dark:text-zinc-100",
    error: "bg-white dark:bg-zinc-900 border-rose-200 dark:border-rose-900/70 text-slate-900 dark:text-zinc-100",
    info: "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100",
  };

  const icons = {
    success: `<svg class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>`,
    error: `<svg class="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" /></svg>`,
    info: `<svg class="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" /></svg>`,
  };

  const toast = document.createElement("div");
  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium animate-toast-in ${palette[type] || palette.info}`;
  toast.innerHTML = `${icons[type] || icons.info}<span class="flex-1">${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = "opacity 180ms ease, transform 180ms ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-6px)";
    setTimeout(() => toast.remove(), 190);
  }, 2800);
}

function showAuthError(message) {
  const box = document.getElementById("auth-error");
  const text = document.getElementById("auth-error-text");
  if (box && text) {
    text.innerText = message;
    box.classList.remove("hidden");
  } else {
    showToast(message, "error");
  }
}

function clearAuthError() {
  const box = document.getElementById("auth-error");
  if (box) box.classList.add("hidden");
}

// ---------------- SIGNUP ----------------
function signup() {
  clearAuthError();
  let username = document.getElementById("su-username").value.trim();
  let email = document.getElementById("su-email").value.trim();
  let password = document.getElementById("su-password").value.trim();

  if (!username || !email || !password) {
    showAuthError("Please fill in username, email, and password.");
    return;
  }

  let users = getUsers();

  if (users.some((u) => u.username === username)) {
    showAuthError("That username is already taken.");
    return;
  }
  if (users.some((u) => u.email === email)) {
    showAuthError("That email is already registered.");
    return;
  }

  setAuthSubmitting(true, "Creating account...", "Create Account");
  users.push({
    username,
    email,
    password,
    displayName: username,
    bio: "",
    coverTheme: "ocean",
    followers: [],
    following: [],
    bookmarks: [],
    notifications: [],
    posts: [],
    createdAt: Date.now(),
  });
  saveUsers(users);

  showToast("Account created! Taking you to sign in...", "success");
  setTimeout(() => {
    window.location.href = "index.html";
  }, 650);
}

// ---------------- LOGIN ----------------
function login() {
  clearAuthError();
  let input = document.getElementById("li-username").value.trim();
  let password = document.getElementById("li-password").value.trim();

  if (!input || !password) {
    showAuthError("Enter your username/email and password.");
    return;
  }

  let users = getUsers();
  let found = users.find((u) => (u.username === input || u.email === input) && u.password === password);
  if (!found) {
    showAuthError("Invalid username/email or password.");
    return;
  }

  setAuthSubmitting(true, "Signing in...", "Sign In");
  localStorage.setItem("currentUser", found.username);
  showToast(`Welcome back, ${found.displayName || found.username}!`, "success");
  setTimeout(() => {
    window.location.href = "home.html";
  }, 500);
}

// ---------------- LOAD HOME ----------------
function loadHome() {
  let user = getCurrentUsername();
  if (!user) {
    window.location.href = "index.html";
    return;
  }

  syncThemeLabel();

  const users = getUsers();
  const current = getUserRecord(users, user);
  if (!current) {
    localStorage.removeItem("currentUser");
    window.location.href = "index.html";
    return;
  }
  saveUsers(users);

  const userNameEl = document.getElementById("userName");
  const sidebarHandleEl = document.getElementById("sidebarHandle");
  const sidebarAvatarEl = document.getElementById("sidebarAvatar");
  const composerAvatarEl = document.getElementById("composerAvatar");

  if (userNameEl) userNameEl.innerText = current.displayName || user;
  if (sidebarHandleEl) sidebarHandleEl.innerText = `@${user}`;
  if (sidebarAvatarEl) {
    sidebarAvatarEl.className = `w-8 h-8 rounded-full bg-gradient-to-br ${getAvatarGradient(user)} text-white text-xs font-display font-bold flex items-center justify-center shrink-0`;
    sidebarAvatarEl.innerText = getInitials(user);
  }
  if (composerAvatarEl) {
    composerAvatarEl.className = `w-10 h-10 rounded-full bg-gradient-to-br ${getAvatarGradient(user)} text-white text-xs font-display font-bold flex items-center justify-center shrink-0`;
    composerAvatarEl.innerText = getInitials(user);
  }

  updateSortTabsUI();
  updateNavActiveUI();
  updateNotificationBadges();
  renderSidebarDiscovery();

  // Render sleek skeleton loaders briefly on initial entry
  renderFeedSkeletons("feed", 3);
  setTimeout(() => {
    displayFeed();
  }, 240);
}

// ---------------- COMPOSER HELPERS ----------------
function handleComposerInput(textarea, counterId) {
  const countEl = document.getElementById(counterId);
  if (countEl) {
    countEl.innerText = `${textarea.value.length}/500`;
  }
  textarea.style.height = "auto";
  textarea.style.height = Math.min(textarea.scrollHeight, 220) + "px";
}

function previewComposerFile(input, wrapId, imgId) {
  const file = input.files && input.files[0];
  const wrap = document.getElementById(wrapId);
  const img = document.getElementById(imgId);
  if (!file || !wrap || !img) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    img.src = e.target.result;
    wrap.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
}

function clearComposerImage() {
  const input = document.getElementById("postImage");
  const wrap = document.getElementById("composerPreviewWrap");
  const img = document.getElementById("composerPreviewImg");
  if (input) input.value = "";
  if (img) img.src = "";
  if (wrap) wrap.classList.add("hidden");
}

function clearModalImage() {
  const input = document.getElementById("modalPostImage");
  const wrap = document.getElementById("modalPreviewWrap");
  const img = document.getElementById("modalPreviewImg");
  if (input) input.value = "";
  if (img) img.src = "";
  if (wrap) wrap.classList.add("hidden");
}

function insertTag(tag) {
  const textarea = document.getElementById("postText");
  if (!textarea) return;
  const prefix = textarea.value && !textarea.value.endsWith(" ") ? " " : "";
  textarea.value = (textarea.value + prefix + tag + " ").slice(0, 500);
  handleComposerInput(textarea, "composerCount");
  textarea.focus();
}

function openCreatePostModal() {
  const modal = document.getElementById("createPostModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  setTimeout(() => {
    document.getElementById("modalPostText")?.focus();
  }, 50);
}

function closeCreatePostModal() {
  document.getElementById("createPostModal")?.classList.add("hidden");
}

function submitModalPost() {
  const textEl = document.getElementById("modalPostText");
  const fileEl = document.getElementById("modalPostImage");
  const text = textEl ? textEl.value.trim() : "";
  const imageFile = fileEl && fileEl.files ? fileEl.files[0] : null;

  if (!text && !imageFile) {
    showToast("Write something or attach a photo first.", "error");
    return;
  }

  publishPostData(text, imageFile, () => {
    if (textEl) {
      textEl.value = "";
      handleComposerInput(textEl, "modalComposerCount");
    }
    clearModalImage();
    closeCreatePostModal();
    if (activeView !== "feed") switchView("feed");
  });
}

// ---------------- ADD POST ----------------
function addPost() {
  let textEl = document.getElementById("postText");
  let imageEl = document.getElementById("postImage");
  let text = textEl.value.trim();
  let imageFile = imageEl.files[0];

  if (!text && !imageFile) {
    showToast("Add text or a photo to publish.", "error");
    return;
  }

  publishPostData(text, imageFile, () => {
    textEl.value = "";
    textEl.style.height = "auto";
    const counter = document.getElementById("composerCount");
    if (counter) counter.innerText = "0/500";
    clearComposerImage();
  });
}

function publishPostData(text, imageFile, onDone) {
  const createPost = (imgData = null) => {
    let users = getUsers();
    let current = getUserRecord(users, getCurrentUsername());
    if (!current) return;

    let postID = Date.now();
    let post = {
      id: postID,
      user: current.username,
      text,
      image: imgData,
      likes: [],
      reposts: [],
      comments: [],
      createdAt: new Date().toLocaleString(),
    };

    current.posts.unshift(post);
    saveUsers(users);

    if (onDone) onDone();
    showToast("Post published to the stream.", "success");
    refreshAllActiveViews();
  };

  if (imageFile) {
    let reader = new FileReader();
    reader.onload = function (e) {
      createPost(e.target.result);
    };
    reader.readAsDataURL(imageFile);
  } else {
    createPost();
  }
}

// ---------------- SKELETON LOADERS ----------------
function renderFeedSkeletons(containerId, count = 3) {
  const container = document.getElementById(containerId);
  if (!container) return;
  let html = "";
  for (let i = 0; i < count; i++) {
    html += `
      <div class="bg-white dark:bg-[#101116] border border-slate-200 dark:border-[#22242E] rounded-2xl p-5 space-y-4 surface-card">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
          <div class="space-y-2 flex-1">
            <div class="h-3.5 w-32 rounded-md bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
            <div class="h-2.5 w-20 rounded-md bg-slate-100 dark:bg-[#181A22]/70 skeleton-shimmer"></div>
          </div>
        </div>
        <div class="space-y-2">
          <div class="h-3.5 w-full rounded-md bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
          <div class="h-3.5 w-4/5 rounded-md bg-slate-100 dark:bg-[#181A22]/70 skeleton-shimmer"></div>
        </div>
        <div class="h-44 w-full rounded-xl bg-slate-100 dark:bg-[#181A22]/60 skeleton-shimmer"></div>
        <div class="flex items-center gap-6 pt-1">
          <div class="h-4 w-12 rounded-md bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
          <div class="h-4 w-12 rounded-md bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
          <div class="h-4 w-12 rounded-md bg-slate-200 dark:bg-[#181A22] skeleton-shimmer"></div>
        </div>
      </div>
    `;
  }
  container.innerHTML = html;
}

// ---------------- EMPTY STATES ----------------
function renderEmptyState({ title, description, ctaLabel, ctaAction, iconType = "feed" }) {
  const icons = {
    feed: `<svg class="w-10 h-10 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z" /></svg>`,
    search: `<svg class="w-10 h-10 text-slate-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>`,
    bookmark: `<svg class="w-10 h-10 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" /></svg>`,
    bell: `<svg class="w-10 h-10 text-slate-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" /></svg>`,
    media: `<svg class="w-10 h-10 text-slate-400 dark:text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z" /></svg>`,
  };

  return `
    <div class="bg-white dark:bg-[#101116] border border-slate-200 dark:border-[#22242E] rounded-2xl p-10 text-center flex flex-col items-center justify-center surface-card">
      <div class="w-16 h-16 rounded-2xl bg-[#EEF2F7] dark:bg-[#181A22] flex items-center justify-center mb-4">
        ${icons[iconType] || icons.feed}
      </div>
      <h3 class="font-display text-lg font-bold text-slate-900 dark:text-white mb-1.5">${escapeHtml(title)}</h3>
      <p class="text-sm text-slate-500 dark:text-zinc-400 max-w-xs leading-relaxed mb-5">${escapeHtml(description)}</p>
      ${
        ctaLabel && ctaAction
          ? `<button type="button" onclick="${ctaAction}" class="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-display font-semibold text-sm shadow-sm shadow-blue-600/20 active:scale-95 transition-all">${escapeHtml(ctaLabel)}</button>`
          : ""
      }
    </div>
  `;
}

// ---------------- POST CARD RENDERER ----------------
function createPostCardElement(post, users, current, idx = 0) {
  const author = getUserRecord(users, post.user) || { username: post.user, displayName: post.user, posts: [] };
  const likes = Array.isArray(post.likes) ? post.likes : [];
  const reposts = Array.isArray(post.reposts) ? post.reposts : [];
  const comments = Array.isArray(post.comments) ? post.comments : [];
  const liked = likes.includes(current.username);
  const reposted = reposts.includes(current.username);
  const bookmarked = current.bookmarks.includes(post.id);
  const isOwner = post.user === current.username;
  const isVerified = author.posts.length > 0;
  const relTime = formatRelativeTime(post.id, post.createdAt);
  const popAnim = lastLikedPostId === post.id && liked ? "animate-heart-pop" : "";

  const card = document.createElement("article");
  card.className = "bg-white dark:bg-[#101116] border border-slate-200 dark:border-[#22242E] rounded-2xl p-4 sm:p-5 hover:border-slate-300 dark:hover:border-zinc-700 surface-card surface-card-hover animate-card-in";
  card.style.animationDelay = `${Math.min(idx * 35, 180)}ms`;

  card.innerHTML = `
    <!-- Card Header -->
    <div class="flex items-start justify-between gap-3 mb-3">
      <button type="button" onclick="openProfile('${escapeHtml(post.user)}')" class="flex items-center gap-3 min-w-0 text-left group">
        ${renderAvatar(post.user, "w-10 h-10", isVerified)}
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-display font-semibold text-[15px] text-slate-900 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">${escapeHtml(author.displayName || post.user)}</span>
            ${
              isVerified
                ? `<svg class="w-4 h-4 text-blue-600 dark:text-blue-500 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-label="Active creator">
                    <path fill-rule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clip-rule="evenodd" />
                  </svg>`
                : ""
            }
          </div>
          <div class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-500">
            <span class="truncate">@${escapeHtml(post.user)}</span>
            <span aria-hidden="true">·</span>
            <time title="${escapeHtml(post.createdAt || "")}">${escapeHtml(relTime)}</time>
          </div>
        </div>
      </button>

      ${
        isOwner
          ? `<button type="button" onclick="deletePost(${post.id})" aria-label="Delete post" title="Delete post"
              class="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-95 transition-all shrink-0">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
              </svg>
            </button>`
          : ""
      }
    </div>

    <!-- Caption -->
    ${
      post.text
        ? `<p class="text-[15px] leading-[1.6] text-slate-800 dark:text-zinc-200 whitespace-pre-line break-words mb-3">${formatPostText(post.text)}</p>`
        : ""
    }

    <!-- Media with Double-Tap to Like + Lightbox -->
    ${
      post.image
        ? `<div class="relative rounded-xl overflow-hidden border border-slate-100 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-950 mb-3 cursor-pointer select-none group"
              onclick="handleMediaInteraction(event, ${post.id}, this)">
            <img src="${post.image}" alt="Post attachment by ${escapeHtml(post.user)}" referrerpolicy="no-referrer"
              class="w-full max-h-[480px] object-cover transition-transform duration-300 group-hover:scale-[1.01]" />
            <div class="media-heart-overlay pointer-events-none hidden absolute inset-0 flex items-center justify-center bg-black/10">
              <svg class="w-20 h-20 text-white drop-shadow-xl" viewBox="0 0 24 24" fill="currentColor">
                <path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" />
              </svg>
            </div>
            <button type="button" onclick="event.stopPropagation(); openLightboxByPostId(${post.id})" aria-label="Expand image"
              class="opacity-0 group-hover:opacity-100 absolute bottom-2.5 right-2.5 min-w-[34px] min-h-[34px] px-2.5 rounded-lg bg-zinc-950/70 backdrop-blur-xs text-white text-xs font-medium flex items-center gap-1 transition-opacity">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
            </button>
          </div>`
        : ""
    }

    <!-- Action Bar -->
    <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800/70 -mx-1.5">
      <div class="flex items-center gap-1 sm:gap-2">
        <!-- Like -->
        <button type="button" onclick="toggleLike(${post.id})" aria-label="Like post"
          class="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium active:scale-90 transition-all ${
            liked
              ? "text-rose-600 dark:text-rose-500 bg-rose-50 dark:bg-rose-950/30"
              : "text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80"
          }">
          <svg class="w-[18px] h-[18px] ${popAnim}" viewBox="0 0 24 24" fill="${liked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z" />
          </svg>
          <span class="font-mono-nums">${likes.length}</span>
        </button>

        <!-- Comment -->
        <button type="button" onclick="openComments(${post.id})" aria-label="Comments"
          class="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 active:scale-90 transition-all">
          <svg class="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785A5.969 5.969 0 0 0 6 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337Z" />
          </svg>
          <span class="font-mono-nums">${comments.length}</span>
        </button>

        <!-- Repost -->
        <button type="button" onclick="toggleRepost(${post.id})" aria-label="Repost"
          class="min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium active:scale-90 transition-all ${
            reposted
              ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30"
              : "text-slate-500 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80"
          }">
          <svg class="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
            <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 0 0-3.7-3.7 48.678 48.678 0 0 0-7.324 0 4.006 4.006 0 0 0-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 0 0 3.7 3.7 48.656 48.656 0 0 0 7.324 0 4.006 48.656 0 0 0 3.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3-3 3" />
          </svg>
          <span class="font-mono-nums">${reposts.length}</span>
        </button>
      </div>

      <div class="flex items-center gap-1">
        <!-- Bookmark -->
        <button type="button" onclick="toggleBookmark(${post.id})" aria-label="Bookmark post"
          class="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center active:scale-90 transition-all ${
            bookmarked
              ? "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30"
              : "text-slate-500 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80"
          }">
          <svg class="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="${bookmarked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9">
            <path stroke-linecap="round" stroke-linejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" />
          </svg>
        </button>

        <!-- Share -->
        <button type="button" onclick="sharePost(${post.id})" aria-label="Share post"
          class="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 active:scale-90 transition-all">
          <svg class="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" />
          </svg>
        </button>
      </div>
    </div>
  `;

  return card;
}

// Double-tap media for Like vs single-tap Lightbox
function handleMediaInteraction(event, postID, wrapper) {
  const existingTimer = mediaTapTimers.get(postID);
  if (existingTimer) {
    clearTimeout(existingTimer);
    mediaTapTimers.delete(postID);

    // Double-tap detected -> like + floating heart animation
    const overlay = wrapper.querySelector(".media-heart-overlay");
    if (overlay) {
      overlay.classList.remove("hidden");
      const svg = overlay.querySelector("svg");
      if (svg) {
        svg.classList.remove("animate-double-tap-heart");
        void svg.offsetWidth;
        svg.classList.add("animate-double-tap-heart");
      }
      setTimeout(() => overlay.classList.add("hidden"), 800);
    }

    const users = getUsers();
    const owner = users.find((u) => (u.posts || []).some((p) => p.id === postID));
    const post = owner?.posts.find((p) => p.id === postID);
    const currentUser = getCurrentUsername();
    if (post && !post.likes.includes(currentUser)) {
      toggleLike(postID);
    }
  } else {
    const imgSrc = wrapper.querySelector("img")?.getAttribute("src");
    const timer = setTimeout(() => {
      mediaTapTimers.delete(postID);
      if (imgSrc) openLightbox(imgSrc);
    }, 240);
    mediaTapTimers.set(postID, timer);
  }
}

// ---------------- DISPLAY FEED ----------------
function displayFeed() {
  let feed = document.getElementById("feed");
  if (!feed) return;
  feed.innerHTML = "";

  let users = getUsers();
  let current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  let allPosts = [];
  users.forEach((u) => {
    if (Array.isArray(u.posts)) allPosts.push(...u.posts);
  });

  let search = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  updateSearchBannerUI(search);

  if (search) {
    allPosts = allPosts.filter((p) => {
      const textMatch = (p.text || "").toLowerCase().includes(search);
      const userMatch = (p.user || "").toLowerCase().includes(search);
      return textMatch || userMatch;
    });
  }

  let sort = document.getElementById("sortFilter")?.value || "latest";
  if (sort === "latest") allPosts.sort((a, b) => b.id - a.id);
  else if (sort === "oldest") allPosts.sort((a, b) => a.id - b.id);
  else if (sort === "mostLiked") allPosts.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));

  if (allPosts.length === 0) {
    if (search) {
      feed.innerHTML = renderEmptyState({
        title: "No matching posts",
        description: `We couldn't find any posts matching "${search}". Try another keyword or clear your filter.`,
        ctaLabel: "Clear search",
        ctaAction: "clearSearch()",
        iconType: "search",
      });
    } else {
      feed.innerHTML = renderEmptyState({
        title: "Your feed is quiet",
        description: "Be the first to start a conversation—share a photo or quick update with the community.",
        ctaLabel: "Create first post",
        ctaAction: "openCreatePostModal()",
        iconType: "feed",
      });
    }
    return;
  }

  allPosts.forEach((post, idx) => {
    feed.appendChild(createPostCardElement(post, users, current, idx));
  });
}

// ---------------- SORT & SEARCH SYNC ----------------
function setSortFilter(value) {
  const select = document.getElementById("sortFilter");
  if (select) select.value = value;
  updateSortTabsUI();
  displayFeed();
}

function updateSortTabsUI() {
  const currentSort = document.getElementById("sortFilter")?.value || "latest";
  document.querySelectorAll(".sort-tab").forEach((btn) => {
    const active = btn.dataset.sort === currentSort;
    btn.className = `sort-tab min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
      active
        ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-xs"
        : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
    }`;
  });
}

function handleSearchInput(val) {
  const mobileInput = document.getElementById("mobileSearchInput");
  if (mobileInput && mobileInput.value !== val) mobileInput.value = val;
  toggleSearchClearButtons(val);
  if (activeView === "explore") renderExplore();
  else displayFeed();
}

function syncSearchFromMobile(val) {
  const desktopInput = document.getElementById("searchInput");
  if (desktopInput) desktopInput.value = val;
  toggleSearchClearButtons(val);
  if (activeView === "explore") renderExplore();
  else displayFeed();
}

function toggleSearchClearButtons(val) {
  const hasVal = Boolean(val && val.trim());
  document.getElementById("desktopSearchClear")?.classList.toggle("hidden", !hasVal);
  document.getElementById("mobileSearchClear")?.classList.toggle("hidden", !hasVal);
}

function updateSearchBannerUI(search) {
  const banner = document.getElementById("activeSearchBanner");
  const queryEl = document.getElementById("activeSearchQuery");
  if (!banner || !queryEl) return;
  if (search) {
    queryEl.innerText = search;
    banner.classList.remove("hidden");
    banner.classList.add("flex");
  } else {
    banner.classList.add("hidden");
    banner.classList.remove("flex");
  }
}

function clearSearch() {
  const d = document.getElementById("searchInput");
  const m = document.getElementById("mobileSearchInput");
  if (d) d.value = "";
  if (m) m.value = "";
  toggleSearchClearButtons("");
  refreshAllActiveViews();
}

function toggleMobileSearch() {
  const bar = document.getElementById("mobileSearchBar");
  if (!bar) return;
  const willShow = bar.classList.contains("hidden");
  bar.classList.toggle("hidden");
  if (willShow) {
    document.getElementById("mobileSearchInput")?.focus();
  }
}

function filterByHashtag(tag) {
  const d = document.getElementById("searchInput");
  const m = document.getElementById("mobileSearchInput");
  if (d) d.value = tag;
  if (m) m.value = tag;
  toggleSearchClearButtons(tag);
  switchView("feed");
}

// ---------------- LIKE / REPOST / BOOKMARK / SHARE ----------------
function addNotification(targetUser, notif) {
  if (!targetUser || notif.from === targetUser.username) return;
  if (!Array.isArray(targetUser.notifications)) targetUser.notifications = [];
  targetUser.notifications.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    read: false,
    createdAt: Date.now(),
    ...notif,
  });
  targetUser.notifications = targetUser.notifications.slice(0, 50);
}

function toggleLike(postID) {
  let currentUser = getCurrentUsername();
  let users = getUsers();
  let postOwner = users.find((u) => (u.posts || []).some((p) => p.id === postID));
  if (!postOwner) return;
  let post = postOwner.posts.find((p) => p.id === postID);
  if (!post) return;
  if (!Array.isArray(post.likes)) post.likes = [];

  if (post.likes.includes(currentUser)) {
    post.likes = post.likes.filter((u) => u !== currentUser);
    lastLikedPostId = null;
  } else {
    post.likes.push(currentUser);
    lastLikedPostId = postID;
    addNotification(postOwner, {
      type: "like",
      from: currentUser,
      postId: postID,
      preview: (post.text || "your photo").slice(0, 60),
    });
  }

  saveUsers(users);
  refreshAllActiveViews();
  setTimeout(() => {
    lastLikedPostId = null;
  }, 400);
}

function toggleRepost(postID) {
  let currentUser = getCurrentUsername();
  let users = getUsers();
  let postOwner = users.find((u) => (u.posts || []).some((p) => p.id === postID));
  if (!postOwner) return;
  let post = postOwner.posts.find((p) => p.id === postID);
  if (!post) return;
  if (!Array.isArray(post.reposts)) post.reposts = [];

  if (post.reposts.includes(currentUser)) {
    post.reposts = post.reposts.filter((u) => u !== currentUser);
    showToast("Removed repost.", "info");
  } else {
    post.reposts.push(currentUser);
    addNotification(postOwner, {
      type: "repost",
      from: currentUser,
      postId: postID,
      preview: (post.text || "your post").slice(0, 60),
    });
    showToast("Reposted to your followers.", "success");
  }

  saveUsers(users);
  refreshAllActiveViews();
}

function toggleBookmark(postID) {
  let users = getUsers();
  let current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  if (current.bookmarks.includes(postID)) {
    current.bookmarks = current.bookmarks.filter((id) => id !== postID);
    showToast("Removed from Bookmarks.", "info");
  } else {
    current.bookmarks.unshift(postID);
    showToast("Saved to Bookmarks.", "success");
  }

  saveUsers(users);
  refreshAllActiveViews();
}

function sharePost(postID) {
  const url = `${window.location.origin}${window.location.pathname}#post-${postID}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).catch(() => {});
  }
  showToast("Post link copied to clipboard.", "success");
}

// ---------------- DELETE POST ----------------
function deletePost(postID) {
  pendingDeletePostId = postID;
  document.getElementById("deleteConfirmModal")?.classList.remove("hidden");
}

function closeDeleteModal() {
  pendingDeletePostId = null;
  document.getElementById("deleteConfirmModal")?.classList.add("hidden");
}

function confirmDeletePost() {
  if (!pendingDeletePostId) return;
  const postID = pendingDeletePostId;
  let users = getUsers();
  let postOwner = users.find((u) => (u.posts || []).some((p) => p.id === postID));
  if (postOwner) {
    postOwner.posts = postOwner.posts.filter((p) => p.id !== postID);
    saveUsers(users);
  }
  closeDeleteModal();
  if (activeCommentPostId === postID) closeComments();
  showToast("Post deleted.", "info");
  refreshAllActiveViews();
}

// ---------------- COMMENTS DRAWER ----------------
function openComments(postID) {
  activeCommentPostId = postID;
  const drawer = document.getElementById("commentsDrawer");
  if (!drawer) return;
  renderCommentsThread();
  drawer.classList.remove("hidden");
  setTimeout(() => {
    document.getElementById("commentInput")?.focus();
  }, 80);
}

function closeComments() {
  activeCommentPostId = null;
  document.getElementById("commentsDrawer")?.classList.add("hidden");
}

function renderCommentsThread() {
  const body = document.getElementById("commentsBody");
  const subtitle = document.getElementById("commentsSubtitle");
  if (!body || !activeCommentPostId) return;

  const users = getUsers();
  const currentUser = getCurrentUsername();
  const postOwner = users.find((u) => (u.posts || []).some((p) => p.id === activeCommentPostId));
  const post = postOwner?.posts.find((p) => p.id === activeCommentPostId);
  if (!post) {
    closeComments();
    return;
  }

  const comments = Array.isArray(post.comments) ? post.comments : [];
  if (subtitle) {
    subtitle.innerText = `${comments.length} ${comments.length === 1 ? "reply" : "replies"}`;
  }

  let html = `
    <div class="p-4 rounded-2xl bg-[#F4F6FA] dark:bg-[#07080B] border border-slate-200 dark:border-[#22242E] space-y-2">
      <div class="flex items-center gap-2.5">
        ${renderAvatar(post.user, "w-8 h-8")}
        <div class="min-w-0">
          <p class="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">${escapeHtml(postOwner.displayName || post.user)}</p>
          <p class="text-xs text-slate-500 dark:text-zinc-500">@${escapeHtml(post.user)} · ${escapeHtml(formatRelativeTime(post.id, post.createdAt))}</p>
        </div>
      </div>
      ${post.text ? `<p class="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">${escapeHtml(post.text)}</p>` : ""}
    </div>
  `;

  if (comments.length === 0) {
    html += `
      <div class="py-10 text-center">
        <p class="font-display font-semibold text-sm text-slate-700 dark:text-zinc-300">No replies yet</p>
        <p class="text-xs text-slate-500 dark:text-zinc-500 mt-1">Start the conversation below.</p>
      </div>
    `;
  } else {
    html += `<div class="space-y-3 pl-2 border-l border-slate-200 dark:border-zinc-800 ml-3">`;
    comments.forEach((c) => {
      const commentObj = typeof c === "string" ? { id: 0, user: "User", text: c, createdAt: Date.now() } : c;
      const isMine = commentObj.user === currentUser;
      const reactions = commentObj.reactions || {};
      const reactionEntries = Object.entries(reactions).filter(([, list]) => Array.isArray(list) && list.length > 0);

      html += `
        <div class="pl-3.5 group">
          <div class="flex items-start gap-2.5">
            ${renderAvatar(commentObj.user, "w-8 h-8")}
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <button type="button" onclick="closeComments(); openProfile('${escapeHtml(commentObj.user)}')" class="font-display font-semibold text-xs text-slate-900 dark:text-zinc-100 hover:underline truncate">@${escapeHtml(commentObj.user)}</button>
                  <span class="text-[11px] text-slate-400 dark:text-zinc-500">· ${escapeHtml(formatRelativeTime(commentObj.createdAt))}</span>
                </div>
                ${
                  isMine && commentObj.id
                    ? `<button type="button" onclick="deleteComment(${commentObj.id})" class="text-[11px] text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity">Delete</button>`
                    : ""
                }
              </div>
              <p class="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed mt-0.5 break-words">${escapeHtml(commentObj.text)}</p>
              <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                ${reactionEntries
                  .map(([emoji, arr]) => {
                    const reacted = arr.includes(currentUser);
                    return `<button type="button" onclick="toggleCommentReaction(${commentObj.id}, '${emoji}')"
                      class="px-2 py-0.5 rounded-lg text-xs border transition-colors ${
                        reacted
                          ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                          : "bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400"
                      }">${emoji} <span class="font-mono-nums text-[11px]">${arr.length}</span></button>`;
                  })
                  .join("")}
                ${
                  commentObj.id
                    ? `<button type="button" onclick="toggleCommentReaction(${commentObj.id}, '❤️')" class="px-1.5 py-0.5 rounded-md text-[11px] text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors">+ ❤️</button>`
                    : ""
                }
              </div>
            </div>
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }

  body.innerHTML = html;
}

function submitComment() {
  const input = document.getElementById("commentInput");
  const text = input ? input.value.trim() : "";
  if (!text || !activeCommentPostId) return;

  const users = getUsers();
  const currentUser = getCurrentUsername();
  const postOwner = users.find((u) => (u.posts || []).some((p) => p.id === activeCommentPostId));
  const post = postOwner?.posts.find((p) => p.id === activeCommentPostId);
  if (!post) return;

  if (!Array.isArray(post.comments)) post.comments = [];
  post.comments.push({
    id: Date.now(),
    user: currentUser,
    text,
    createdAt: Date.now(),
    reactions: {},
  });

  addNotification(postOwner, {
    type: "comment",
    from: currentUser,
    postId: post.id,
    preview: text.slice(0, 60),
  });

  saveUsers(users);
  input.value = "";
  renderCommentsThread();
  refreshAllActiveViews();
}

function quickReactComment(emoji) {
  const input = document.getElementById("commentInput");
  if (!input) return;
  input.value = (input.value ? input.value + " " : "") + emoji;
  input.focus();
}

function toggleCommentReaction(commentId, emoji) {
  if (!activeCommentPostId) return;
  const users = getUsers();
  const currentUser = getCurrentUsername();
  const postOwner = users.find((u) => (u.posts || []).some((p) => p.id === activeCommentPostId));
  const post = postOwner?.posts.find((p) => p.id === activeCommentPostId);
  const comment = post?.comments?.find((c) => c.id === commentId);
  if (!comment) return;

  if (!comment.reactions) comment.reactions = {};
  if (!Array.isArray(comment.reactions[emoji])) comment.reactions[emoji] = [];

  if (comment.reactions[emoji].includes(currentUser)) {
    comment.reactions[emoji] = comment.reactions[emoji].filter((u) => u !== currentUser);
  } else {
    comment.reactions[emoji].push(currentUser);
  }

  saveUsers(users);
  renderCommentsThread();
}

function deleteComment(commentId) {
  if (!activeCommentPostId) return;
  const users = getUsers();
  const postOwner = users.find((u) => (u.posts || []).some((p) => p.id === activeCommentPostId));
  const post = postOwner?.posts.find((p) => p.id === activeCommentPostId);
  if (!post) return;
  post.comments = (post.comments || []).filter((c) => c.id !== commentId);
  saveUsers(users);
  renderCommentsThread();
  refreshAllActiveViews();
  showToast("Reply removed.", "info");
}

// ---------------- VIEW SWITCHING & NAVIGATION ----------------
function switchView(view) {
  activeView = view;
  const views = ["feed", "explore", "notifications", "bookmarks", "profile"];
  views.forEach((v) => {
    document.getElementById(`view-${v}`)?.classList.toggle("hidden", v !== view);
  });

  const titles = {
    feed: "Home",
    explore: "Explore",
    notifications: "Notifications",
    bookmarks: "Bookmarks",
    profile: activeProfileUsername ? `@${activeProfileUsername}` : "Profile",
  };
  const titleEl = document.getElementById("viewTitle");
  if (titleEl) titleEl.innerText = titles[view] || "Home";

  updateNavActiveUI();
  refreshAllActiveViews();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateNavActiveUI() {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    const isActive = btn.dataset.nav === activeView;
    btn.className = `nav-item relative w-full min-h-[44px] flex items-center justify-center xl:justify-start gap-3.5 px-3 py-2.5 rounded-xl font-display text-[15px] transition-all duration-150 active:scale-[0.98] whitespace-nowrap ${
      isActive
        ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold"
        : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-zinc-100 font-medium"
    }`;
  });

  document.querySelectorAll(".mobile-nav-item").forEach((btn) => {
    const isActive = btn.dataset.mobileNav === activeView;
    btn.className = `mobile-nav-item relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
      isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-zinc-400"
    }`;
  });
}

function refreshAllActiveViews() {
  updateNotificationBadges();
  renderSidebarDiscovery();

  if (activeView === "feed") displayFeed();
  else if (activeView === "explore") renderExplore();
  else if (activeView === "notifications") renderNotifications();
  else if (activeView === "bookmarks") renderBookmarks();
  else if (activeView === "profile") renderProfileView();
}

// ---------------- EXPLORE VIEW ----------------
function setExploreFilter(filter) {
  activeExploreFilter = filter;
  renderExplore();
}

function renderExplore() {
  const container = document.getElementById("exploreContent");
  if (!container) return;

  document.querySelectorAll(".explore-chip").forEach((chip) => {
    const active = chip.dataset.exploreChip === activeExploreFilter;
    chip.className = `explore-chip min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-all ${
      active
        ? "bg-slate-900 dark:bg-white text-white dark:text-zinc-950"
        : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700"
    }`;
  });

  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  let posts = [];
  users.forEach((u) => {
    if (Array.isArray(u.posts)) posts.push(...u.posts);
  });

  const search = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
  if (search) {
    posts = posts.filter((p) => (p.text || "").toLowerCase().includes(search) || (p.user || "").toLowerCase().includes(search));
  }

  if (activeExploreFilter === "media") {
    posts = posts.filter((p) => Boolean(p.image)).sort((a, b) => b.id - a.id);
  } else if (activeExploreFilter === "popular") {
    posts.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
  } else {
    posts.sort((a, b) => b.id - a.id);
  }

  if (posts.length === 0) {
    container.innerHTML = renderEmptyState({
      title: activeExploreFilter === "media" ? "No photo posts yet" : "Nothing to explore yet",
      description: "Posts with photos and trending discussions from the community will appear here.",
      ctaLabel: "Share a photo",
      ctaAction: "openCreatePostModal()",
      iconType: "media",
    });
    return;
  }

  container.innerHTML = "";
  posts.forEach((post, idx) => {
    container.appendChild(createPostCardElement(post, users, current, idx));
  });
}

// ---------------- NOTIFICATIONS VIEW ----------------
function updateNotificationBadges() {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  const unreadCount = current ? (current.notifications || []).filter((n) => !n.read).length : 0;

  ["sidebarNotifBadge", "mobileNotifBadge"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (unreadCount > 0) {
      el.innerText = unreadCount > 99 ? "99+" : String(unreadCount);
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });
}

function renderNotifications() {
  const listEl = document.getElementById("notificationsList");
  if (!listEl) return;

  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  const notifications = current.notifications || [];
  if (notifications.length === 0) {
    listEl.innerHTML = renderEmptyState({
      title: "All caught up",
      description: "When someone likes, replies, reposts, or follows you, you'll see it right here.",
      ctaLabel: "Back to Feed",
      ctaAction: "switchView('feed')",
      iconType: "bell",
    });
    return;
  }

  const labelMap = {
    like: "liked your post",
    comment: "replied to your post",
    repost: "reposted your post",
    follow: "started following you",
  };

  listEl.innerHTML = notifications
    .map((n) => {
      const actionText = labelMap[n.type] || "interacted with you";
      return `
        <div onclick="handleNotificationClick(${n.id}, '${escapeHtml(n.from)}', ${n.postId || "null"})"
          class="p-4 rounded-2xl border cursor-pointer transition-colors flex items-start gap-3 surface-card ${
            n.read
              ? "bg-white dark:bg-[#101116] border-slate-200 dark:border-[#22242E] hover:border-slate-300 dark:hover:border-zinc-700"
              : "bg-blue-50/75 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60"
          }">
          ${renderAvatar(n.from, "w-10 h-10")}
          <div class="flex-1 min-w-0">
            <p class="text-sm text-slate-800 dark:text-zinc-200">
              <strong class="font-display font-semibold text-slate-900 dark:text-white">@${escapeHtml(n.from)}</strong>
              ${escapeHtml(actionText)}
            </p>
            ${n.preview ? `<p class="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate">"${escapeHtml(n.preview)}"</p>` : ""}
            <p class="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">${escapeHtml(formatRelativeTime(n.createdAt))}</p>
          </div>
          ${!n.read ? `<span class="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">New</span>` : ""}
        </div>
      `;
    })
    .join("");
}

function handleNotificationClick(notifId, fromUser, postId) {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (current) {
    const item = (current.notifications || []).find((n) => n.id === notifId);
    if (item) item.read = true;
    saveUsers(users);
    updateNotificationBadges();
  }
  if (postId) {
    openComments(postId);
  } else if (fromUser) {
    openProfile(fromUser);
  }
}

function markAllNotificationsRead() {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;
  current.notifications = (current.notifications || []).map((n) => ({ ...n, read: true }));
  saveUsers(users);
  updateNotificationBadges();
  renderNotifications();
  showToast("All notifications marked as read.", "success");
}

// ---------------- BOOKMARKS VIEW ----------------
function renderBookmarks() {
  const listEl = document.getElementById("bookmarksList");
  if (!listEl) return;

  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  const allPosts = [];
  users.forEach((u) => {
    if (Array.isArray(u.posts)) allPosts.push(...u.posts);
  });

  const savedPosts = current.bookmarks
    .map((id) => allPosts.find((p) => p.id === id))
    .filter(Boolean);

  if (savedPosts.length === 0) {
    listEl.innerHTML = renderEmptyState({
      title: "No saved posts yet",
      description: "Tap the bookmark icon on any post to keep it handy for later.",
      ctaLabel: "Browse Feed",
      ctaAction: "switchView('feed')",
      iconType: "bookmark",
    });
    return;
  }

  listEl.innerHTML = "";
  savedPosts.forEach((post, idx) => {
    listEl.appendChild(createPostCardElement(post, users, current, idx));
  });
}

// ---------------- USER PROFILE VIEW ----------------
function openMyProfile() {
  activeProfileUsername = getCurrentUsername();
  activeProfileTab = "posts";
  switchView("profile");
}

function openProfile(username) {
  activeProfileUsername = username;
  activeProfileTab = "posts";
  switchView("profile");
}

function setProfileTab(tab) {
  activeProfileTab = tab;
  renderProfileView();
}

function renderProfileView() {
  const container = document.getElementById("profileContainer");
  if (!container) return;

  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  const targetUsername = activeProfileUsername || current?.username;
  const target = getUserRecord(users, targetUsername);

  if (!current || !target) {
    container.innerHTML = renderEmptyState({
      title: "Profile not found",
      description: "This creator account may have been removed.",
      ctaLabel: "Return to Feed",
      ctaAction: "switchView('feed')",
    });
    return;
  }

  const isOwnProfile = target.username === current.username;
  const isFollowing = current.following.includes(target.username);
  const totalLikesReceived = target.posts.reduce((sum, p) => sum + (p.likes?.length || 0), 0);
  const coverGradient = getCoverGradient(target.coverTheme);

  const titleEl = document.getElementById("viewTitle");
  if (titleEl && activeView === "profile") {
    titleEl.innerText = target.displayName || target.username;
  }

  const allPosts = [];
  users.forEach((u) => {
    if (Array.isArray(u.posts)) allPosts.push(...u.posts);
  });

  let tabPosts = [];
  if (activeProfileTab === "posts") {
    tabPosts = [...target.posts].sort((a, b) => b.id - a.id);
  } else if (activeProfileTab === "media") {
    tabPosts = target.posts.filter((p) => Boolean(p.image)).sort((a, b) => b.id - a.id);
  } else if (activeProfileTab === "likes") {
    tabPosts = allPosts.filter((p) => (p.likes || []).includes(target.username)).sort((a, b) => b.id - a.id);
  }

  const tabIndex = activeProfileTab === "posts" ? 0 : activeProfileTab === "media" ? 1 : 2;

  container.innerHTML = `
    <div class="bg-white dark:bg-[#101116] border border-slate-200 dark:border-[#22242E] rounded-2xl overflow-hidden surface-card">
      <!-- Cover Banner -->
      <div class="h-36 sm:h-44 bg-gradient-to-r ${coverGradient} relative"></div>

      <!-- Overlapping Avatar + Action -->
      <div class="px-5 sm:px-6 pb-5">
        <div class="flex items-end justify-between -mt-11 mb-4">
          <div class="p-1 rounded-full bg-white dark:bg-[#101116]">
            ${renderAvatar(target.username, "w-20 h-20 text-xl", true)}
          </div>
          ${
            isOwnProfile
              ? `<button type="button" onclick="openEditProfileModal()"
                  class="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-[#22242E] bg-white dark:bg-[#101116] hover:bg-slate-50 dark:hover:bg-[#181A22] text-slate-900 dark:text-zinc-100 font-display font-semibold text-xs active:scale-95 transition-all">
                  Edit Profile
                </button>`
              : `<button type="button" onclick="toggleFollow('${escapeHtml(target.username)}')"
                  class="min-h-[40px] px-5 rounded-xl font-display font-semibold text-xs active:scale-95 transition-all ${
                    isFollowing
                      ? "border border-slate-200 dark:border-[#22242E] bg-white dark:bg-[#101116] text-slate-900 dark:text-zinc-100 hover:border-rose-300 hover:text-rose-600"
                      : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-sm shadow-blue-600/20"
                  }">
                  ${isFollowing ? "Following" : "Follow"}
                </button>`
          }
        </div>

        <h2 class="font-display text-xl font-bold text-slate-900 dark:text-white">${escapeHtml(target.displayName || target.username)}</h2>
        <p class="text-sm text-slate-500 dark:text-zinc-400">@${escapeHtml(target.username)}</p>

        <p class="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed mt-3">
          ${target.bio ? escapeHtml(target.bio) : (isOwnProfile ? "Add a bio to tell the community what you're sharing." : "Creator on VibeStream.")}
        </p>

        <!-- Stats Row -->
        <div class="grid grid-cols-4 gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-zinc-800">
          <div>
            <p class="font-mono-nums font-bold text-base text-slate-900 dark:text-white">${target.posts.length}</p>
            <p class="text-xs text-slate-500 dark:text-zinc-400">Posts</p>
          </div>
          <div>
            <p class="font-mono-nums font-bold text-base text-slate-900 dark:text-white">${target.followers.length}</p>
            <p class="text-xs text-slate-500 dark:text-zinc-400">Followers</p>
          </div>
          <div>
            <p class="font-mono-nums font-bold text-base text-slate-900 dark:text-white">${target.following.length}</p>
            <p class="text-xs text-slate-500 dark:text-zinc-400">Following</p>
          </div>
          <div>
            <p class="font-mono-nums font-bold text-base text-slate-900 dark:text-white">${totalLikesReceived}</p>
            <p class="text-xs text-slate-500 dark:text-zinc-400">Likes</p>
          </div>
        </div>
      </div>

      <!-- Animated Tabbed Navigation -->
      <div class="relative grid grid-cols-3 border-t border-slate-100 dark:border-zinc-800">
        <button type="button" onclick="setProfileTab('posts')"
          class="min-h-[44px] text-xs font-display font-semibold transition-colors ${activeProfileTab === "posts" ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"}">
          Posts
        </button>
        <button type="button" onclick="setProfileTab('media')"
          class="min-h-[44px] text-xs font-display font-semibold transition-colors ${activeProfileTab === "media" ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"}">
          Media
        </button>
        <button type="button" onclick="setProfileTab('likes')"
          class="min-h-[44px] text-xs font-display font-semibold transition-colors ${activeProfileTab === "likes" ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"}">
          Likes
        </button>
        <div class="absolute bottom-0 left-0 w-1/3 h-0.5 bg-blue-600 dark:bg-blue-500 transition-transform duration-200"
          style="transform: translateX(${tabIndex * 100}%);"></div>
      </div>
    </div>

    <div id="profileTabBody" class="space-y-4 mt-4"></div>
  `;

  const bodyEl = document.getElementById("profileTabBody");
  if (!bodyEl) return;

  if (tabPosts.length === 0) {
    bodyEl.innerHTML = renderEmptyState({
      title: activeProfileTab === "media" ? "No photos shared yet" : activeProfileTab === "likes" ? "No liked posts yet" : "No posts published yet",
      description: isOwnProfile ? "Share a post or explore the community stream." : `@${target.username} hasn't added anything here yet.`,
      ctaLabel: isOwnProfile ? "Create Post" : "Back to Feed",
      ctaAction: isOwnProfile ? "openCreatePostModal()" : "switchView('feed')",
      iconType: activeProfileTab === "media" ? "media" : "feed",
    });
    return;
  }

  if (activeProfileTab === "media") {
    const grid = document.createElement("div");
    grid.className = "grid grid-cols-2 sm:grid-cols-3 gap-2.5";
    tabPosts.forEach((post) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.onclick = () => openLightbox(post.image);
      tile.className = "aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 group relative";
      tile.innerHTML = `
        <img src="${post.image}" alt="Media by ${escapeHtml(post.user)}" referrerpolicy="no-referrer" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
      `;
      grid.appendChild(tile);
    });
    bodyEl.appendChild(grid);
  } else {
    tabPosts.forEach((post, idx) => {
      bodyEl.appendChild(createPostCardElement(post, users, current, idx));
    });
  }
}

function toggleFollow(targetUsername) {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  const target = getUserRecord(users, targetUsername);
  if (!current || !target || current.username === target.username) return;

  if (current.following.includes(target.username)) {
    current.following = current.following.filter((u) => u !== target.username);
    target.followers = target.followers.filter((u) => u !== current.username);
    showToast(`Unfollowed @${target.username}.`, "info");
  } else {
    current.following.push(target.username);
    if (!target.followers.includes(current.username)) {
      target.followers.push(current.username);
    }
    addNotification(target, {
      type: "follow",
      from: current.username,
      postId: null,
      preview: "",
    });
    showToast(`Following @${target.username}.`, "success");
  }

  saveUsers(users);
  refreshAllActiveViews();
}

// ---------------- EDIT PROFILE MODAL ----------------
function openEditProfileModal() {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  document.getElementById("editDisplayName").value = current.displayName || current.username;
  document.getElementById("editBio").value = current.bio || "";
  selectCoverTheme(current.coverTheme || "ocean");
  document.getElementById("editProfileModal")?.classList.remove("hidden");
}

function closeEditProfileModal() {
  document.getElementById("editProfileModal")?.classList.add("hidden");
}

function selectCoverTheme(theme) {
  selectedCoverTheme = theme;
  document.querySelectorAll(".cover-choice").forEach((btn) => {
    const active = btn.dataset.cover === theme;
    btn.classList.toggle("ring-2", active);
    btn.classList.toggle("ring-blue-600", active);
  });
}

function saveProfileChanges() {
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  const displayName = document.getElementById("editDisplayName").value.trim() || current.username;
  const bio = document.getElementById("editBio").value.trim();
  current.displayName = displayName;
  current.bio = bio;
  current.coverTheme = selectedCoverTheme;

  saveUsers(users);
  const userNameEl = document.getElementById("userName");
  if (userNameEl) userNameEl.innerText = displayName;

  closeEditProfileModal();
  showToast("Profile updated.", "success");
  refreshAllActiveViews();
}

// ---------------- RIGHT DISCOVERY RAIL ----------------
function renderSidebarDiscovery() {
  const creatorsEl = document.getElementById("suggestedCreators");
  const topicsEl = document.getElementById("trendingTopics");
  const users = getUsers();
  const current = getUserRecord(users, getCurrentUsername());
  if (!current) return;

  if (creatorsEl) {
    const others = users.filter((u) => u.username !== current.username).slice(0, 4);
    if (others.length === 0) {
      creatorsEl.innerHTML = `<p class="text-xs text-slate-500 dark:text-zinc-500">Invite friends or create another account to see creators here.</p>`;
    } else {
      creatorsEl.innerHTML = others
        .map((u) => {
          const following = current.following.includes(u.username);
          return `
            <div class="flex items-center justify-between gap-2.5">
              <button type="button" onclick="openProfile('${escapeHtml(u.username)}')" class="flex items-center gap-2.5 min-w-0 text-left group">
                ${renderAvatar(u.username, "w-9 h-9")}
                <div class="min-w-0">
                  <p class="font-display font-semibold text-xs text-slate-900 dark:text-zinc-100 group-hover:text-blue-600 truncate">${escapeHtml(u.displayName || u.username)}</p>
                  <p class="text-[11px] text-slate-500 dark:text-zinc-500 truncate">@${escapeHtml(u.username)}</p>
                </div>
              </button>
              <button type="button" onclick="toggleFollow('${escapeHtml(u.username)}')"
                class="min-h-[32px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-all active:scale-95 ${
                  following
                    ? "bg-[#EEF2F7] dark:bg-[#181A22] text-slate-700 dark:text-zinc-300"
                    : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-xs"
                }">
                ${following ? "Following" : "Follow"}
              </button>
            </div>
          `;
        })
        .join("");
    }
  }

  if (topicsEl) {
    const tagCounts = new Map();
    users.forEach((u) => {
      (u.posts || []).forEach((p) => {
        const matches = (p.text || "").match(/#[a-zA-Z0-9_]+/g) || [];
        matches.forEach((tag) => {
          const key = tag.toLowerCase();
          tagCounts.set(key, (tagCounts.get(key) || 0) + 1);
        });
      });
    });

    const sorted = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (sorted.length === 0) {
      topicsEl.innerHTML = `<p class="text-xs text-slate-500 dark:text-zinc-500">Add #hashtags to your posts to spark trending topics.</p>`;
    } else {
      topicsEl.innerHTML = sorted
        .map(
          ([tag, count]) => `
          <button type="button" onclick="filterByHashtag('${escapeHtml(tag)}')"
            class="w-full flex items-center justify-between py-1.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/70 text-left transition-colors">
            <span class="font-display font-semibold text-xs text-slate-800 dark:text-zinc-200">${escapeHtml(tag)}</span>
            <span class="text-[11px] font-mono-nums text-slate-400 dark:text-zinc-500">${count} ${count === 1 ? "post" : "posts"}</span>
          </button>
        `
        )
        .join("");
    }
  }
}

// ---------------- LIGHTBOX ----------------
function openLightboxByPostId(postID) {
  const users = getUsers();
  const owner = users.find((u) => (u.posts || []).some((p) => p.id === postID));
  const post = owner?.posts.find((p) => p.id === postID);
  if (post?.image) openLightbox(post.image);
}

function openLightbox(src) {
  const modal = document.getElementById("mediaLightbox");
  const img = document.getElementById("lightboxImg");
  if (!modal || !img || !src) return;
  img.src = src;
  modal.classList.remove("hidden");
}

function closeLightbox() {
  document.getElementById("mediaLightbox")?.classList.add("hidden");
}

// Escape key closes overlays
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeLightbox();
    closeComments();
    closeCreatePostModal();
    closeEditProfileModal();
    closeDeleteModal();
  }
});

// ---------------- LOGOUT ----------------
function logout() {
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
}

// Initialize auth showcase carousel when present
document.addEventListener("DOMContentLoaded", () => {
  initAuthShowcase();
});
