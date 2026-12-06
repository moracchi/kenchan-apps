/**
 * けんちゃんアプリ一覧 — メインスクリプト
 * apps.js の SITE_CONFIG / APP_CATEGORIES / KENCHAN_APPS を読み込み、
 * 一覧描画・カテゴリ絞り込み・検索・並び替え・お気に入り・ランダム抽選・
 * 詳細モーダル・追加コード生成を行います。
 */
(() => {
  "use strict";

  const STORAGE_FAV_KEY = "kenchan_apps_favorites_v1";

  const config = window.SITE_CONFIG || {};
  const categories = Array.isArray(window.APP_CATEGORIES) ? window.APP_CATEGORIES : [];
  const allApps = (Array.isArray(window.KENCHAN_APPS) ? window.KENCHAN_APPS : []).filter(
    (app) => app && !app.hidden
  );

  // カテゴリIDから定義を引くマップ
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // 現在のUI状態
  const state = {
    category: "all",
    query: "",
    onlyFav: false,
    sort: "default",
    favorites: loadFavorites(),
    activeDetailId: null
  };

  // DOM 要素の参照
  const el = {
    siteTitle: document.getElementById("site-title"),
    siteSubtitle: document.getElementById("site-subtitle"),
    totalCountPill: document.getElementById("total-count-pill"),
    footerText: document.getElementById("footer-text"),
    githubProfileLink: document.getElementById("github-profile-link"),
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
    detailThumbWrap: document.getElementById("detail-thumb-wrap"),
    detailCategory: document.getElementById("detail-category"),
    detailBadge: document.getElementById("detail-badge"),
    detailUpdated: document.getElementById("detail-updated"),
    detailTitle: document.getElementById("detail-title"),
    detailSubtitle: document.getElementById("detail-subtitle"),
    detailDesc: document.getElementById("detail-desc"),
    detailTags: document.getElementById("detail-tags"),
    detailPlayLink: document.getElementById("detail-play-link"),
    detailFavBtn: document.getElementById("detail-fav-btn"),
    detailRepoLink: document.getElementById("detail-repo-link"),
    // ランダム抽選モーダル
    randomModal: document.getElementById("random-modal"),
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
    helperUpdated: document.getElementById("helper-updated"),
    helperOutput: document.getElementById("helper-output"),
    copyCodeBtn: document.getElementById("copy-code-btn")
  };

  let randomTimer = null;

  /**
   * お気に入りID一覧を localStorage から読み込む
   */
  function loadFavorites() {
    try {
      const raw = localStorage.getItem(STORAGE_FAV_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  /**
   * お気に入りID一覧を localStorage に保存する
   */
  function saveFavorites() {
    try {
      localStorage.setItem(STORAGE_FAV_KEY, JSON.stringify([...state.favorites]));
    } catch {
      // プライベートブラウズ等で保存できない場合は無視する
    }
  }

  /**
   * 明るい背景色かどうかを判定し、ボタン文字色のコントラストを保つ
   */
  function isLightHex(hex) {
    if (!hex || typeof hex !== "string") return false;
    const clean = hex.replace("#", "").trim();
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return false;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.68;
  }

  /**
   * NEW! バッジを表示すべきか判定する
   */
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

  /**
   * 日付文字列（YYYY-MM-DD）を見やすい形式に変換する
   */
  function formatDate(iso) {
    if (!iso) return "";
    return String(iso).replace(/-/g, "/");
  }

  /**
   * 検索用に文字列を正規化する（全角英数・大文字小文字をゆるやかに統一）
   */
  function normalizeText(str) {
    return String(str || "")
      .normalize("NFKC")
      .toLowerCase()
      .trim();
  }

  /**
   * サイト設定（タイトル・サブタイトル・フッター）を反映する
   */
  function applySiteConfig() {
    if (config.title) {
      document.title = config.title;
      // 既定タイトルから変更された場合のみテキストを差し替える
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
    if (el.totalCountPill) {
      el.totalCountPill.textContent = `ぜんぶで ${allApps.length} こ`;
    }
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

  /**
   * カテゴリタブを描画する（各カテゴリの件数つき）
   */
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
        renderCategoryTabs();
        renderGrid();
      });

      el.categoryTabs.appendChild(btn);
    }
  }

  /**
   * 現在の条件でアプリを絞り込み・並び替えして返す
   */
  function getFilteredApps() {
    const q = normalizeText(state.query);
    let list = allApps.filter((app) => {
      if (state.category !== "all" && app.category !== state.category) {
        return false;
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
            app.badge,
            app.description,
            ...(Array.isArray(app.tags) ? app.tags : []),
            cat ? cat.label : ""
          ].join(" ")
        );
        // スペース区切りで AND 検索に対応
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
    } else if (state.sort === "title") {
      list = [...list].sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ja"));
    }

    return list;
  }

  /**
   * お気に入りボタンをトグルする
   */
  function toggleFavorite(appId) {
    if (state.favorites.has(appId)) {
      state.favorites.delete(appId);
    } else {
      state.favorites.add(appId);
    }
    saveFavorites();
    updateFavoriteCounter();
    renderGrid();
    if (state.activeDetailId === appId && !el.detailModal.hidden) {
      updateDetailFavButton(appId);
    }
  }

  /**
   * 有効なお気に入り件数バッジを更新する
   */
  function updateFavoriteCounter() {
    const validIds = new Set(allApps.map((a) => a.id));
    let count = 0;
    for (const id of state.favorites) {
      if (validIds.has(id)) count += 1;
    }
    el.favCountBadge.textContent = String(count);
  }

  /**
   * アプリカード1枚を生成する
   */
  function createAppCard(app, index) {
    const cat = categoryMap.get(app.category) || {
      label: "アプリ",
      emoji: "✨",
      color: "#FFD166",
      textColor: "#232946"
    };
    const isFav = state.favorites.has(app.id);
    const linkTarget = config.openInNewTab !== false ? "_blank" : "_self";

    const article = document.createElement("article");
    article.className = "app-card";
    article.style.setProperty("--card-accent", app.accent || cat.color || "#3A86FF");
    article.style.animationDelay = `${Math.min(index * 35, 280)}ms`;

    // サムネイル領域
    const thumbArea = document.createElement("div");
    thumbArea.className = "card-thumb-area";

    const thumbLink = document.createElement("a");
    thumbLink.className = "card-thumb-link";
    thumbLink.href = app.url;
    thumbLink.target = linkTarget;
    if (linkTarget === "_blank") thumbLink.rel = "noopener noreferrer";
    thumbLink.setAttribute("aria-label", `${app.title} をひらく`);
    thumbLink.appendChild(createThumbNode(app, "card-thumb-img", index < 3));

    // 左上バッジ（NEW / 種類ラベル）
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
      toggleFavorite(app.id);
    });

    // 右下の詳細・拡大ボタン
    const zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "card-zoom-btn";
    zoomBtn.setAttribute("aria-label", `${app.title} のくわしい情報を見る`);
    zoomBtn.textContent = "🔍 くわしく";
    zoomBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openDetailModal(app);
    });

    thumbArea.append(thumbLink, badges, favBtn, zoomBtn);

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

    // タイトル・サブタイトル
    const titleGroup = document.createElement("div");
    titleGroup.className = "card-title-group";

    const titleLink = document.createElement("a");
    titleLink.className = "card-title-link";
    titleLink.href = app.url;
    titleLink.target = linkTarget;
    if (linkTarget === "_blank") titleLink.rel = "noopener noreferrer";

    const h2 = document.createElement("h2");
    h2.className = "card-title";

    const emojiSpan = document.createElement("span");
    emojiSpan.className = "card-emoji";
    emojiSpan.setAttribute("aria-hidden", "true");
    emojiSpan.textContent = app.emoji || "🎮";

    const titleText = document.createElement("span");
    titleText.textContent = app.title;

    h2.append(emojiSpan, titleText);
    titleLink.appendChild(h2);
    titleGroup.appendChild(titleLink);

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
    playLink.textContent = "あそぶ！ ▶";
    footer.appendChild(playLink);

    if (config.showRepoLinks !== false && app.repo) {
      const repoLink = document.createElement("a");
      repoLink.className = "btn-repo";
      repoLink.href = app.repo;
      repoLink.target = "_blank";
      repoLink.rel = "noopener noreferrer";
      repoLink.title = "GitHub リポジトリを見る";
      repoLink.setAttribute("aria-label", `${app.title} の GitHub リポジトリ`);
      repoLink.appendChild(createGithubIcon());
      footer.appendChild(repoLink);
    }

    body.append(metaTop, titleGroup, desc);
    if (tagsWrap.childElementCount > 0) body.appendChild(tagsWrap);
    body.appendChild(footer);

    article.append(thumbArea, body);
    return article;
  }

  /**
   * カードグリッド全体を再描画する
   */
  function renderGrid() {
    const filtered = getFilteredApps();
    const isFiltered = state.category !== "all" || state.query.trim() !== "" || state.onlyFav;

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
        : "べつの ことば や カテゴリで さがしてみてね。";
      return;
    }

    el.emptyState.hidden = true;
    const frag = document.createDocumentFragment();
    filtered.forEach((app, idx) => {
      frag.appendChild(createAppCard(app, idx));
    });
    el.appGrid.appendChild(frag);
  }

  /**
   * 絞り込み条件をすべて初期化する
   */
  function resetFilters() {
    state.category = "all";
    state.query = "";
    state.onlyFav = false;
    el.searchInput.value = "";
    el.favFilterBtn.setAttribute("aria-pressed", "false");
    renderCategoryTabs();
    renderGrid();
  }

  /**
   * 詳細モーダルのお気に入りボタン表示を更新する
   */
  function updateDetailFavButton(appId) {
    const isFav = state.favorites.has(appId);
    el.detailFavBtn.setAttribute("aria-pressed", String(isFav));
    el.detailFavBtn.querySelector(".star-icon").textContent = isFav ? "⭐" : "☆";
    el.detailFavBtn.querySelector(".star-label").textContent = isFav ? "お気に入り済み" : "お気に入り";
  }

  /**
   * 詳細・スクショ拡大モーダルを開く
   */
  function openDetailModal(app) {
    state.activeDetailId = app.id;
    const cat = categoryMap.get(app.category) || {
      label: "アプリ",
      emoji: "✨",
      color: "#FFD166",
      textColor: "#232946"
    };
    const linkTarget = config.openInNewTab !== false ? "_blank" : "_self";

    el.detailThumbWrap.textContent = "";
    el.detailThumbWrap.appendChild(createThumbNode(app, "", true));

    el.detailCategory.textContent = `${cat.emoji} ${cat.label}`;
    el.detailCategory.style.setProperty("--cat-color", cat.color);
    el.detailCategory.style.setProperty("--cat-text", cat.textColor);

    if (app.badge) {
      el.detailBadge.hidden = false;
      el.detailBadge.textContent = app.badge;
    } else {
      el.detailBadge.hidden = true;
    }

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

  /**
   * 紙吹雪エフェクトを少しだけ降らせる
   */
  function launchConfetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#FF5C8A", "#FFD166", "#2EC4B6", "#3A86FF", "#FF9F1C", "#A855F7"];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 28; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 180}px`);
      piece.style.setProperty("--rot", `${(Math.random() > 0.5 ? 1 : -1) * (320 + Math.random() * 420)}deg`);
      piece.style.setProperty("--dur", `${1.0 + Math.random() * 0.8}s`);
      piece.style.animationDelay = `${Math.random() * 0.18}s`;
      frag.appendChild(piece);
    }
    el.confettiLayer.textContent = "";
    el.confettiLayer.appendChild(frag);
    window.setTimeout(() => {
      el.confettiLayer.textContent = "";
    }, 2200);
  }

  /**
   * ランダム抽選モーダルを開いてルーレット演出を行う
   */
  function startRandomPick() {
    if (allApps.length === 0) return;
    // 絞り込み中かつ2件以上あればその中から、そうでなければ全件から抽選
    const filtered = getFilteredApps();
    const pool = filtered.length >= 2 ? filtered : allApps;

    if (randomTimer) window.clearTimeout(randomTimer);
    openModal(el.randomModal);

    el.randomPlayLink.style.pointerEvents = "none";
    el.randomPlayLink.style.opacity = "0.55";
    el.randomRetryBtn.disabled = true;

    const finalApp = pool[Math.floor(Math.random() * pool.length)];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const totalSteps = reduced ? 1 : 11;
    let step = 0;

    const showApp = (app, isFinal) => {
      el.randomPreview.textContent = "";
      el.randomPreview.appendChild(createThumbNode(app, "", true));
      el.randomTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;
      el.randomDesc.textContent = isFinal ? app.description || "" : "どれに なるかな…？";
      if (isFinal) {
        const linkTarget = config.openInNewTab !== false ? "_blank" : "_self";
        el.randomPlayLink.href = app.url;
        el.randomPlayLink.target = linkTarget;
        el.randomPlayLink.style.setProperty("--card-accent", app.accent || "#FF5C8A");
        el.randomPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
        el.randomPlayLink.style.pointerEvents = "";
        el.randomPlayLink.style.opacity = "";
        el.randomRetryBtn.disabled = false;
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
      const delay = 55 + step * 16;
      randomTimer = window.setTimeout(tick, delay);
    };

    tick();
  }

  /**
   * モーダルを開く・閉じる共通処理
   */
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
    }
    const anyOpen = [el.detailModal, el.randomModal, el.helperModal].some((m) => !m.hidden);
    if (!anyOpen) {
      document.body.style.overflow = "";
    }
  }

  /**
   * アプリ追加コード生成フォームを初期化する
   */
  function initHelperModal() {
    el.helperCategory.textContent = "";
    for (const cat of categories) {
      if (cat.id === "all") continue;
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = `${cat.emoji} ${cat.label}`;
      el.helperCategory.appendChild(opt);
    }

    // 今日の日付（ローカルタイム）を初期値にセット
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    el.helperUpdated.value = `${y}-${m}-${d}`;

    const updateSnippet = () => {
      const fd = new FormData(el.helperForm);
      const id = String(fd.get("id") || "my-new-app").trim();
      const title = String(fd.get("title") || "あたらしいアプリ").trim();
      const subtitle = String(fd.get("subtitle") || "").trim();
      const url = String(fd.get("url") || `https://moracchi.github.io/${id}/`).trim();
      const repo = String(fd.get("repo") || "").trim();
      const image = String(fd.get("image") || "").trim();
      const category = String(fd.get("category") || "math");
      const badge = String(fd.get("badge") || "").trim();
      const emoji = String(fd.get("emoji") || "🚀").trim();
      const accent = String(fd.get("accent") || "#FF5C8A").trim().toUpperCase();
      const updated = String(fd.get("updated") || `${y}-${m}-${d}`).trim();
      const description = String(fd.get("description") || "たのしいアプリだよ！").trim();
      const tagsRaw = String(fd.get("tags") || "");
      const tags = tagsRaw
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const obj = {
        id,
        title,
        subtitle,
        url,
        repo,
        image,
        category,
        badge,
        description,
        tags,
        updated,
        emoji,
        accent,
        hidden: false
      };

      // apps.js にそのまま貼り付けやすい整形済みオブジェクト文字列を出力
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
        // クリップボードAPIが使えない環境向けフォールバック
        const range = document.createRange();
        range.selectNodeContents(el.helperOutput);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        el.copyCodeBtn.textContent = "選択したよ（Ctrl+C）";
      }
      window.setTimeout(() => {
        el.copyCodeBtn.textContent = "📋 コピー";
      }, 1800);
    });
  }

  /**
   * 各種イベントリスナーを登録する
   */
  function bindEvents() {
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
      renderGrid();
    });

    el.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderGrid();
    });

    el.resetFiltersBtn.addEventListener("click", resetFilters);
    el.emptyResetBtn.addEventListener("click", resetFilters);

    el.randomBtn.addEventListener("click", startRandomPick);
    el.randomRetryBtn.addEventListener("click", startRandomPick);

    el.detailFavBtn.addEventListener("click", () => {
      if (state.activeDetailId) {
        toggleFavorite(state.activeDetailId);
      }
    });

    el.openHelperBtn.addEventListener("click", () => {
      openModal(el.helperModal);
    });

    // 閉じるボタン＆背景クリックでモーダルを閉じる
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

    // Escape キーで開いているモーダルを閉じる
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      [el.helperModal, el.randomModal, el.detailModal].forEach((modal) => {
        if (!modal.hidden) closeModal(modal);
      });
    });
  }

  // 初期化実行
  applySiteConfig();
  updateFavoriteCounter();
  renderCategoryTabs();
  renderGrid();
  initHelperModal();
  bindEvents();
})();
