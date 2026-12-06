/**
 * けんちゃんアプリ一覧 — メインスクリプト（けんちゃんランド統合）
 * コイン・EXP・レベル・スタンプ帳・きょうのミッション・きせかえ＆ペット・
 * Web Audio 効果音＆チップチューンBGM・2Dワールド ⇄ 一覧モード切替を管理します。
 */
(() => {
  "use strict";

  const STORAGE_KEYS = {
    favorites: "kenchan_apps_favorites_v1",
    history: "kenchan_apps_history_v1",
    game: "kenchan_apps_game_v1",
    theme: "kenchan_apps_theme_v1",
    sound: "kenchan_apps_sound_v1",
    view: "kenchan_apps_view_v1"
  };

  const VALID_THEMES = new Set(["sunny", "candy", "space"]);

  // きせかえ・おともペットのアイテム定義
  const SHOP_CATALOG = {
    hats: [
      { id: "cap", icon: "🧢", name: "キャップ", price: 0 },
      { id: "ribbon", icon: "🎀", name: "リボン", price: 30 },
      { id: "crown", icon: "👑", name: "おうさま", price: 40 },
      { id: "party", icon: "🥳", name: "パーティー", price: 50 },
      { id: "grad", icon: "🎓", name: "かずはかせ", price: 60 },
      { id: "wizard", icon: "🎩", name: "シルクハット", price: 75 },
      { id: "rocket", icon: "🚀", name: "うちゅう", price: 95 },
      { id: "rainbow", icon: "🌈", name: "にじいろ", price: 130 }
    ],
    outfits: [
      { id: "blue", color: "#3A86FF", name: "スカイ", price: 0 },
      { id: "pink", color: "#FF5C8A", name: "ピンク", price: 25 },
      { id: "mint", color: "#2EC4B6", name: "ミント", price: 25 },
      { id: "orange", color: "#FF9F1C", name: "オレンジ", price: 25 },
      { id: "purple", color: "#8B5CF6", name: "パープル", price: 45 },
      { id: "gold", color: "#F59E0B", name: "ゴールド", price: 85 }
    ],
    pets: [
      { id: "none", icon: "—", emoji: "", name: "なし", price: 0 },
      { id: "fish", icon: "🐠", emoji: "🐠", name: "8くみさかな", price: 35 },
      { id: "mail", icon: "✉️", emoji: "✉️", name: "てがみくん", price: 35 },
      { id: "dice", icon: "🎲", emoji: "🎲", name: "サイコロ", price: 45 },
      { id: "battery", icon: "🔋", emoji: "🔋", name: "バッテリー", price: 50 },
      { id: "gem", icon: "💎", emoji: "💎", name: "そすう", price: 55 },
      { id: "cat", icon: "🐱", emoji: "🐱", name: "ねこ", price: 75 },
      { id: "ufo", icon: "🛸", emoji: "🛸", name: "UFO", price: 110 }
    ]
  };

  // きょうのミッション定義（毎日リセット）
  const DAILY_MISSIONS = [
    { id: "play1", icon: "🎮", title: "アプリを 1こ あそぼう", key: "plays", target: 1, coins: 30, exp: 25 },
    { id: "coins5", icon: "🪙", title: "たから（コイン／そすう）を 5こ とろう", key: "items", target: 5, coins: 35, exp: 25 },
    { id: "prime2", icon: "💎", title: "そすうクリスタルを 2こ とろう", key: "primes", target: 2, coins: 45, exp: 35 },
    { id: "gacha1", icon: "🎰", title: "ゲームガチャを 1かい まわそう", key: "gacha", target: 1, coins: 25, exp: 20 },
    { id: "npc1", icon: "🤖", title: "そすうくんに はなしかけよう", key: "npc", target: 1, coins: 20, exp: 15 }
  ];

  const config = window.SITE_CONFIG || {};
  const categories = Array.isArray(window.APP_CATEGORIES) ? window.APP_CATEGORIES : [];
  const moods = Array.isArray(window.APP_MOODS) ? window.APP_MOODS : [];
  const allApps = (Array.isArray(window.KENCHAN_APPS) ? window.KENCHAN_APPS : []).filter(
    (app) => app && !app.hidden
  );

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const appMap = new Map(allApps.map((a) => [a.id, a]));

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDailySpotlightIndex() {
    if (allApps.length === 0) return 0;
    const key = getTodayKey();
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    return hash % allApps.length;
  }

  // レベルアップに必要な EXP 計算
  function calcLevelInfo(totalExp) {
    let lv = 1;
    let remain = Math.max(0, Number(totalExp || 0));
    while (true) {
      const need = 60 + (lv - 1) * 30;
      if (remain < need) {
        return { lv, cur: remain, need, pct: Math.min(100, (remain / need) * 100) };
      }
      remain -= need;
      lv += 1;
    }
  }

  // 状態管理
  const state = {
    view: loadView(),
    category: "all",
    mood: null,
    query: "",
    onlyFav: false,
    sort: "default",
    favorites: loadFavorites(),
    history: loadHistory(),
    game: loadGameProgress(),
    theme: loadTheme(),
    soundOn: loadSoundPref(),
    bgmOn: false,
    spotlightIndex: getDailySpotlightIndex(),
    activeDetailId: null
  };

  // DOM 参照
  const el = {
    siteTitle: document.getElementById("site-title"),
    hudAvatar: document.getElementById("hud-avatar"),
    hudLevelBadge: document.getElementById("hud-level-badge"),
    hudExpFill: document.getElementById("hud-exp-fill"),
    hudExpText: document.getElementById("hud-exp-text"),
    hudCoins: document.getElementById("hud-coins"),
    hudStamps: document.getElementById("hud-stamps"),
    missionDot: document.getElementById("mission-dot"),
    viewWorldBtn: document.getElementById("view-world-btn"),
    viewListBtn: document.getElementById("view-list-btn"),
    worldMode: document.getElementById("world-mode"),
    listMode: document.getElementById("list-mode"),
    greetingBubble: document.getElementById("greeting-bubble"),
    todayPlaysPill: document.getElementById("today-plays-pill"),
    worldRecentStrip: document.getElementById("world-recent-strip"),
    worldRecentList: document.getElementById("world-recent-list"),
    soundToggleBtn: document.getElementById("sound-toggle-btn"),
    soundIcon: document.getElementById("sound-icon"),
    bgmToggleBtn: document.getElementById("bgm-toggle-btn"),
    bgmIcon: document.getElementById("bgm-icon"),
    themeBtns: document.querySelectorAll("[data-theme-value]"),
    footerText: document.getElementById("footer-text"),
    githubProfileLink: document.getElementById("github-profile-link"),
    confettiLayer: document.getElementById("confetti-layer"),
    toastLayer: document.getElementById("toast-layer"),
    // 一覧モード
    spotlightSection: document.getElementById("spotlight-section"),
    spotlightMainLink: document.getElementById("spotlight-main-link"),
    spotlightThumb: document.getElementById("spotlight-thumb"),
    spotlightBadge: document.getElementById("spotlight-badge"),
    spotlightTitle: document.getElementById("spotlight-title"),
    spotlightCatch: document.getElementById("spotlight-catch"),
    spotlightPlayLink: document.getElementById("spotlight-play-link"),
    spotlightNextBtn: document.getElementById("spotlight-next-btn"),
    recentShelf: document.getElementById("recent-shelf"),
    recentList: document.getElementById("recent-list"),
    clearRecentBtn: document.getElementById("clear-recent-btn"),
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
    // モーダル起動ボタン
    randomBtn: document.getElementById("random-btn"),
    openStampsBtn: document.getElementById("open-stamps-btn"),
    openMissionsBtn: document.getElementById("open-missions-btn"),
    openShopBtn: document.getElementById("open-shop-btn"),
    openHelperBtn: document.getElementById("open-helper-btn"),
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
    // スタンプ帳
    stampsModal: document.getElementById("stamps-modal"),
    stampsProgressPill: document.getElementById("stamps-progress-pill"),
    stampsProgressFill: document.getElementById("stamps-progress-fill"),
    stampsGrid: document.getElementById("stamps-grid"),
    // ミッション
    missionsModal: document.getElementById("missions-modal"),
    missionsList: document.getElementById("missions-list"),
    // きせかえショップ
    shopModal: document.getElementById("shop-modal"),
    shopCoins: document.getElementById("shop-coins"),
    shopHats: document.getElementById("shop-hats"),
    shopOutfits: document.getElementById("shop-outfits"),
    shopPets: document.getElementById("shop-pets"),
    // 追加コード作成ツール
    helperModal: document.getElementById("helper-modal"),
    helperForm: document.getElementById("helper-form"),
    helperCategory: document.getElementById("helper-category"),
    helperMoods: document.getElementById("helper-moods"),
    helperUpdated: document.getElementById("helper-updated"),
    helperOutput: document.getElementById("helper-output"),
    copyCodeBtn: document.getElementById("copy-code-btn")
  };

  const allModals = [
    el.detailModal,
    el.randomModal,
    el.stampsModal,
    el.missionsModal,
    el.shopModal,
    el.helperModal
  ];

  let worldApi = null;
  let randomTimer = null;
  let audioCtx = null;
  let bgmTimer = null;
  let bgmStep = 0;

  /* ------------------------------------------------------------
   * Web Audio API：効果音 & チップチューンBGM（外部ファイル不要）
   * ------------------------------------------------------------ */
  function ensureAudio(allowWhenSfxOff = false) {
    if (!allowWhenSfxOff && !state.soundOn) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration = 0.09, type = "triangle", volume = 0.075, delay = 0, allowBgm = false) {
    try {
      const ctx = ensureAudio(allowBgm);
      if (!ctx || !freq) return;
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
      // 再生不可時は静かに無視
    }
  }

  const sfx = {
    pop() {
      playTone(587.33, 0.065, "triangle", 0.055, 0);
      playTone(783.99, 0.075, "sine", 0.05, 0.03);
    },
    jump() {
      try {
        const ctx = ensureAudio(false);
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.13);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      } catch {
        // 無視
      }
    },
    coin() {
      playTone(987.77, 0.07, "square", 0.028, 0);
      playTone(1318.51, 0.17, "square", 0.028, 0.06);
    },
    prime() {
      playTone(659.25, 0.07, "triangle", 0.07, 0);
      playTone(880, 0.08, "triangle", 0.07, 0.055);
      playTone(1174.66, 0.09, "sine", 0.075, 0.11);
      playTone(1567.98, 0.22, "sine", 0.08, 0.165);
    },
    warp() {
      playTone(440, 0.06, "sine", 0.05, 0);
      playTone(660, 0.06, "sine", 0.05, 0.04);
      playTone(990, 0.11, "triangle", 0.055, 0.08);
    },
    npc() {
      playTone(523.25, 0.05, "square", 0.02, 0);
      playTone(659.25, 0.05, "square", 0.02, 0.05);
      playTone(587.33, 0.07, "square", 0.02, 0.1);
    },
    buy() {
      playTone(587.33, 0.08, "triangle", 0.075, 0);
      playTone(880, 0.09, "triangle", 0.075, 0.06);
      playTone(1174.66, 0.2, "sine", 0.08, 0.12);
    },
    star(added) {
      if (added) {
        playTone(659.25, 0.07, "sine", 0.065, 0);
        playTone(880, 0.09, "sine", 0.065, 0.05);
        playTone(1046.5, 0.14, "triangle", 0.07, 0.1);
      } else {
        playTone(494, 0.07, "sine", 0.05, 0);
        playTone(392, 0.08, "sine", 0.05, 0.045);
      }
    },
    launch() {
      playTone(523.25, 0.07, "triangle", 0.07, 0);
      playTone(659.25, 0.08, "triangle", 0.07, 0.05);
      playTone(1046.5, 0.18, "sine", 0.08, 0.1);
    },
    tick(step) {
      const notes = [440, 494, 523, 587, 659, 740, 784, 880];
      playTone(notes[step % notes.length], 0.045, "square", 0.022, 0);
    },
    fanfare() {
      playTone(523.25, 0.1, "triangle", 0.08, 0);
      playTone(659.25, 0.1, "triangle", 0.08, 0.08);
      playTone(783.99, 0.1, "triangle", 0.08, 0.16);
      playTone(1046.5, 0.32, "triangle", 0.09, 0.24);
    },
    levelUp() {
      const seq = [523.25, 587.33, 659.25, 783.99, 1046.5, 1318.51];
      seq.forEach((f, i) => playTone(f, i === seq.length - 1 ? 0.34 : 0.09, "triangle", 0.085, i * 0.07));
    }
  };

  // 明るいペンタトニックのやさしいゲームBGM（16ステップ×2ループ）
  const BGM_LEAD = [
    523.25, 0, 659.25, 783.99, 880, 0, 783.99, 0,
    659.25, 0, 587.33, 523.25, 587.33, 0, 0, 0,
    523.25, 0, 659.25, 783.99, 1046.5, 0, 880, 783.99,
    659.25, 783.99, 587.33, 659.25, 523.25, 0, 0, 0
  ];
  const BGM_BASS = [
    261.63, 0, 0, 0, 329.63, 0, 0, 0,
    349.23, 0, 0, 0, 293.66, 0, 196.0, 0,
    261.63, 0, 0, 0, 220.0, 0, 0, 0,
    349.23, 0, 196.0, 0, 261.63, 0, 0, 0
  ];

  function startBgm() {
    if (bgmTimer) return;
    ensureAudio(true);
    bgmTimer = window.setInterval(() => {
      if (!state.bgmOn || document.hidden) return;
      const lead = BGM_LEAD[bgmStep % BGM_LEAD.length];
      const bass = BGM_BASS[bgmStep % BGM_BASS.length];
      if (lead) playTone(lead, 0.16, "triangle", 0.026, 0, true);
      if (bass) playTone(bass, 0.24, "sine", 0.024, 0, true);
      bgmStep = (bgmStep + 1) % BGM_LEAD.length;
    }, 210);
  }

  function stopBgm() {
    if (bgmTimer) {
      window.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  /* ------------------------------------------------------------
   * localStorage 読み書き
   * ------------------------------------------------------------ */
  function loadView() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.view);
      if (saved === "world" || saved === "list") return saved;
    } catch {
      // 無視
    }
    return config.defaultView === "list" ? "list" : "world";
  }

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
      // 無視
    }
  }

  function loadHistory() {
    const todayKey = getTodayKey();
    const empty = { recent: [], counts: {}, todayKey, todayCount: 0 };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      if (!raw) return empty;
      const p = JSON.parse(raw);
      return {
        recent: Array.isArray(p.recent) ? p.recent : [],
        counts: p.counts && typeof p.counts === "object" ? p.counts : {},
        todayKey,
        todayCount: p.todayKey === todayKey ? Number(p.todayCount || 0) : 0
      };
    } catch {
      return empty;
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
    } catch {
      // 無視
    }
  }

  function makeFreshDaily(todayKey) {
    return {
      date: todayKey,
      plays: 0,
      items: 0,
      primes: 0,
      gacha: 0,
      npc: 0,
      claimed: []
    };
  }

  function loadGameProgress() {
    const todayKey = getTodayKey();
    const fallback = {
      coins: 0,
      exp: 0,
      unlockedHats: ["cap"],
      unlockedOutfits: ["blue"],
      unlockedPets: ["none"],
      hat: "cap",
      outfit: "blue",
      pet: "none",
      daily: makeFreshDaily(todayKey)
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.game);
      if (!raw) return fallback;
      const p = JSON.parse(raw);
      const daily = p.daily && p.daily.date === todayKey ? {
        date: todayKey,
        plays: Number(p.daily.plays || 0),
        items: Number(p.daily.items || 0),
        primes: Number(p.daily.primes || 0),
        gacha: Number(p.daily.gacha || 0),
        npc: Number(p.daily.npc || 0),
        claimed: Array.isArray(p.daily.claimed) ? p.daily.claimed : []
      } : makeFreshDaily(todayKey);

      return {
        coins: Math.max(0, Number(p.coins || 0)),
        exp: Math.max(0, Number(p.exp || 0)),
        unlockedHats: Array.isArray(p.unlockedHats) ? [...new Set(["cap", ...p.unlockedHats])] : ["cap"],
        unlockedOutfits: Array.isArray(p.unlockedOutfits) ? [...new Set(["blue", ...p.unlockedOutfits])] : ["blue"],
        unlockedPets: Array.isArray(p.unlockedPets) ? [...new Set(["none", ...p.unlockedPets])] : ["none"],
        hat: p.hat || "cap",
        outfit: p.outfit || "blue",
        pet: p.pet || "none",
        daily
      };
    } catch {
      return fallback;
    }
  }

  function saveGameProgress() {
    try {
      localStorage.setItem(STORAGE_KEYS.game, JSON.stringify(state.game));
    } catch {
      // 無視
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
      // 無視
    }
    return config.soundDefaultOn !== false;
  }

  /* ------------------------------------------------------------
   * ユーティリティ & エフェクト
   * ------------------------------------------------------------ */
  function getLinkTarget() {
    return config.openInNewTab === false ? "_self" : "_blank";
  }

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

  function isStamped(appId) {
    return Number(state.history.counts[appId] || 0) > 0;
  }

  function formatDate(iso) {
    return iso ? String(iso).replace(/-/g, "/") : "";
  }

  function normalizeText(str) {
    return String(str || "").normalize("NFKC").toLowerCase().trim();
  }

  function getTimeGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h <= 10) return "☀️ おはよう！ きょうは どのブースへ いこうか？";
    if (h >= 11 && h <= 16) return "🌈 こんにちは！ きょうは どんな ゲーム やろうかなー？";
    if (h >= 17 && h <= 19) return "🌇 おかえり！ けんちゃんランドで 1ゲーム あそぼう♪";
    return "🌙 こんばんは！ ちょっとだけ たんけんしてく？";
  }

  function showToast(text, variant = "") {
    const node = document.createElement("div");
    node.className = "game-toast" + (variant ? ` ${variant}` : "");
    node.textContent = text;
    el.toastLayer.appendChild(node);
    window.setTimeout(() => node.remove(), 2750);
  }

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
      const ang = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.4;
      const dist = 34 + Math.random() * 34;
      node.style.setProperty("--sx", `${Math.cos(ang) * dist}px`);
      node.style.setProperty("--sy", `${Math.sin(ang) * dist - 14}px`);
      node.style.setProperty("--srot", `${(Math.random() > 0.5 ? 1 : -1) * 140}deg`);
      frag.appendChild(node);
    }
    el.confettiLayer.appendChild(frag);
    window.setTimeout(() => {
      el.confettiLayer.querySelectorAll(".sparkle-pop").forEach((n) => n.remove());
    }, 680);
  }

  function launchConfetti(count = 32) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#FF5C8A", "#FFD166", "#2EC4B6", "#3A86FF", "#FF9F1C", "#A855F7"];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 210}px`);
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

  function createThumbNode(app, className = "card-thumb-img", eager = false) {
    const buildFallback = () => {
      const box = document.createElement("div");
      box.className = "thumb-fallback";
      box.style.setProperty("--card-accent", app.accent || "#3A86FF");
      const em = document.createElement("span");
      em.className = "thumb-fallback-emoji";
      em.textContent = app.emoji || "🎮";
      const tx = document.createElement("span");
      tx.className = "thumb-fallback-text";
      tx.textContent = app.title;
      box.append(em, tx);
      return box;
    };
    if (!app.image) return buildFallback();
    const img = document.createElement("img");
    if (className) img.className = className;
    img.src = app.image;
    img.alt = `${app.title} のスクリーンショット`;
    img.loading = eager ? "eager" : "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => img.replaceWith(buildFallback()));
    return img;
  }

  function createGithubIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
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
   * ゲーム進行（コイン・EXP・レベルアップ・ミッション・HUD）
   * ------------------------------------------------------------ */
  function ensureTodayDaily() {
    const today = getTodayKey();
    if (state.game.daily.date !== today) {
      state.game.daily = makeFreshDaily(today);
    }
  }

  function grantReward(coins, exp) {
    const beforeLv = calcLevelInfo(state.game.exp).lv;
    state.game.coins += coins;
    state.game.exp += exp;
    saveGameProgress();
    const afterLv = calcLevelInfo(state.game.exp).lv;
    updateHud();

    if (afterLv > beforeLv) {
      sfx.levelUp();
      launchConfetti(42);
      showToast(`🎉 LEVEL UP!! Lv.${afterLv} に なったよ！`, "is-level");
      if (worldApi) worldApi.spawnWorldText(`🎉 LEVEL UP! Lv.${afterLv}`, true);
    }
  }

  function bumpDaily(key, amount = 1) {
    ensureTodayDaily();
    const prevReady = countClaimableMissions();
    state.game.daily[key] = Number(state.game.daily[key] || 0) + amount;
    saveGameProgress();
    const nowReady = countClaimableMissions();
    updateHud();
    if (nowReady > prevReady) {
      showToast("🎯 ミッション達成！ ごほうびを うけとろう！");
    }
    if (!el.missionsModal.hidden) renderMissionsModal();
  }

  function countClaimableMissions() {
    ensureTodayDaily();
    let n = 0;
    for (const m of DAILY_MISSIONS) {
      const done = Number(state.game.daily[m.key] || 0) >= m.target;
      const claimed = state.game.daily.claimed.includes(m.id);
      if (done && !claimed) n += 1;
    }
    return n;
  }

  function getEarnedStampCount() {
    return allApps.filter((a) => isStamped(a.id)).length;
  }

  function getEquippedLook() {
    const hat = SHOP_CATALOG.hats.find((h) => h.id === state.game.hat) || SHOP_CATALOG.hats[0];
    const outfit = SHOP_CATALOG.outfits.find((o) => o.id === state.game.outfit) || SHOP_CATALOG.outfits[0];
    const pet = SHOP_CATALOG.pets.find((p) => p.id === state.game.pet) || SHOP_CATALOG.pets[0];
    return { hatEmoji: hat.icon, outfitColor: outfit.color, petEmoji: pet.emoji };
  }

  function updateHud() {
    const lvInfo = calcLevelInfo(state.game.exp);
    const look = getEquippedLook();
    el.hudAvatar.textContent = look.hatEmoji;
    el.hudAvatar.style.background = look.outfitColor;
    el.hudLevelBadge.textContent = `Lv.${lvInfo.lv}`;
    el.hudExpFill.style.width = `${lvInfo.pct.toFixed(1)}%`;
    el.hudExpText.textContent = `${lvInfo.cur} / ${lvInfo.need} EXP`;
    el.hudCoins.textContent = String(state.game.coins);
    el.hudStamps.textContent = `${getEarnedStampCount()}/${allApps.length}`;
    el.missionDot.hidden = countClaimableMissions() === 0;

    if (el.shopCoins) el.shopCoins.textContent = String(state.game.coins);
    if (worldApi) worldApi.setAppearance(look);

    const todayCnt = Number(state.history.todayCount || 0);
    if (el.todayPlaysPill) {
      el.todayPlaysPill.hidden = todayCnt === 0;
      el.todayPlaysPill.textContent = `🏆 きょう ${todayCnt} かい`;
    }
  }

  /**
   * アプリ起動時（新タブ遷移は妨げない）
   */
  function recordAppLaunch(app, event) {
    if (!app) return;
    const wasStamped = isStamped(app.id);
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

    // コイン・EXP＆初回スタンプボーナス
    window.setTimeout(() => {
      if (!wasStamped) {
        grantReward(30, 30);
        showToast(`🏅 初スタンプGET！「${app.title}」+30🪙`, "is-stamp");
        launchConfetti(22);
      } else {
        grantReward(15, 12);
      }
      bumpDaily("plays", 1);
      renderRecentShelves();
      renderGrid(false);
      if (worldApi) worldApi.refreshBadges();
      if (state.activeDetailId === app.id && !el.detailModal.hidden) {
        updateDetailPlayCount(app.id);
      }
      if (!el.stampsModal.hidden) renderStampsModal();
    }, 60);
  }

  /* ------------------------------------------------------------
   * モード切替（🗺️ たんけん ⇄ 📋 いちらん）・テーマ・音
   * ------------------------------------------------------------ */
  function setView(mode, playSfx = false) {
    state.view = mode === "list" ? "list" : "world";
    document.body.setAttribute("data-view", state.view);
    const isWorld = state.view === "world";

    el.worldMode.hidden = !isWorld;
    el.listMode.hidden = isWorld;
    el.viewWorldBtn.classList.toggle("is-active", isWorld);
    el.viewWorldBtn.setAttribute("aria-pressed", String(isWorld));
    el.viewListBtn.classList.toggle("is-active", !isWorld);
    el.viewListBtn.setAttribute("aria-pressed", String(!isWorld));

    try {
      localStorage.setItem(STORAGE_KEYS.view, state.view);
    } catch {
      // 無視
    }

    if (worldApi) {
      if (isWorld) {
        worldApi.start();
        window.requestAnimationFrame(() => worldApi.recenter());
      } else {
        worldApi.stop();
      }
    }
    if (playSfx) sfx.pop();
  }

  function applyTheme(theme) {
    state.theme = VALID_THEMES.has(theme) ? theme : "sunny";
    document.body.setAttribute("data-theme", state.theme);
    el.themeBtns.forEach((btn) => {
      const active = btn.getAttribute("data-theme-value") === state.theme;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (worldApi) worldApi.setTheme(state.theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    } catch {
      // 無視
    }
  }

  function updateAudioButtons() {
    el.soundToggleBtn.setAttribute("aria-pressed", String(state.soundOn));
    el.soundIcon.textContent = state.soundOn ? "🔊" : "🔇";
    el.bgmToggleBtn.setAttribute("aria-pressed", String(state.bgmOn));
    el.bgmIcon.textContent = state.bgmOn ? "🎶" : "🎵";
  }

  function applySiteConfig() {
    if (config.title) {
      document.title = config.title;
      if (config.title !== "けんちゃんアプリ一覧" && el.siteTitle) {
        el.siteTitle.textContent = config.title;
      }
    }
    if (config.footerText) el.footerText.textContent = config.footerText;
    if (config.githubProfileUrl) el.githubProfileLink.href = config.githubProfileUrl;
    if (el.greetingBubble) el.greetingBubble.textContent = getTimeGreeting();
  }

  function getSpotlightApp() {
    if (allApps.length === 0) return null;
    return allApps[state.spotlightIndex % allApps.length];
  }

  /* ------------------------------------------------------------
   * さいきん あそんだ棚（ワールド＆一覧の両方に反映）
   * ------------------------------------------------------------ */
  function buildRecentChip(app) {
    const target = getLinkTarget();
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
    const dup = app.title === "けんちゃん専用計算機" || app.title === "ナンバーブロックス計算機";
    name.textContent = dup && app.badge ? `${app.title}（${app.badge}）` : app.title;
    const arrow = document.createElement("span");
    arrow.className = "recent-arrow";
    arrow.textContent = "↗";
    a.append(name, arrow);
    a.addEventListener("click", (e) => recordAppLaunch(app, e));
    return a;
  }

  function renderRecentShelves() {
    const valid = state.history.recent.map((id) => appMap.get(id)).filter(Boolean);
    const show = valid.length > 0;
    el.recentShelf.hidden = !show;
    el.worldRecentStrip.hidden = !show;
    if (!show) return;

    el.recentList.textContent = "";
    el.worldRecentList.textContent = "";
    for (const app of valid) {
      el.recentList.appendChild(buildRecentChip(app));
      el.worldRecentList.appendChild(buildRecentChip(app));
    }
  }

  /* ------------------------------------------------------------
   * 一覧モード：イチオシ・気分・カテゴリ・カードグリッド
   * ------------------------------------------------------------ */
  function renderSpotlight() {
    const app = getSpotlightApp();
    if (!app) {
      el.spotlightSection.hidden = true;
      return;
    }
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
      link.rel = target === "_blank" ? "noopener noreferrer" : "";
      link.dataset.appId = app.id;
    });
    el.spotlightPlayLink.style.setProperty("--spot-accent", app.accent || "#3A86FF");
    el.spotlightPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
  }

  function renderMoodChips() {
    el.moodChips.textContent = "";
    for (const m of moods) {
      const active = state.mood === m.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mood-chip" + (active ? " is-active" : "") + (isLightHex(m.color) ? " is-light-bg" : "");
      btn.setAttribute("aria-pressed", String(active));
      btn.style.setProperty("--mood-color", m.color || "#FFD166");
      btn.textContent = `${m.emoji} ${m.label}`;
      btn.addEventListener("click", () => {
        state.mood = state.mood === m.id ? null : m.id;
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
      const em = document.createElement("span");
      em.textContent = cat.emoji || "✨";
      const lb = document.createElement("span");
      lb.textContent = cat.label;
      const cn = document.createElement("span");
      cn.className = "cat-count";
      cn.textContent = String(counts.get(cat.id) || 0);
      btn.append(em, lb, cn);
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

  function getFilteredApps() {
    const q = normalizeText(state.query);
    let list = allApps.filter((app) => {
      if (state.category !== "all" && app.category !== state.category) return false;
      if (state.mood && !(Array.isArray(app.moods) && app.moods.includes(state.mood))) return false;
      if (state.onlyFav && !state.favorites.has(app.id)) return false;
      if (q) {
        const cat = categoryMap.get(app.category);
        const hay = normalizeText(
          [app.title, app.subtitle, app.catchcopy, app.badge, app.description, ...(app.tags || []), cat ? cat.label : ""].join(" ")
        );
        if (!q.split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    if (state.sort === "newest") list = [...list].sort((a, b) => String(b.updated || "").localeCompare(String(a.updated || "")));
    else if (state.sort === "oldest") list = [...list].sort((a, b) => String(a.updated || "").localeCompare(String(b.updated || "")));
    else if (state.sort === "popular") list = [...list].sort((a, b) => Number(state.history.counts[b.id] || 0) - Number(state.history.counts[a.id] || 0));
    else if (state.sort === "title") list = [...list].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ja"));
    return list;
  }

  function toggleFavorite(appId, event) {
    const added = !state.favorites.has(appId);
    if (added) state.favorites.add(appId);
    else state.favorites.delete(appId);
    saveFavorites();
    sfx.star(added);
    if (added && event && typeof event.clientX === "number") {
      spawnSparkles(event.clientX, event.clientY, "#FFD166");
    }
    updateFavoriteCounter();
    renderGrid(false);
    if (worldApi) worldApi.refreshBadges();
    if (state.activeDetailId === appId && !el.detailModal.hidden) updateDetailFavButton(appId);
  }

  function updateFavoriteCounter() {
    let n = 0;
    for (const id of state.favorites) if (appMap.has(id)) n += 1;
    el.favCountBadge.textContent = String(n);
  }

  function createAppCard(app, index, animate = true) {
    const cat = categoryMap.get(app.category) || { label: "アプリ", emoji: "✨", color: "#FFD166", textColor: "#232946" };
    const isFav = state.favorites.has(app.id);
    const playCount = Number(state.history.counts[app.id] || 0);
    const target = getLinkTarget();

    const article = document.createElement("article");
    article.className = "app-card" + (animate ? "" : " no-anim");
    article.style.setProperty("--card-accent", app.accent || cat.color || "#3A86FF");
    if (animate) article.style.animationDelay = `${Math.min(index * 28, 220)}ms`;

    const thumbArea = document.createElement("div");
    thumbArea.className = "card-thumb-area";
    thumbArea.appendChild(createThumbNode(app, "card-thumb-img", index < 3));

    const hoverBanner = document.createElement("span");
    hoverBanner.className = "thumb-hover-banner";
    hoverBanner.textContent = target === "_blank" ? "▶ あそぶ！（別タブ）↗" : "▶ あそぶ！";

    const badges = document.createElement("div");
    badges.className = "thumb-badges";
    if (isAppNew(app)) {
      const bn = document.createElement("span");
      bn.className = "badge-pill badge-new";
      bn.textContent = "NEW!";
      badges.appendChild(bn);
    }
    if (app.badge) {
      const bs = document.createElement("span");
      bs.className = "badge-pill badge-sub";
      bs.textContent = app.badge;
      badges.appendChild(bs);
    }
    if (playCount > 0) {
      const bp = document.createElement("span");
      bp.className = "badge-pill badge-played";
      bp.textContent = `🏅 ${playCount}かい`;
      badges.appendChild(bp);
    }

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "card-fav-btn" + (isFav ? " is-fav" : "");
    favBtn.setAttribute("aria-pressed", String(isFav));
    favBtn.setAttribute("aria-label", isFav ? `${app.title} をお気に入り解除` : `${app.title} をお気に入り登録`);
    favBtn.textContent = isFav ? "⭐" : "☆";
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(app.id, e);
    });

    const zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "card-zoom-btn";
    zoomBtn.textContent = "🔍 くわしく";
    zoomBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      sfx.pop();
      openDetailModal(app);
    });

    thumbArea.append(hoverBanner, badges, favBtn, zoomBtn);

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

    const titleGroup = document.createElement("div");
    const mainLink = document.createElement("a");
    mainLink.className = "card-main-link";
    mainLink.href = app.url;
    mainLink.target = target;
    if (target === "_blank") mainLink.rel = "noopener noreferrer";
    mainLink.addEventListener("click", (e) => recordAppLaunch(app, e));

    const h2 = document.createElement("h2");
    h2.className = "card-title";
    const em = document.createElement("span");
    em.textContent = app.emoji || "🎮";
    const tt = document.createElement("span");
    tt.textContent = app.title;
    h2.append(em, tt);
    mainLink.appendChild(h2);
    titleGroup.appendChild(mainLink);

    if (app.subtitle) {
      const sub = document.createElement("p");
      sub.className = "card-subtitle";
      sub.textContent = app.subtitle;
      titleGroup.appendChild(sub);
    }

    const desc = document.createElement("p");
    desc.className = "card-desc";
    desc.textContent = app.description || "";

    const tagsWrap = document.createElement("div");
    tagsWrap.className = "card-tags";
    for (const t of app.tags || []) {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.textContent = `#${t}`;
      tagsWrap.appendChild(chip);
    }

    const footer = document.createElement("div");
    footer.className = "card-footer";
    const playLink = document.createElement("a");
    playLink.className = "btn-play" + (isLightHex(app.accent || cat.color) ? " is-light-bg" : "");
    playLink.href = app.url;
    playLink.target = target;
    if (target === "_blank") playLink.rel = "noopener noreferrer";
    playLink.textContent = target === "_blank" ? "あそぶ！ ↗" : "あそぶ！ ▶";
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
      repoLink.title = "GitHub リポジトリ";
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
    const isFiltered = state.category !== "all" || state.mood !== null || state.query.trim() !== "" || state.onlyFav;
    el.resetFiltersBtn.hidden = !isFiltered;
    el.searchClear.hidden = state.query === "";
    el.resultStatus.textContent = isFiltered
      ? `${allApps.length} こ中 ${filtered.length} こ をひょうじ中`
      : `ぜんぶで ${filtered.length} こ のアプリがあるよ！`;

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
    filtered.forEach((app, idx) => frag.appendChild(createAppCard(app, idx, animate)));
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
   * モーダル群（詳細 / ガチャ / スタンプ帳 / ミッション / ショップ / 追加ツール）
   * ------------------------------------------------------------ */
  function isAnyModalOpen() {
    return allModals.some((m) => m && !m.hidden);
  }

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
    if (!isAnyModalOpen()) document.body.style.overflow = "";
  }

  function updateDetailFavButton(appId) {
    const isFav = state.favorites.has(appId);
    el.detailFavBtn.setAttribute("aria-pressed", String(isFav));
    el.detailFavBtn.querySelector(".star-icon").textContent = isFav ? "⭐" : "☆";
    el.detailFavBtn.querySelector(".star-label").textContent = isFav ? "お気に入り済み" : "お気に入り";
  }

  function updateDetailPlayCount(appId) {
    const count = Number(state.history.counts[appId] || 0);
    el.detailPlayCount.hidden = count === 0;
    if (count > 0) el.detailPlayCount.textContent = `🏅 ${count}かい あそんだよ`;
  }

  function openDetailModal(app) {
    state.activeDetailId = app.id;
    const cat = categoryMap.get(app.category) || { label: "アプリ", emoji: "✨", color: "#FFD166", textColor: "#232946" };
    const target = getLinkTarget();

    el.detailThumbLink.textContent = "";
    el.detailThumbLink.appendChild(createThumbNode(app, "", true));
    el.detailThumbLink.href = app.url;
    el.detailThumbLink.target = target;
    el.detailThumbLink.rel = target === "_blank" ? "noopener noreferrer" : "";
    el.detailThumbLink.dataset.appId = app.id;

    el.detailCategory.textContent = `${cat.emoji} ${cat.label}`;
    el.detailCategory.style.setProperty("--cat-color", cat.color);
    el.detailCategory.style.setProperty("--cat-text", cat.textColor);
    el.detailBadge.hidden = !app.badge;
    el.detailBadge.textContent = app.badge || "";
    updateDetailPlayCount(app.id);
    el.detailUpdated.textContent = app.updated ? `こうしん: ${formatDate(app.updated)}` : "";
    el.detailTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;
    el.detailSubtitle.hidden = !app.subtitle;
    el.detailSubtitle.textContent = app.subtitle || "";
    el.detailDesc.textContent = app.description || "";

    el.detailTags.textContent = "";
    for (const t of app.tags || []) {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      chip.textContent = `#${t}`;
      el.detailTags.appendChild(chip);
    }

    el.detailPlayLink.href = app.url;
    el.detailPlayLink.target = target;
    el.detailPlayLink.rel = target === "_blank" ? "noopener noreferrer" : "";
    el.detailPlayLink.dataset.appId = app.id;
    el.detailPlayLink.style.setProperty("--card-accent", app.accent || cat.color || "#3A86FF");
    el.detailPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent || cat.color));

    el.detailRepoLink.hidden = !(config.showRepoLinks !== false && app.repo);
    if (app.repo) el.detailRepoLink.href = app.repo;

    updateDetailFavButton(app.id);
    openModal(el.detailModal);
  }

  function startRandomPick() {
    if (allApps.length === 0) return;
    const pool = state.view === "list" && getFilteredApps().length >= 2 ? getFilteredApps() : allApps;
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
        const target = getLinkTarget();
        el.randomModalCard.classList.remove("is-spinning");
        el.randomModalCard.classList.add("is-decided");
        el.randomHeading.textContent = "🎉 きょうの 1本は これに けってい！";
        [el.randomPlayLink, el.randomPreview].forEach((link) => {
          link.href = app.url;
          link.target = target;
          link.rel = target === "_blank" ? "noopener noreferrer" : "";
          link.dataset.appId = app.id;
          link.style.pointerEvents = "";
        });
        el.randomPlayLink.style.setProperty("--card-accent", app.accent || "#FF5C8A");
        el.randomPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
        el.randomPlayLink.style.opacity = "";
        el.randomRetryBtn.disabled = false;
        sfx.fanfare();
        launchConfetti(34);
        bumpDaily("gacha", 1);
      }
    };

    const tick = () => {
      step += 1;
      if (step >= totalSteps) {
        showApp(finalApp, true);
        return;
      }
      showApp(pool[Math.floor(Math.random() * pool.length)], false);
      sfx.tick(step);
      randomTimer = window.setTimeout(tick, 48 + step * 17);
    };
    tick();
  }

  function renderStampsModal() {
    const earned = getEarnedStampCount();
    const total = allApps.length;
    el.stampsProgressPill.textContent = `${earned} / ${total} ゲット！`;
    el.stampsProgressFill.style.width = total > 0 ? `${(earned / total) * 100}%` : "0%";
    el.stampsGrid.textContent = "";

    const target = getLinkTarget();
    for (const app of allApps) {
      const cnt = Number(state.history.counts[app.id] || 0);
      const got = cnt > 0;
      const a = document.createElement("a");
      a.className = "stamp-slot" + (got ? " is-earned" : "");
      a.href = app.url;
      a.target = target;
      if (target === "_blank") a.rel = "noopener noreferrer";
      a.style.setProperty("--stamp-color", app.accent || "#FFD166");

      const medal = document.createElement("div");
      medal.className = "stamp-medal";
      medal.textContent = got ? app.emoji || "🏅" : "？";

      const name = document.createElement("span");
      name.className = "stamp-name";
      name.textContent = app.title;

      const sub = document.createElement("span");
      sub.className = "stamp-sub";
      sub.textContent = got ? `🏅 ${cnt}かい あそんだ！` : app.badge || "まだだよ → ひらく↗";

      a.append(medal, name, sub);
      a.addEventListener("click", (e) => recordAppLaunch(app, e));
      el.stampsGrid.appendChild(a);
    }
  }

  function renderMissionsModal() {
    ensureTodayDaily();
    el.missionsList.textContent = "";
    for (const m of DAILY_MISSIONS) {
      const cur = Math.min(m.target, Number(state.game.daily[m.key] || 0));
      const done = cur >= m.target;
      const claimed = state.game.daily.claimed.includes(m.id);

      const row = document.createElement("div");
      row.className = "mission-row" + (done ? " is-done" : "");

      const icon = document.createElement("span");
      icon.className = "mission-icon";
      icon.textContent = m.icon;

      const body = document.createElement("div");
      body.className = "mission-body";
      const st = document.createElement("strong");
      st.textContent = m.title;
      const bar = document.createElement("div");
      bar.className = "mission-bar";
      const fill = document.createElement("div");
      fill.className = "mission-bar-fill";
      fill.style.width = `${(cur / m.target) * 100}%`;
      bar.appendChild(fill);
      const meta = document.createElement("div");
      meta.className = "mission-meta";
      meta.textContent = `${cur} / ${m.target} （ごほうび: 🪙+${m.coins} / +${m.exp}EXP）`;
      body.append(st, bar, meta);

      row.append(icon, body);

      if (done && !claimed) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mission-reward-btn";
        btn.textContent = "🎁 うけとる！";
        btn.addEventListener("click", () => {
          state.game.daily.claimed.push(m.id);
          sfx.fanfare();
          launchConfetti(26);
          grantReward(m.coins, m.exp);
          showToast(`🎁 🪙+${m.coins} コイン ＆ +${m.exp}EXP ゲット！`);
          renderMissionsModal();
        });
        row.appendChild(btn);
      } else {
        const tag = document.createElement("span");
        tag.className = "mission-reward-tag" + (claimed ? " is-claimed" : "");
        tag.textContent = claimed ? "✅ ゲット済み" : `あと ${m.target - cur}`;
        row.appendChild(tag);
      }
      el.missionsList.appendChild(row);
    }
  }

  function renderShopModal() {
    el.shopCoins.textContent = String(state.game.coins);

    const buildGrid = (container, items, unlockedKey, equipKey, isColor = false) => {
      container.textContent = "";
      for (const item of items) {
        const unlocked = state.game[unlockedKey].includes(item.id);
        const equipped = state.game[equipKey] === item.id;
        const canBuy = !unlocked && state.game.coins >= item.price;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shop-item" + (equipped ? " is-equipped" : "") + (canBuy ? " is-buyable" : "");

        if (isColor) {
          const dot = document.createElement("span");
          dot.className = "shop-color-dot";
          dot.style.background = item.color;
          btn.appendChild(dot);
        } else {
          const ic = document.createElement("span");
          ic.className = "shop-item-icon";
          ic.textContent = item.icon;
          btn.appendChild(ic);
        }

        const nm = document.createElement("span");
        nm.className = "shop-item-name";
        nm.textContent = item.name;

        const pr = document.createElement("span");
        pr.className = "shop-item-price";
        pr.textContent = equipped ? "そうび中" : unlocked ? "きがえる" : `🪙 ${item.price}`;

        btn.append(nm, pr);
        btn.addEventListener("click", () => {
          if (equipped) return;
          if (unlocked) {
            state.game[equipKey] = item.id;
            saveGameProgress();
            sfx.pop();
            updateHud();
            renderShopModal();
            return;
          }
          if (state.game.coins >= item.price) {
            state.game.coins -= item.price;
            state.game[unlockedKey].push(item.id);
            state.game[equipKey] = item.id;
            saveGameProgress();
            sfx.buy();
            launchConfetti(22);
            showToast(`✨「${item.name}」を ゲット＆そうびしたよ！`);
            updateHud();
            renderShopModal();
          } else {
            const lack = item.price - state.game.coins;
            showToast(`🪙 あと ${lack} コイン たりないよ！ マップで あつめよう♪`);
            sfx.star(false);
          }
        });
        container.appendChild(btn);
      }
    };

    buildGrid(el.shopHats, SHOP_CATALOG.hats, "unlockedHats", "hat", false);
    buildGrid(el.shopOutfits, SHOP_CATALOG.outfits, "unlockedOutfits", "outfit", true);
    buildGrid(el.shopPets, SHOP_CATALOG.pets, "unlockedPets", "pet", false);
  }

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
      const obj = {
        id,
        title: String(fd.get("title") || "あたらしいアプリ").trim(),
        subtitle: String(fd.get("subtitle") || "").trim(),
        catchcopy: String(fd.get("catchcopy") || "").trim(),
        url: String(fd.get("url") || `https://moracchi.github.io/${id}/`).trim(),
        repo: String(fd.get("repo") || "").trim(),
        image: String(fd.get("image") || "").trim(),
        category: String(fd.get("category") || "math"),
        moods: fd.getAll("moods").map(String),
        badge: String(fd.get("badge") || "").trim(),
        description: String(fd.get("description") || "たのしいアプリだよ！").trim(),
        tags: String(fd.get("tags") || "").split(/[,、]/).map((s) => s.trim()).filter(Boolean),
        updated: String(fd.get("updated") || today).trim(),
        emoji: String(fd.get("emoji") || "🚀").trim(),
        accent: String(fd.get("accent") || "#FF5C8A").trim().toUpperCase(),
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
   * イベント登録 & ワールド初期化
   * ------------------------------------------------------------ */
  function bindEvents() {
    el.viewWorldBtn.addEventListener("click", () => setView("world", true));
    el.viewListBtn.addEventListener("click", () => setView("list", true));

    el.soundToggleBtn.addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      updateAudioButtons();
      try {
        localStorage.setItem(STORAGE_KEYS.sound, state.soundOn ? "1" : "0");
      } catch {
        // 無視
      }
      if (state.soundOn) sfx.pop();
    });

    el.bgmToggleBtn.addEventListener("click", () => {
      state.bgmOn = !state.bgmOn;
      updateAudioButtons();
      if (state.bgmOn) startBgm();
      else stopBgm();
    });

    el.themeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTheme(btn.getAttribute("data-theme-value"));
        sfx.pop();
      });
    });

    // HUD モーダル群
    el.openStampsBtn.addEventListener("click", () => {
      sfx.pop();
      renderStampsModal();
      openModal(el.stampsModal);
    });

    el.openMissionsBtn.addEventListener("click", () => {
      sfx.pop();
      renderMissionsModal();
      openModal(el.missionsModal);
    });

    el.openShopBtn.addEventListener("click", () => {
      sfx.pop();
      renderShopModal();
      openModal(el.shopModal);
    });

    el.openHelperBtn.addEventListener("click", () => {
      sfx.pop();
      openModal(el.helperModal);
    });

    el.randomBtn.addEventListener("click", startRandomPick);
    el.randomRetryBtn.addEventListener("click", startRandomPick);

    // イチオシ枠・モーダルのアプリ起動リンク
    [
      el.spotlightMainLink,
      el.spotlightPlayLink,
      el.randomPlayLink,
      el.randomPreview,
      el.detailPlayLink,
      el.detailThumbLink
    ].forEach((link) => {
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

    el.clearRecentBtn.addEventListener("click", () => {
      state.history = { recent: [], counts: {}, todayKey: getTodayKey(), todayCount: 0 };
      saveHistory();
      sfx.pop();
      updateHud();
      renderRecentShelves();
      renderGrid(false);
      if (worldApi) worldApi.refreshBadges();
    });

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

    el.detailFavBtn.addEventListener("click", (e) => {
      if (state.activeDetailId) toggleFavorite(state.activeDetailId, e);
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-close-modal"));
        if (target) closeModal(target);
      });
    });

    allModals.forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      allModals.forEach((modal) => {
        if (!modal.hidden) closeModal(modal);
      });
    });

    window.addEventListener("resize", () => {
      if (worldApi && state.view === "world") worldApi.recenter();
    });
  }

  // 2D ワールドエンジン初期化
  if (window.KenchanWorld) {
    worldApi = window.KenchanWorld.create({
      apps: allApps,
      categories,
      getSpotlightApp,
      getLinkTarget,
      isAppNew,
      isFavorite: (id) => state.favorites.has(id),
      isStamped,
      isLightHex,
      createThumbNode,
      onLaunchApp: recordAppLaunch,
      onOpenDetail: (app) => {
        sfx.pop();
        openDetailModal(app);
      },
      onOpenGacha: startRandomPick,
      onCollect: (type) => {
        if (type === "prime") {
          sfx.prime();
          grantReward(25, 18);
          bumpDaily("items", 1);
          bumpDaily("primes", 1);
        } else {
          sfx.coin();
          grantReward(10, 6);
          bumpDaily("items", 1);
        }
      },
      onTalkNpc: () => {
        sfx.npc();
        bumpDaily("npc", 1);
      },
      onJump: () => sfx.jump(),
      onSpawnCoins: () => sfx.warp(),
      onWarp: () => sfx.warp(),
      isAnyModalOpen
    });
  }

  // 初期描画
  applySiteConfig();
  applyTheme(state.theme);
  updateAudioButtons();
  updateFavoriteCounter();
  renderSpotlight();
  renderRecentShelves();
  renderMoodChips();
  renderCategoryTabs();
  renderGrid();
  initHelperModal();
  updateHud();
  bindEvents();
  setView(state.view, false);
})();
