/**
 * けんちゃんアプリ一覧 — メインスクリプト
 * apps.js の設定・カテゴリ・気分・アプリデータを読み込み、
 * 「きょうは どんな ゲーム やろうかなー♪」と楽しく選べる一覧ページを描画します。
 */
(() => {
  "use strict";

  const STORAGE_KEYS = {
    favorites: "kenchan_apps_favorites_v1",
    history: "kenchan_apps_history_v1",
    theme: "kenchan_apps_theme_v1",
    sound: "kenchan_apps_sound_v1"
  };

  const VALID_THEMES = new Set(["sunny", "candy", "space"]);

  const config = window.SITE_CONFIG || {};
  const categories = Array.isArray(window.APP_CATEGORIES) ? window.APP_CATEGORIES : [];
  const moods = Array.isArray(window.APP_MOODS) ? window.APP_MOODS : [];
  const allApps = (Array.isArray(window.KENCHAN_APPS) ? window.KENCHAN_APPS : []).filter(
    (app) => app && !app.hidden
  );

  // 高速参照用マップ
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const appMap = new Map(allApps.map((a) => [a.id, a]));

  // ローカルタイム基準の今日キー（YYYY-MM-DD）
  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // 日付ベースで毎日のイチオシ初期インデックスを決定
  function getDailySpotlightIndex() {
    if (allApps.length === 0) return 0;
    const key = getTodayKey();
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    return hash % allApps.length;
  }

  // 現在のUI状態
  const state = {
    category: "all",
    mood: null,
    query: "",
    onlyFav: false,
    sort: "default",
    favorites: loadFavorites(),
    history: loadHistory(),
    theme: loadTheme(),
    soundOn: loadSoundPref(),
    spotlightIndex: getDailySpotlightIndex(),
    activeDetailId: null
  };

  // DOM 要素の参照
  const el = {
    siteTitle: document.getElementById("site-title"),
    siteSubtitle: document.getElementById("site-subtitle"),
    greetingBubble: document.getElementById("greeting-bubble"),
    totalCountPill: document.getElementById("total-count-pill"),
    todayPlaysPill: document.getElementById("today-plays-pill"),
    soundToggleBtn: document.getElementById("sound-toggle-btn"),
    soundIcon: document.getElementById("sound-icon"),
    soundLabel: document.getElementById("sound-label"),
    themeBtns: document.querySelectorAll("[data-theme-value]"),
    footerText: document.getElementById("footer-text"),
    githubProfileLink: document.getElementById("github-profile-link"),
    // イチオシ枠
    spotlightSection: document.getElementById("spotlight-section"),
    spotlightMainLink: document.getElementById("spotlight-main-link"),
    spotlightThumb: document.getElementById("spotlight-thumb"),
    spotlightBadge: document.getElementById("spotlight-badge"),
    spotlightTitle: document.getElementById("spotlight-title"),
    spotlightCatch: document.getElementById("spotlight-catch"),
    spotlightPlayLink: document.getElementById("spotlight-play-link"),
    spotlightNextBtn: document.getElementById("spotlight-next-btn"),
    // さいきんあそんだ棚
    recentShelf: document.getElementById("recent-shelf"),
    recentList: document.getElementById("recent-list"),
    clearRecentBtn: document.getElementById("clear-recent-btn"),
    // 絞り込み・検索
    moodChips: document.getElementById("mood-chips"),
    categoryTabs: document.getElementById("category-tabs"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    favFilterBtn: document.getElementById("fav-filter-btn"),
    favCountBadge: document.getElementById("fav-count-badge"),
    sortSelect: document.getElementById("sort-select"),
    resultStatus: document.getElementById("result-status"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    appGrid: document.getElementById("app-grid"),
    emptyState: document.getElementById("empty-state"),
    emptyMessage: document.getElementById("empty-message"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    randomBtn: document.getElementById("random-btn"),
    confettiLayer: document.getElementById("confetti-layer"),
    // 詳細モーダル
    detailModal: document.getElementById("detail-modal"),
    detailThumbLink: document.getElementById("detail-thumb-link"),
    detailCategory: document.getElementById("detail-category"),
    detailBadge: document.getElementById("detail-badge"),
    detailPlayCount: document.getElementById("detail-play-count"),
    detailUpdated: document.getElementById("detail-updated"),
    detailTitle: document.getElementById("detail-title"),
    detailSubtitle: document.getElementById("detail-subtitle"),
    detailDesc: document.getElementById("detail-desc"),
    detailTags: document.getElementById("detail-tags"),
    detailPlayLink: document.getElementById("detail-play-link"),
    detailFavBtn: document.getElementById("detail-fav-btn"),
    detailRepoLink: document.getElementById("detail-repo-link"),
    // ガチャモーダル
    randomModal: document.getElementById("random-modal"),
    randomModalCard: document.getElementById("random-modal-card"),
    randomHeading: document.getElementById("random-heading"),
    randomPreview: document.getElementById("random-preview"),
    randomTitle: document.getElementById("random-title"),
    randomDesc: document.getElementById("random-desc"),
    randomPlayLink: document.getElementById("random-play-link"),
    randomRetryBtn: document.getElementById("random-retry-btn"),
    // 追加コード作成モーダル
    openHelperBtn: document.getElementById("open-helper-btn"),
    helperModal: document.getElementById("helper-modal"),
    helperForm: document.getElementById("helper-form"),
    helperCategory: document.getElementById("helper-category"),
    helperMoods: document.getElementById("helper-moods"),
    helperUpdated: document.getElementById("helper-updated"),
    helperOutput: document.getElementById("helper-output"),
    copyCodeBtn: document.getElementById("copy-code-btn")
  };

  let randomTimer = null;
  let audioCtx = null;

  /* ------------------------------------------------------------
   * Web Audio API によるポップな合成効果音（外部音声ファイル不要）
   * ------------------------------------------------------------ */
  function getAudioContext() {
    if (!state.soundOn) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  /**
   * 短いトーンを鳴らす共通ヘルパー
   */
  function playTone(freq, duration = 0.09, type = "triangle", volume = 0.08, delay = 0) {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // 音声再生がブロックされた環境では静かに無視
    }
  }

  const sfx = {
    pop() {
      playTone(587.33, 0.07, "triangle", 0.06, 0);
      playTone(783.99, 0.08, "sine", 0.05, 0.03);
    },
    star(added) {
      if (added) {
        playTone(659.25, 0.08, "sine", 0.07, 0);
        playTone(880, 0.1, "sine", 0.07, 0.055);
        playTone(1046.5, 0.15, "triangle", 0.07, 0.11);
      } else {
        playTone(523.25, 0.08, "sine", 0.05, 0);
        playTone(392, 0.09, "sine", 0.05, 0.05);
      }
    },
    launch() {
      playTone(523.25, 0.08, "triangle", 0.07, 0);
      playTone(659.25, 0.08, "triangle", 0.07, 0.05);
      playTone(1046.5, 0.18, "sine", 0.08, 0.1);
    },
    tick(step) {
      const notes = [440, 494, 523, 587, 659, 740, 784, 880];
      playTone(notes[step % notes.length], 0.05, "square", 0.025, 0);
    },
    fanfare() {
      playTone(523.25, 0.1, "triangle", 0.08, 0);
      playTone(659.25, 0.1, "triangle", 0.08, 0.08);
      playTone(783.99, 0.1, "triangle", 0.08, 0.16);
      playTone(1046.5, 0.32, "triangle", 0.09, 0.24);
    }
  };

  /* ------------------------------------------------------------
   * localStorage 読み書き
   * ------------------------------------------------------------ */
  function loadFavorites() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.favorites);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...state.favorites]));
    } catch {
      // 保存不可時は無視
    }
  }

  function loadHistory() {
    const empty = { recent: [], counts: {}, todayKey: getTodayKey(), todayCount: 0 };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      const todayKey = getTodayKey();
      return {
        recent: Array.isArray(parsed.recent) ? parsed.recent : [],
        counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {},
        todayKey,
        todayCount: parsed.todayKey === todayKey ? Number(parsed.todayCount || 0) : 0
      };
    } catch {
      return empty;
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
    } catch {
      // 保存不可時は無視
    }
  }

  function loadTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return VALID_THEMES.has(saved) ? saved : "sunny";
    } catch {
      return "sunny";
    }
  }

  function loadSoundPref() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.sound);
      if (saved === "0") return false;
      if (saved === "1") return true;
    } catch {
      // 読み込み不可時は既定値
    }
    return config.soundDefaultOn !== false;
  }

  /* ------------------------------------------------------------
   * ユーティリティ関数
   * ------------------------------------------------------------ */
  function getLinkTarget() {
    return config.openInNewTab === false ? "_self" : "_blank";
  }

  /**
   * 明るい背景色かどうか判定して文字コントラストを保つ
   */
  function isLightHex(hex) {
    if (!hex || typeof hex !== "string") return false;
    const clean = hex.replace("#", "").trim();
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return false;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.67;
  }

  function isAppNew(app) {
    if (app.isNew === true) return true;
    if (app.isNew === false) return false;
    const days = Number(config.newDaysThreshold || 0);
    if (!days || !app.updated) return false;
    const d = new Date(`${app.updated}T00:00:00`);
    if (Number.isNaN(d.getTime())) return false;
    const diffMs = Date.now() - d.getTime();
    return diffMs >= -86400000 && diffMs <= days * 86400000;
  }

  function formatDate(iso) {
    if (!iso) return "";
    return String(iso).replace(/-/g, "/");
  }

  function normalizeText(str) {
    return String(str || "")
      .normalize("NFKC")
      .toLowerCase()
      .trim();
  }

  /**
   * 時間帯に合わせた楽しいあいさつメッセージを返す
   */
  function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour <= 10) {
      return "☀️ おはよう！ きょうは どのゲームから あそぶ？";
    }
    if (hour >= 11 && hour <= 16) {
      return "🌈 こんにちは！ きょうは どんな ゲーム やろうかなー？";
    }
    if (hour >= 17 && hour <= 19) {
      return "🌇 おかえり！ ひとやすみに 1ゲーム あそんじゃおう♪";
    }
    return "🌙 こんばんは！ ちょっとだけ あそんでいく？";
  }

  /**
   * クリック地点から小さなキラキラ星を弾けさせる
   */
  function spawnSparkles(x, y, accentColor) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) return;
    const symbols = ["★", "✦", "●", "♪", "★", "✦"];
    const colors = [accentColor || "#FF5C8A", "#FFD166", "#2EC4B6", "#3A86FF", "#FF9F1C"];
    const frag = document.createDocumentFragment();

    for (let i = 0; i < 7; i += 1) {
      const node = document.createElement("span");
      node.className = "sparkle-pop";
      node.textContent = symbols[i % symbols.length];
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.style.color = colors[i % colors.length];
      const angle = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.4;
      const dist = 34 + Math.random() * 34;
      node.style.setProperty("--sx", `${Math.cos(angle) * dist}px`);
      node.style.setProperty("--sy", `${Math.sin(angle) * dist - 14}px`);
      node.style.setProperty("--srot", `${(Math.random() > 0.5 ? 1 : -1) * 140}deg`);
      frag.appendChild(node);
    }

    el.confettiLayer.appendChild(frag);
    window.setTimeout(() => {
      el.confettiLayer.querySelectorAll(".sparkle-pop").forEach((n) => n.remove());
    }, 700);
  }

  /**
   * 紙吹雪エフェクトを降らせる（ガチャ決定時）
   */
  function launchConfetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#FF5C8A", "#FFD166", "#2EC4B6", "#3A86FF", "#FF9F1C", "#A855F7"];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 32; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 200}px`);
      piece.style.setProperty("--rot", `${(Math.random() > 0.5 ? 1 : -1) * (320 + Math.random() * 440)}deg`);
      piece.style.setProperty("--dur", `${1.0 + Math.random() * 0.85}s`);
      piece.style.animationDelay = `${Math.random() * 0.18}s`;
      frag.appendChild(piece);
    }
    el.confettiLayer.appendChild(frag);
    window.setTimeout(() => {
      el.confettiLayer.querySelectorAll(".confetti-piece").forEach((n) => n.remove());
    }, 2300);
  }

  /**
   * アプリ起動時の記録・効果音・キラキラ演出（リンクの別タブ遷移は妨げない）
   */
  function recordAppLaunch(app, event) {
    if (!app) return;
    const todayKey = getTodayKey();
    if (state.history.todayKey !== todayKey) {
      state.history.todayKey = todayKey;
      state.history.todayCount = 0;
    }
    state.history.todayCount += 1;
    state.history.counts[app.id] = Number(state.history.counts[app.id] || 0) + 1;
    state.history.recent = [app.id, ...state.history.recent.filter((id) => id !== app.id)].slice(0, 5);
    saveHistory();

    sfx.launch();
    if (event && typeof event.clientX === "number") {
      spawnSparkles(event.clientX, event.clientY, app.accent);
    }

    // 画面遷移を邪魔しないよう次フレームでUI更新（カードの再アニメなし）
    window.setTimeout(() => {
      updateTodayPlaysPill();
      renderRecentShelf();
      renderGrid(false);
      if (state.activeDetailId === app.id && !el.detailModal.hidden) {
        updateDetailPlayCount(app.id);
      }
    }, 60);
  }

  /**
   * テーマと効果音ボタンの表示を反映する
   */
  function applyTheme(theme) {
    state.theme = VALID_THEMES.has(theme) ? theme : "sunny";
    document.body.setAttribute("data-theme", state.theme);
    el.themeBtns.forEach((btn) => {
      const active = btn.getAttribute("data-theme-value") === state.theme;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    try {
      localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    } catch {
      // 無視
    }
  }

  function updateSoundButton() {
    el.soundToggleBtn.setAttribute("aria-pressed", String(state.soundOn));
    el.soundIcon.textContent = state.soundOn ? "🔊" : "🔇";
    el.soundLabel.textContent = state.soundOn ? "おと ON" : "おと OFF";
  }

  function updateTodayPlaysPill() {
    const count = Number(state.history.todayCount || 0);
    if (count > 0) {
      el.todayPlaysPill.hidden = false;
      el.todayPlaysPill.textContent = `🏆 きょう ${count} かい`;
    } else {
      el.todayPlaysPill.hidden = true;
    }
  }

  /**
   * サイト設定を反映する
   */
  function applySiteConfig() {
    if (config.title) {
      document.title = config.title;
      if (config.title !== "けんちゃんアプリ一覧" && el.siteTitle) {
        el.siteTitle.textContent = config.title;
      }
    }
    if (config.subtitle && el.siteSubtitle) {
      el.siteSubtitle.textContent = config.subtitle;
    }
    if (config.footerText && el.footerText) {
      el.footerText.textContent = config.footerText;
    }
    if (config.githubProfileUrl && el.githubProfileLink) {
      el.githubProfileLink.href = config.githubProfileUrl;
    }
    if (el.greetingBubble) {
      el.greetingBubble.textContent = getTimeGreeting();
    }
    if (el.totalCountPill) {
      el.totalCountPill.textContent = `ぜんぶで ${allApps.length} こ`;
    }
    updateTodayPlaysPill();
  }

  /**
   * サムネイル画像またはフォールバックの絵文字カード要素を生成する
   */
  function createThumbNode(app, className = "card-thumb-img", eager = false) {
    const buildFallback = () => {
      const box = document.createElement("div");
      box.className = "thumb-fallback";
      box.style.setProperty("--card-accent", app.accent || "#3A86FF");

      const emoji = document.createElement("span");
      emoji.className = "thumb-fallback-emoji";
      emoji.textContent = app.emoji || "🎮";

      const text = document.createElement("span");
      text.className = "thumb-fallback-text";
      text.textContent = app.title;

      box.append(emoji, text);
      return box;
    };

    if (!app.image) {
      return buildFallback();
    }

    const img = document.createElement("img");
    img.className = className;
    img.src = app.image;
    img.alt = `${app.title} のスクリーンショット`;
    img.loading = eager ? "eager" : "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      img.replaceWith(buildFallback());
    });
    return img;
  }

  /**
   * GitHub アイコン（インライン SVG）を生成する
   */
  function createGithubIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "19");
    svg.setAttribute("height", "19");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute(
      "d",
      "M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"
    );
    svg.appendChild(path);
    return svg;
  }

  /* ------------------------------------------------------------
   * きょうのイチオシ（日替わりピックアップ）
   * ------------------------------------------------------------ */
  function renderSpotlight() {
    if (allApps.length === 0) {
      el.spotlightSection.hidden = true;
      return;
    }
    const app = allApps[state.spotlightIndex % allApps.length];
    const target = getLinkTarget();

    el.spotlightSection.hidden = false;
    el.spotlightThumb.textContent = "";
    el.spotlightThumb.appendChild(createThumbNode(app, "", true));

    el.spotlightTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;
    el.spotlightCatch.textContent = app.catchcopy || app.description || "";

    if (app.badge) {
      el.spotlightBadge.hidden = false;
      el.spotlightBadge.textContent = app.badge;
    } else {
      el.spotlightBadge.hidden = true;
    }

    [el.spotlightMainLink, el.spotlightPlayLink].forEach((link) => {
      link.href = app.url;
      link.target = target;
      if (target === "_blank") {
        link.rel = "noopener noreferrer";
      } else {
        link.removeAttribute("rel");
      }
      link.dataset.appId = app.id;
    });

    el.spotlightMainLink.setAttribute("aria-label", `きょうのイチオシ：${app.title} を新しいタブでひらく`);
    el.spotlightPlayLink.style.setProperty("--spot-accent", app.accent || "#3A86FF");
    el.spotlightPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
  }

  /* ------------------------------------------------------------
   * さいきん あそんだ アプリ棚
   * ------------------------------------------------------------ */
  function renderRecentShelf() {
    const validRecent = state.history.recent.map((id) => appMap.get(id)).filter(Boolean);
    if (validRecent.length === 0) {
      el.recentShelf.hidden = true;
      return;
    }
    const target = getLinkTarget();
    el.recentShelf.hidden = false;
    el.recentList.textContent = "";

    for (const app of validRecent) {
      const a = document.createElement("a");
      a.className = "recent-chip";
      a.href = app.url;
      a.target = target;
      if (target === "_blank") a.rel = "noopener noreferrer";

      if (app.image) {
        const img = document.createElement("img");
        img.className = "recent-thumb";
        img.src = app.image;
        img.alt = "";
        img.loading = "lazy";
        a.appendChild(img);
      } else {
        const em = document.createElement("span");
        em.textContent = app.emoji || "🎮";
        a.appendChild(em);
      }

      const name = document.createElement("span");
      name.textContent = app.subtitle && (app.title === "けんちゃん専用計算機" || app.title === "ナンバーブロックス計算機")
        ? `${app.title}（${app.badge || app.subtitle}）`
        : app.title;

      const arrow = document.createElement("span");
      arrow.className = "recent-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";

      a.append(name, arrow);
      a.addEventListener("click", (e) => recordAppLaunch(app, e));
      el.recentList.appendChild(a);
    }
  }

  /* ------------------------------------------------------------
   * 気分チップ & カテゴリタブ
   * ------------------------------------------------------------ */
  function renderMoodChips() {
    el.moodChips.textContent = "";
    for (const m of moods) {
      const active = state.mood === m.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "mood-chip" +
        (active ? " is-active" : "") +
        (isLightHex(m.color) ? " is-light-bg" : "");
      btn.setAttribute("aria-pressed", String(active));
      btn.style.setProperty("--mood-color", m.color || "#FFD166");
      btn.textContent = `${m.emoji} ${m.label}`;

      btn.addEventListener("click", () => {
        state.mood = state.mood === m.id ? null : m.id;
        // 気分を選んだときはカテゴリを「ぜんぶ」に戻して見つけやすくする
        if (state.mood) {
          state.category = "all";
          renderCategoryTabs();
        }
        sfx.pop();
        renderMoodChips();
        renderGrid();
      });

      el.moodChips.appendChild(btn);
    }
  }

  function renderCategoryTabs() {
    const counts = new Map();
    counts.set("all", allApps.length);
    for (const app of allApps) {
      counts.set(app.category, (counts.get(app.category) || 0) + 1);
    }

    el.categoryTabs.textContent = "";
    for (const cat of categories) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.className = "cat-tab" + (state.category === cat.id ? " is-active" : "");
      btn.setAttribute("aria-selected", String(state.category === cat.id));
      btn.style.setProperty("--cat-color", cat.color || "#FFD166");
      btn.style.setProperty("--cat-text", cat.textColor || "#232946");

      const emoji = document.createElement("span");
      emoji.setAttribute("aria-hidden", "true");
      emoji.textContent = cat.emoji || "✨";

      const label = document.createElement("span");
      label.textContent = cat.label;

      const count = document.createElement("span");
      count.className = "cat-count";
      count.textContent = String(counts.get(cat.id) || 0);

      btn.append(emoji, label, count);
      btn.addEventListener("click", () => {
        state.category = cat.id;
        if (cat.id === "all") {
          state.mood = null;
          renderMoodChips();
        }
        sfx.pop();
        renderCategoryTabs();
        renderGrid();
      });

      el.categoryTabs.appendChild(btn);
    }
  }

  /* ------------------------------------------------------------
   * 絞り込み・並び替え・カード描画
   * ------------------------------------------------------------ */
  function getFilteredApps() {
    const q = normalizeText(state.query);
    let list = allApps.filter((app) => {
      if (state.category !== "all" && app.category !== state.category) {
        return false;
      }
      if (state.mood) {
        const appMoods = Array.isArray(app.moods) ? app.moods : [];
        if (!appMoods.includes(state.mood)) return false;
      }
      if (state.onlyFav && !state.favorites.has(app.id)) {
        return false;
      }
      if (q) {
        const cat = categoryMap.get(app.category);
        const haystack = normalizeText(
          [
            app.title,
            app.subtitle,
            app.catchcopy,
            app.badge,
            app.description,
            ...(Array.isArray(app.tags) ? app.tags : []),
            cat ? cat.label : ""
          ].join(" ")
        );
        const words = q.split(/\s+/).filter(Boolean);
        if (!words.every((w) => haystack.includes(w))) {
          return false;
        }
      }
      return true;
    });

    if (state.sort === "newest") {
      list = [...list].sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")));
    } else if (state.sort === "oldest") {
      list = [...list].sort((a, b) => String(a.updated || "").localeCompare(String(b.updated || "")));
    } else if (state.sort === "popular") {
      list = [...list].sort((a, b) => {
        const cb = Number(state.history.counts[b.id] || 0);
        const ca = Number(state.history.counts[a.id] || 0);
        return cb - ca;
      });
    } else if (state.sort === "title") {
      list = [...list].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ja"));
    }

    return list;
  }

  function toggleFavorite(appId, event) {
    const added = !state.favorites.has(appId);
    if (added) {
      state.favorites.add(appId);
    } else {
      state.favorites.delete(appId);
    }
    saveFavorites();
    sfx.star(added);
    if (added && event && typeof event.clientX === "number") {
      spawnSparkles(event.clientX, event.clientY, "#FFD166");
    }
    updateFavoriteCounter();
    renderGrid(false);
    if (state.activeDetailId === appId && !el.detailModal.hidden) {
      updateDetailFavButton(appId);
    }
  }

  function updateFavoriteCounter() {
    let count = 0;
    for (const id of state.favorites) {
      if (appMap.has(id)) count += 1;
    }
    el.favCountBadge.textContent = String(count);
  }

  /**
   * アプリカード1枚を生成する（カードのどこを押しても新しいタブで開く）
   */
  function createAppCard(app, index, animate = true) {
    const cat = categoryMap.get(app.category) || {
      label: "アプリ",
      emoji: "✨",
      color: "#FFD166",
      textColor: "#232946"
    };
    const isFav = state.favorites.has(app.id);
    const playCount = Number(state.history.counts[app.id] || 0);
    const linkTarget = getLinkTarget();

    const article = document.createElement("article");
    article.className = "app-card" + (animate ? "" : " no-anim");
    article.style.setProperty("--card-accent", app.accent || cat.color || "#3A86FF");
    if (animate) {
      article.style.animationDelay = `${Math.min(index * 32, 260)}ms`;
    }

    // サムネイル領域
    const thumbArea = document.createElement("div");
    thumbArea.className = "card-thumb-area";
    thumbArea.appendChild(createThumbNode(app, "card-thumb-img", index < 3));

    // ホバー時にふわっと出るバナー
    const hoverBanner = document.createElement("span");
    hoverBanner.className = "thumb-hover-banner";
    hoverBanner.setAttribute("aria-hidden", "true");
    hoverBanner.textContent = linkTarget === "_blank" ? "▶ あそぶ！（別タブ）↗" : "▶ あそぶ！";

    // 左上バッジ（NEW / 種類ラベル / プレイ回数）
    const badges = document.createElement("div");
    badges.className = "thumb-badges";
    if (isAppNew(app)) {
      const bNew = document.createElement("span");
      bNew.className = "badge-pill badge-new";
      bNew.textContent = "NEW!";
      badges.appendChild(bNew);
    }
    if (app.badge) {
      const bSub = document.createElement("span");
      bSub.className = "badge-pill badge-sub";
      bSub.textContent = app.badge;
      badges.appendChild(bSub);
    }
    if (playCount > 0) {
      const bPlay = document.createElement("span");
      bPlay.className = "badge-pill badge-played";
      bPlay.textContent = `🎮 ${playCount}かい`;
      badges.appendChild(bPlay);
    }

    // 右上お気に入りボタン
    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "card-fav-btn" + (isFav ? " is-fav" : "");
    favBtn.setAttribute("aria-pressed", String(isFav));
    favBtn.setAttribute(
      "aria-label",
      isFav ? `${app.title} をお気に入りからはずす` : `${app.title} をお気に入りにいれる`
    );
    favBtn.textContent = isFav ? "⭐" : "☆";
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(app.id, e);
    });

    // 右下の詳細・拡大ボタン
    const zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "card-zoom-btn";
    zoomBtn.setAttribute("aria-label", `${app.title} のくわしい情報を見る`);
    zoomBtn.textContent = "🔍 くわしく";
    zoomBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      sfx.pop();
      openDetailModal(app);
    });

    thumbArea.append(hoverBanner, badges, favBtn, zoomBtn);

    // カード本文
    const body = document.createElement("div");
    body.className = "card-body";

    const metaTop = document.createElement("div");
    metaTop.className = "card-meta-top";

    const catChip = document.createElement("span");
    catChip.className = "chip-cat";
    catChip.style.setProperty("--cat-color", cat.color);
    catChip.style.setProperty("--cat-text", cat.textColor);
    catChip.textContent = `${cat.emoji} ${cat.label}`;

    const dateEl = document.createElement("time");
    dateEl.className = "card-date";
    dateEl.dateTime = app.updated || "";
    dateEl.textContent = formatDate(app.updated);

    metaTop.append(catChip, dateEl);

    // タイトル・サブタイトル（ストレッチリンクでカード全面をクリック可能に）
    const titleGroup = document.createElement("div");
    titleGroup.className = "card-title-group";

    const mainLink = document.createElement("a");
    mainLink.className = "card-main-link";
    mainLink.href = app.url;
    mainLink.target = linkTarget;
    if (linkTarget === "_blank") mainLink.rel = "noopener noreferrer";
    mainLink.addEventListener("click", (e) => recordAppLaunch(app, e));

    const h2 = document.createElement("h2");
    h2.className = "card-title";

    const emojiSpan = document.createElement("span");
    emojiSpan.className = "card-emoji";
    emojiSpan.setAttribute("aria-hidden", "true");
    emojiSpan.textContent = app.emoji || "🎮";

    const titleText = document.createElement("span");
    titleText.textContent = app.title;

    h2.append(emojiSpan, titleText);
    mainLink.appendChild(h2);
    titleGroup.appendChild(mainLink);

    if (app.subtitle) {
      const sub = document.createElement("p");
      sub.className = "card-subtitle";
      sub.textContent = app.subtitle;
      titleGroup.appendChild(sub);
    }

    // 説明文
    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = app.description || "";

    // タグ
    const tagsWrap = document.createElement("div");
    tagsWrap.className = "card-tags";
    if (Array.isArray(app.tags)) {
      for (const t of app.tags) {
        const chip = document.createElement("span");
        chip.className = "tag-chip";
        chip.textContent = `#${t}`;
        tagsWrap.appendChild(chip);
      }
    }

    // フッター（あそぶボタン＋GitHubリンク）
    const footer = document.createElement("div");
    footer.className = "card-footer";

    const playLink = document.createElement("a");
    playLink.className = "btn-play" + (isLightHex(app.accent || cat.color) ? " is-light-bg" : "");
    playLink.href = app.url;
    playLink.target = linkTarget;
    if (linkTarget === "_blank") playLink.rel = "noopener noreferrer";
    playLink.textContent = linkTarget === "_blank" ? "あそぶ！ ↗" : "あそぶ！ ▶";
    playLink.setAttribute("tabindex", "-1");
    playLink.addEventListener("click", (e) => {
      e.stopPropagation();
      recordAppLaunch(app, e);
    });
    footer.appendChild(playLink);

    if (config.showRepoLinks !== false && app.repo) {
      const repoLink = document.createElement("a");
      repoLink.className = "btn-repo";
      repoLink.href = app.repo;
      repoLink.target = "_blank";
      repoLink.rel = "noopener noreferrer";
      repoLink.title = "GitHub リポジトリを新しいタブで見る";
      repoLink.setAttribute("aria-label", `${app.title} の GitHub リポジトリ`);
      repoLink.appendChild(createGithubIcon());
      repoLink.addEventListener("click", (e) => e.stopPropagation());
      footer.appendChild(repoLink);
    }

    body.append(metaTop, titleGroup, desc);
    if (tagsWrap.childElementCount > 0) body.appendChild(tagsWrap);
    body.appendChild(footer);

    article.append(thumbArea, body);
    return article;
  }

  function renderGrid(animate = true) {
    const filtered = getFilteredApps();
    const isFiltered =
      state.category !== "all" || state.mood !== null || state.query.trim() !== "" || state.onlyFav;

    el.resetFiltersBtn.hidden = !isFiltered;
    el.searchClear.hidden = state.query === "";

    if (isFiltered) {
      el.resultStatus.textContent = `${allApps.length} こ中 ${filtered.length} こ をひょうじ中`;
    } else {
      el.resultStatus.textContent = `ぜんぶで ${filtered.length} こ のアプリがあるよ！`;
    }

    el.appGrid.textContent = "";

    if (filtered.length === 0) {
      el.emptyState.hidden = false;
      el.emptyMessage.textContent = state.onlyFav
        ? "まだ お気に入りが ありません。カードの ☆ を おしてみてね！"
        : "べつの ことば や きぶん・カテゴリで さがしてみてね。";
      return;
    }

    el.emptyState.hidden = true;
    const frag = document.createDocumentFragment();
    filtered.forEach((app, idx) => {
      frag.appendChild(createAppCard(app, idx, animate));
    });
    el.appGrid.appendChild(frag);
  }

  function resetFilters() {
    state.category = "all";
    state.mood = null;
    state.query = "";
    state.onlyFav = false;
    el.searchInput.value = "";
    el.favFilterBtn.setAttribute("aria-pressed", "false");
    sfx.pop();
    renderMoodChips();
    renderCategoryTabs();
    renderGrid();
  }

  /* ------------------------------------------------------------
   * 詳細・スクショ拡大モーダル
   * ------------------------------------------------------------ */
  function updateDetailFavButton(appId) {
    const isFav = state.favorites.has(appId);
    el.detailFavBtn.setAttribute("aria-pressed", String(isFav));
    el.detailFavBtn.querySelector(".star-icon").textContent = isFav ? "⭐" : "☆";
    el.detailFavBtn.querySelector(".star-label").textContent = isFav ? "お気に入り済み" : "お気に入り";
  }

  function updateDetailPlayCount(appId) {
    const count = Number(state.history.counts[appId] || 0);
    if (count > 0) {
      el.detailPlayCount.hidden = false;
      el.detailPlayCount.textContent = `🎮 ${count}かい あそんだよ`;
    } else {
      el.detailPlayCount.hidden = true;
    }
  }

  function openDetailModal(app) {
    state.activeDetailId = app.id;
    const cat = categoryMap.get(app.category) || {
      label: "アプリ",
      emoji: "✨",
      color: "#FFD166",
      textColor: "#232946"
    };
    const linkTarget = getLinkTarget();

    el.detailThumbLink.textContent = "";
    el.detailThumbLink.appendChild(createThumbNode(app, "", true));
    el.detailThumbLink.href = app.url;
    el.detailThumbLink.target = linkTarget;
    el.detailThumbLink.rel = linkTarget === "_blank" ? "noopener noreferrer" : "";
    el.detailThumbLink.dataset.appId = app.id;

    el.detailCategory.textContent = `${cat.emoji} ${cat.label}`;
    el.detailCategory.style.setProperty("--cat-color", cat.color);
    el.detailCategory.style.setProperty("--cat-text", cat.textColor);

    if (app.badge) {
      el.detailBadge.hidden = false;
      el.detailBadge.textContent = app.badge;
    } else {
      el.detailBadge.hidden = true;
    }

    updateDetailPlayCount(app.id);

    el.detailUpdated.textContent = app.updated ? `こうしん: ${formatDate(app.updated)}` : "";
    el.detailTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;

    if (app.subtitle) {
      el.detailSubtitle.hidden = false;
      el.detailSubtitle.textContent = app.subtitle;
    } else {
      el.detailSubtitle.hidden = true;
    }

    el.detailDesc.textContent = app.description || "";

    el.detailTags.textContent = "";
    if (Array.isArray(app.tags)) {
      for (const t of app.tags) {
        const chip = document.createElement("span");
        chip.className = "tag-chip";
        chip.textContent = `#${t}`;
        el.detailTags.appendChild(chip);
      }
    }

    el.detailPlayLink.href = app.url;
    el.detailPlayLink.target = linkTarget;
    el.detailPlayLink.rel = linkTarget === "_blank" ? "noopener noreferrer" : "";
    el.detailPlayLink.dataset.appId = app.id;
    el.detailPlayLink.style.setProperty("--card-accent", app.accent || cat.color || "#3A86FF");
    el.detailPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent || cat.color));

    if (config.showRepoLinks !== false && app.repo) {
      el.detailRepoLink.hidden = false;
      el.detailRepoLink.href = app.repo;
    } else {
      el.detailRepoLink.hidden = true;
    }

    updateDetailFavButton(app.id);
    openModal(el.detailModal);
  }

  /* ------------------------------------------------------------
   * ゲームガチャ（ランダム抽選）モーダル
   * ------------------------------------------------------------ */
  function startRandomPick() {
    if (allApps.length === 0) return;
    const filtered = getFilteredApps();
    const pool = filtered.length >= 2 ? filtered : allApps;

    if (randomTimer) window.clearTimeout(randomTimer);
    openModal(el.randomModal);

    el.randomModalCard.classList.remove("is-decided");
    el.randomModalCard.classList.add("is-spinning");
    el.randomHeading.textContent = "🎰 ガチャを まわしてるよ…！";
    el.randomPlayLink.style.pointerEvents = "none";
    el.randomPlayLink.style.opacity = "0.55";
    el.randomPreview.style.pointerEvents = "none";
    el.randomRetryBtn.disabled = true;

    const finalApp = pool[Math.floor(Math.random() * pool.length)];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const totalSteps = reduced ? 1 : 13;
    let step = 0;

    const showApp = (app, isFinal) => {
      el.randomPreview.textContent = "";
      el.randomPreview.appendChild(createThumbNode(app, "", true));
      el.randomTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;
      el.randomDesc.textContent = isFinal ? app.catchcopy || app.description || "" : "どれが でるかな… ドキドキ！";

      if (isFinal) {
        const linkTarget = getLinkTarget();
        el.randomModalCard.classList.remove("is-spinning");
        el.randomModalCard.classList.add("is-decided");
        el.randomHeading.textContent = "🎉 きょうの 1本は これに けってい！";

        [el.randomPlayLink, el.randomPreview].forEach((link) => {
          link.href = app.url;
          link.target = linkTarget;
          link.rel = linkTarget === "_blank" ? "noopener noreferrer" : "";
          link.dataset.appId = app.id;
          link.style.pointerEvents = "";
        });

        el.randomPlayLink.style.setProperty("--card-accent", app.accent || "#FF5C8A");
        el.randomPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
        el.randomPlayLink.style.opacity = "";
        el.randomRetryBtn.disabled = false;
        sfx.fanfare();
        launchConfetti();
      }
    };

    const tick = () => {
      step += 1;
      if (step >= totalSteps) {
        showApp(finalApp, true);
        return;
      }
      const temp = pool[Math.floor(Math.random() * pool.length)];
      showApp(temp, false);
      sfx.tick(step);
      const delay = 50 + step * 17;
      randomTimer = window.setTimeout(tick, delay);
    };

    tick();
  }

  /* ------------------------------------------------------------
   * モーダル開閉共通
   * ------------------------------------------------------------ */
  function openModal(modalEl) {
    modalEl.hidden = false;
    document.body.style.overflow = "hidden";
    const closeBtn = modalEl.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
    if (modalEl === el.randomModal && randomTimer) {
      window.clearTimeout(randomTimer);
      randomTimer = null;
      el.randomModalCard.classList.remove("is-spinning", "is-decided");
    }
    const anyOpen = [el.detailModal, el.randomModal, el.helperModal].some((m) => !m.hidden);
    if (!anyOpen) {
      document.body.style.overflow = "";
    }
  }

  /* ------------------------------------------------------------
   * アプリ追加コード作成ツール（カスタマイズ補助）
   * ------------------------------------------------------------ */
  function initHelperModal() {
    el.helperCategory.textContent = "";
    for (const cat of categories) {
      if (cat.id === "all") continue;
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = `${cat.emoji} ${cat.label}`;
      el.helperCategory.appendChild(opt);
    }

    el.helperMoods.textContent = "";
    for (const m of moods) {
      const label = document.createElement("label");
      label.className = "form-mood-option";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.name = "moods";
      cb.value = m.id;
      const span = document.createElement("span");
      span.textContent = `${m.emoji} ${m.label}`;
      label.append(cb, span);
      el.helperMoods.appendChild(label);
    }

    const today = getTodayKey();
    el.helperUpdated.value = today;

    const updateSnippet = () => {
      const fd = new FormData(el.helperForm);
      const id = String(fd.get("id") || "my-new-app").trim();
      const title = String(fd.get("title") || "あたらしいアプリ").trim();
      const subtitle = String(fd.get("subtitle") || "").trim();
      const catchcopy = String(fd.get("catchcopy") || "").trim();
      const url = String(fd.get("url") || `https://moracchi.github.io/${id}/`).trim();
      const repo = String(fd.get("repo") || "").trim();
      const image = String(fd.get("image") || "").trim();
      const category = String(fd.get("category") || "math");
      const selectedMoods = fd.getAll("moods").map(String);
      const badge = String(fd.get("badge") || "").trim();
      const emoji = String(fd.get("emoji") || "🚀").trim();
      const accent = String(fd.get("accent") || "#FF5C8A").trim().toUpperCase();
      const updated = String(fd.get("updated") || today).trim();
      const description = String(fd.get("description") || "たのしいアプリだよ！").trim();
      const tags = String(fd.get("tags") || "")
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const obj = {
        id,
        title,
        subtitle,
        catchcopy,
        url,
        repo,
        image,
        category,
        moods: selectedMoods,
        badge,
        description,
        tags,
        updated,
        emoji,
        accent,
        hidden: false
      };

      const formatted = JSON.stringify(obj, null, 2)
        .replace(/"([a-zA-Z0-9_]+)":/g, "$1:")
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n");

      el.helperOutput.textContent = `${formatted},`;
    };

    el.helperForm.addEventListener("input", updateSnippet);
    el.helperForm.addEventListener("change", updateSnippet);
    updateSnippet();

    el.copyCodeBtn.addEventListener("click", async () => {
      const text = el.helperOutput.textContent;
      try {
        await navigator.clipboard.writeText(text);
        el.copyCodeBtn.textContent = "✅ コピーしたよ！";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(el.helperOutput);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        el.copyCodeBtn.textContent = "選択したよ（Ctrl+C）";
      }
      sfx.pop();
      window.setTimeout(() => {
        el.copyCodeBtn.textContent = "📋 コピー";
      }, 1800);
    });
  }

  /* ------------------------------------------------------------
   * イベント登録
   * ------------------------------------------------------------ */
  function bindEvents() {
    // 効果音 ON / OFF
    el.soundToggleBtn.addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      updateSoundButton();
      try {
        localStorage.setItem(STORAGE_KEYS.sound, state.soundOn ? "1" : "0");
      } catch {
        // 無視
      }
      if (state.soundOn) sfx.pop();
    });

    // テーマきせかえ
    el.themeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTheme(btn.getAttribute("data-theme-value"));
        sfx.pop();
      });
    });

    // イチオシ枠のリンク・シャッフル
    [el.spotlightMainLink, el.spotlightPlayLink].forEach((link) => {
      link.addEventListener("click", (e) => {
        const app = appMap.get(link.dataset.appId);
        recordAppLaunch(app, e);
      });
    });

    el.spotlightNextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (allApps.length <= 1) return;
      state.spotlightIndex = (state.spotlightIndex + 1) % allApps.length;
      sfx.pop();
      renderSpotlight();
    });

    // さいきんあそんだ履歴のクリア
    el.clearRecentBtn.addEventListener("click", () => {
      state.history = { recent: [], counts: {}, todayKey: getTodayKey(), todayCount: 0 };
      saveHistory();
      sfx.pop();
      updateTodayPlaysPill();
      renderRecentShelf();
      renderGrid();
    });

    // 検索・お気に入り・並び替え
    el.searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      renderGrid();
    });

    el.searchClear.addEventListener("click", () => {
      state.query = "";
      el.searchInput.value = "";
      el.searchInput.focus();
      renderGrid();
    });

    el.favFilterBtn.addEventListener("click", () => {
      state.onlyFav = !state.onlyFav;
      el.favFilterBtn.setAttribute("aria-pressed", String(state.onlyFav));
      sfx.pop();
      renderGrid();
    });

    el.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      sfx.pop();
      renderGrid();
    });

    el.resetFiltersBtn.addEventListener("click", resetFilters);
    el.emptyResetBtn.addEventListener("click", resetFilters);

    // ゲームガチャ
    el.randomBtn.addEventListener("click", startRandomPick);
    el.randomRetryBtn.addEventListener("click", startRandomPick);

    [el.randomPlayLink, el.randomPreview, el.detailPlayLink, el.detailThumbLink].forEach((link) => {
      link.addEventListener("click", (e) => {
        const app = appMap.get(link.dataset.appId);
        recordAppLaunch(app, e);
      });
    });

    el.detailFavBtn.addEventListener("click", (e) => {
      if (state.activeDetailId) {
        toggleFavorite(state.activeDetailId, e);
      }
    });

    el.openHelperBtn.addEventListener("click", () => {
      sfx.pop();
      openModal(el.helperModal);
    });

    // モーダル閉じる
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-close-modal"));
        if (target) closeModal(target);
      });
    });

    [el.detailModal, el.randomModal, el.helperModal].forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      [el.helperModal, el.randomModal, el.detailModal].forEach((modal) => {
        if (!modal.hidden) closeModal(modal);
      });
    });
  }

  // 初期化実行
  applyTheme(state.theme);
  updateSoundButton();
  applySiteConfig();
  updateFavoriteCounter();
  renderSpotlight();
  renderRecentShelf();
  renderMoodChips();
  renderCategoryTabs();
  renderGrid();
  initHelperModal();
  bindEvents();
})();
