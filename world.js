/**
 * けんちゃんランド — 2D 探検ワールドマップエンジン
 * apps.js のアプリ一覧とカテゴリから、自動で4テーマ島＋中央広場をレイアウトします。
 * 今後 apps.js にアプリやカテゴリを追加しても、座標の手書きなしで自動配置されます。
 */
(() => {
  "use strict";

  // そすうクリスタルに出現する素数リスト
  const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

  // NPC「そすうくん」のたのしいおしゃべり
  const NPC_LINES = [
    "ようこそ けんちゃんランドへ！ 気になるブースを クリックすると、べつのタブで すぐ あそべるよ！",
    "まめちしき：2 は ぐうすう（2でわれる数）の中で、たった1つだけの そすう なんだよ！",
    "まめちしき：57 は「グロタンディークそすう」って よばれるけど、ほんとうは 3 × 19 = 57 の ごうせいすう！",
    "マップの 💎 そすうクリスタルを とると 25コイン ＆ 18EXP もらえるよ！ ぜんぶ あつめてみよう！",
    "たまったコインで 上の「🪙 きせかえ」から ぼうし や おともペット を ゲットできるよ！",
    "どれであそぶか まよったら、となりの「🎰 ガチャマシン」を まわしてみてね！",
    "右上の「MAP」をクリックすると、すきなエリアに びゅーん！と ワープできるよ！",
    "まめちしき：1から100までの中に、そすうは ぜんぶで 25こ あるよ！（97がいちばん大きい！）",
    "Shift キーを おしながら 歩くと、ダッシュできるよ！ Space で ジャンプ！"
  ];

  // テーマごとのゾーン淡色背景
  const ZONE_TINTS = {
    school: "rgba(46, 196, 182, 0.24)",
    math: "rgba(255, 92, 138, 0.22)",
    calc: "rgba(58, 134, 255, 0.22)",
    tool: "rgba(255, 159, 28, 0.24)"
  };

  /**
   * ワールドエンジンを初期化する
   */
  function createWorld(options) {
    const {
      apps,
      categories,
      getSpotlightApp,
      getLinkTarget,
      isAppNew,
      isFavorite,
      isStamped,
      isLightHex,
      createThumbNode,
      onLaunchApp,
      onOpenDetail,
      onOpenGacha,
      onCollect,
      onTalkNpc,
      onJump,
      onSpawnCoins,
      onWarp,
      isAnyModalOpen
    } = options;

    // DOM 要素
    const el = {
      viewport: document.getElementById("world-viewport"),
      map: document.getElementById("world-map"),
      svg: document.getElementById("world-svg"),
      zones: document.getElementById("world-zones"),
      props: document.getElementById("world-props"),
      collectibles: document.getElementById("world-collectibles"),
      booths: document.getElementById("world-booths"),
      fx: document.getElementById("world-fx"),
      player: document.getElementById("world-player"),
      playerBody: document.getElementById("player-body-wrap"),
      playerShadow: document.querySelector(".player-shadow"),
      playerHat: document.getElementById("player-hat"),
      playerTorso: document.getElementById("player-torso"),
      pet: document.getElementById("world-pet"),
      walkMarker: document.getElementById("walk-marker"),
      warpBar: document.getElementById("warp-bar"),
      minimap: document.getElementById("world-minimap"),
      minimapCanvas: document.getElementById("minimap-canvas"),
      npcDialog: document.getElementById("npc-dialog"),
      npcDialogMsg: document.getElementById("npc-dialog-msg"),
      npcDialogClose: document.getElementById("npc-dialog-close"),
      proxBar: document.getElementById("proximity-bar"),
      proxThumb: document.getElementById("prox-thumb"),
      proxTag: document.getElementById("prox-tag"),
      proxStamp: document.getElementById("prox-stamp"),
      proxTitle: document.getElementById("prox-title"),
      proxCatch: document.getElementById("prox-catch"),
      proxPlayLink: document.getElementById("prox-play-link"),
      proxActionBtn: document.getElementById("prox-action-btn"),
      proxDetailBtn: document.getElementById("prox-detail-btn"),
      dpadBtns: document.querySelectorAll(".dpad-btn"),
      jumpBtn: document.getElementById("jump-btn"),
      spawnCoinsBtn: document.getElementById("spawn-coins-btn")
    };

    const catMap = new Map(categories.map((c) => [c.id, c]));

    // ワールド座標・配置状態
    let worldW = 1780;
    let worldH = 1540;
    let centerX = 890;
    let centerY = 770;
    const zoneRects = [];
    const interactables = [];
    const boothNodes = new Map();
    const mmBoothDots = new Map();
    let collectibleItems = [];
    let nextCollectId = 1;
    let npcLineIndex = 0;

    // プレイヤー・ペット・カメラ状態
    const player = {
      x: 890,
      y: 825,
      z: 0,
      vz: 0,
      facingLeft: false,
      targetX: null,
      targetY: null,
      walkTime: 0
    };

    const pet = {
      emoji: "",
      x: 850,
      y: 840
    };

    const cam = { x: 0, y: 0, ready: false };
    const keys = new Set();
    const dpadState = { up: false, down: false, left: false, right: false };

    let activeNear = null;
    let rafId = null;
    let lastTime = 0;
    let isRunning = false;
    let mmPlayerEl = null;
    let mmViewEl = null;
    let currentTheme = "sunny";
    let npcDialogTimer = null;

    /* ------------------------------------------------------------
     * 1. アプリ一覧から動的に4島＋追加エリアのレイアウトを計算
     * ------------------------------------------------------------ */
    function computeLayout() {
      zoneRects.length = 0;
      interactables.length = 0;

      const BOOTH_W = 224;
      const BOOTH_H = 198;
      const COL_GAP = 38;
      const ROW_GAP = 48;
      const ZONE_PAD_X = 42;
      const ZONE_PAD_TOP = 46;
      const ZONE_PAD_BOT = 36;
      const COLS = 2;
      const ZONE_W = ZONE_PAD_X * 2 + COLS * BOOTH_W + (COLS - 1) * COL_GAP; // 570

      const PAD_OUTER_X = 95;
      const PAD_OUTER_Y = 85;
      const PLAZA_GAP_X = 360;
      const PLAZA_GAP_Y = 190;

      // カテゴリごとにアプリを分類
      const baseOrder = ["school", "math", "calc", "tool"];
      const grouped = new Map();
      for (const id of baseOrder) grouped.set(id, []);

      for (const app of apps) {
        const cid = app.category || "tool";
        if (!grouped.has(cid)) grouped.set(cid, []);
        grouped.get(cid).push(app);
      }

      const calcZoneH = (count) => {
        const rows = Math.max(1, Math.ceil(count / COLS));
        return ZONE_PAD_TOP + rows * BOOTH_H + (rows - 1) * ROW_GAP + ZONE_PAD_BOT;
      };

      const topH = Math.max(calcZoneH(grouped.get("school").length), calcZoneH(grouped.get("math").length));
      const botH = Math.max(calcZoneH(grouped.get("calc").length), calcZoneH(grouped.get("tool").length));

      worldW = PAD_OUTER_X * 2 + ZONE_W * 2 + PLAZA_GAP_X;
      centerX = worldW / 2;
      centerY = PAD_OUTER_Y + topH + PLAZA_GAP_Y / 2;

      const leftX = PAD_OUTER_X;
      const rightX = PAD_OUTER_X + ZONE_W + PLAZA_GAP_X;
      const topY = PAD_OUTER_Y;
      const botY = PAD_OUTER_Y + topH + PLAZA_GAP_Y;

      const placeZone = (catId, x, y, w, h, list) => {
        const cat = catMap.get(catId) || {
          id: catId,
          label: catId,
          emoji: "✨",
          color: "#FFD166",
          textColor: "#232946"
        };
        const z = { id: catId, cat, x, y, w, h, cx: x + w / 2, cy: y + h / 2, apps: list };
        zoneRects.push(z);

        list.forEach((app, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          // 最後の行が1件だけのときは中央寄せでバランス良く配置
          const isLastSingle = i === list.length - 1 && list.length % COLS === 1;
          const bx = isLastSingle
            ? x + (w - BOOTH_W) / 2
            : x + ZONE_PAD_X + col * (BOOTH_W + COL_GAP);
          const by = y + ZONE_PAD_TOP + row * (BOOTH_H + ROW_GAP);

          interactables.push({
            kind: "app",
            id: `app:${app.id}`,
            app,
            x: bx,
            y: by,
            w: BOOTH_W,
            h: BOOTH_H,
            cx: bx + BOOTH_W / 2,
            cy: by + BOOTH_H * 0.62,
            radius: 138
          });
        });
      };

      placeZone("school", leftX, topY, ZONE_W, topH, grouped.get("school"));
      placeZone("math", rightX, topY, ZONE_W, topH, grouped.get("math"));
      placeZone("calc", leftX, botY, ZONE_W, botH, grouped.get("calc"));
      placeZone("tool", rightX, botY, ZONE_W, botH, grouped.get("tool"));

      // ユーザーがカスタムカテゴリを追加した場合は下段に自動増設
      let extraY = botY + botH + 75;
      const extraKeys = [...grouped.keys()].filter((k) => !baseOrder.includes(k) && grouped.get(k).length > 0);
      for (let i = 0; i < extraKeys.length; i += 2) {
        const k1 = extraKeys[i];
        const k2 = extraKeys[i + 1];
        const eh = Math.max(calcZoneH(grouped.get(k1).length), k2 ? calcZoneH(grouped.get(k2).length) : 0);
        placeZone(k1, leftX, extraY, ZONE_W, eh, grouped.get(k1));
        if (k2) {
          placeZone(k2, rightX, extraY, ZONE_W, eh, grouped.get(k2));
        }
        extraY += eh + 70;
      }

      worldH = extraKeys.length > 0 ? extraY + 30 : botY + botH + PAD_OUTER_Y;

      // 中央広場のランドマーク 3つ
      interactables.push({
        kind: "gacha",
        id: "lm:gacha",
        cx: centerX - 102,
        cy: centerY - 24,
        radius: 82
      });
      interactables.push({
        kind: "pick",
        id: "lm:pick",
        cx: centerX + 102,
        cy: centerY - 24,
        radius: 86
      });
      interactables.push({
        kind: "npc",
        id: "lm:npc",
        cx: centerX,
        cy: centerY - 106,
        radius: 78
      });

      // 初期位置は中央広場のスター上
      player.x = centerX;
      player.y = centerY + 56;
      pet.x = centerX - 42;
      pet.y = centerY + 64;
    }

    /* ------------------------------------------------------------
     * 2. マップDOM（SVG道・ゾーン島・装飾・ブース・広場・ミニマップ）描画
     * ------------------------------------------------------------ */
    function renderStaticWorld() {
      el.map.style.width = `${worldW}px`;
      el.map.style.height = `${worldH}px`;

      // SVG による道・ステッピングライン
      const ns = "http://www.w3.org/2000/svg";
      el.svg.setAttribute("viewBox", `0 0 ${worldW} ${worldH}`);
      el.svg.textContent = "";

      const makePath = (d, stroke, width, dash = "") => {
        const p = document.createElementNS(ns, "path");
        p.setAttribute("d", d);
        p.setAttribute("fill", "none");
        p.setAttribute("stroke", stroke);
        p.setAttribute("stroke-width", String(width));
        p.setAttribute("stroke-linecap", "round");
        p.setAttribute("stroke-linejoin", "round");
        if (dash) p.setAttribute("stroke-dasharray", dash);
        return p;
      };

      const pathDefs = zoneRects.map((z) => {
        const midX = (centerX + z.cx) / 2;
        return `M ${centerX} ${centerY} Q ${midX} ${centerY}, ${z.cx} ${z.cy}`;
      });
      // 左右・上下の島どうしを結ぶおさんぽ道
      if (zoneRects.length >= 4) {
        pathDefs.push(`M ${zoneRects[0].cx} ${zoneRects[0].cy} L ${zoneRects[1].cx} ${zoneRects[1].cy}`);
        pathDefs.push(`M ${zoneRects[2].cx} ${zoneRects[2].cy} L ${zoneRects[3].cx} ${zoneRects[3].cy}`);
        pathDefs.push(`M ${zoneRects[0].cx} ${zoneRects[0].cy} L ${zoneRects[2].cx} ${zoneRects[2].cy}`);
        pathDefs.push(`M ${zoneRects[1].cx} ${zoneRects[1].cy} L ${zoneRects[3].cx} ${zoneRects[3].cy}`);
      }

      // 3層（外枠 → 道の色 → 中央の点線）
      for (const d of pathDefs) el.svg.appendChild(makePath(d, "rgba(35,41,70,0.42)", 64));
      for (const d of pathDefs) el.svg.appendChild(makePath(d, "var(--map-path-fill)", 54));
      for (const d of pathDefs) el.svg.appendChild(makePath(d, "var(--map-path-dash)", 6, "14 18"));

      // ゾーン島 & 中央広場
      el.zones.textContent = "";
      for (const z of zoneRects) {
        const div = document.createElement("div");
        div.className = "zone-island";
        div.style.left = `${z.x}px`;
        div.style.top = `${z.y}px`;
        div.style.width = `${z.w}px`;
        div.style.height = `${z.h}px`;
        div.style.setProperty("--zone-bg", ZONE_TINTS[z.id] || "rgba(255, 255, 255, 0.35)");

        const sign = document.createElement("div");
        sign.className = "zone-sign";
        sign.style.setProperty("--zone-color", z.cat.color || "#FFD166");
        sign.style.setProperty("--zone-text", z.cat.textColor || "#232946");
        sign.textContent = `${z.cat.emoji} ${z.cat.label}（${z.apps.length}）`;

        div.appendChild(sign);
        el.zones.appendChild(div);
      }

      const plazaSize = 340;
      const plaza = document.createElement("div");
      plaza.className = "plaza-circle";
      plaza.style.left = `${centerX - plazaSize / 2}px`;
      plaza.style.top = `${centerY - plazaSize / 2}px`;
      plaza.style.width = `${plazaSize}px`;
      plaza.style.height = `${plazaSize}px`;

      const star = document.createElement("div");
      star.className = "plaza-star";
      star.textContent = "★";

      const plabel = document.createElement("div");
      plabel.className = "plaza-label";
      plabel.textContent = "KENCHAN PLAZA";

      plaza.append(star, plabel);
      el.zones.appendChild(plaza);

      // 装飾プロップ（テーマに応じて絵文字を切替）
      renderProps();

      // ブース＆中央ランドマーク
      renderBoothsAndLandmarks();

      // クイックワープバー
      renderWarpBar();

      // ミニマップ
      renderMinimap();
    }

    function renderProps() {
      el.props.textContent = "";
      const treeSet =
        currentTheme === "candy"
          ? ["🌸", "🍭", "🧁", "🎀"]
          : currentTheme === "space"
            ? ["🪐", "🌙", "☄️", "🛸"]
            : ["🌳", "🌲", "🌳", "🌴"];
      const flowerSet =
        currentTheme === "candy"
          ? ["🍓", "🍬", "✨", "🌷"]
          : currentTheme === "space"
            ? ["⭐", "✨", "🌟", "💫"]
            : ["🌼", "🌷", "🍀", "🌻"];

      const addProp = (emoji, x, y, cls, delay = 0) => {
        const span = document.createElement("span");
        span.className = `map-prop ${cls}`;
        span.textContent = emoji;
        span.style.left = `${x}px`;
        span.style.top = `${y}px`;
        if (delay) span.style.animationDelay = `${delay}s`;
        el.props.appendChild(span);
      };

      // 外周に沿ってかわいい木／星を配置
      let idx = 0;
      for (let x = 55; x <= worldW - 55; x += 170) {
        addProp(treeSet[idx % treeSet.length], x, 40, "is-tree", -(idx % 4));
        addProp(treeSet[(idx + 1) % treeSet.length], x + 20, worldH - 38, "is-tree", -((idx + 2) % 4));
        idx += 1;
      }
      for (let y = 160; y <= worldH - 160; y += 185) {
        addProp(treeSet[idx % treeSet.length], 42, y, "is-tree", -(idx % 4));
        addProp(treeSet[(idx + 2) % treeSet.length], worldW - 42, y, "is-tree", -((idx + 1) % 4));
        idx += 1;
      }

      // 中央広場のまわりにお花／きらめき
      for (let i = 0; i < 10; i += 1) {
        const ang = (Math.PI * 2 * i) / 10 + 0.25;
        const fx = centerX + Math.cos(ang) * 195;
        const fy = centerY + Math.sin(ang) * 195;
        addProp(flowerSet[i % flowerSet.length], fx, fy, "is-flower");
      }

      // 上下通路のさりげないお花
      addProp(flowerSet[0], centerX - 95, 190, "is-flower");
      addProp(flowerSet[1], centerX + 95, 290, "is-flower");
      addProp(flowerSet[2], centerX - 88, 430, "is-flower");
      addProp(flowerSet[3], centerX + 92, worldH - 220, "is-flower");
      addProp(flowerSet[0], centerX - 94, worldH - 340, "is-flower");
    }

    function renderBoothsAndLandmarks() {
      el.booths.textContent = "";
      boothNodes.clear();
      const target = getLinkTarget();

      for (const item of interactables) {
        if (item.kind === "app") {
          const app = item.app;
          const a = document.createElement("a");
          a.className = "map-booth";
          a.href = app.url;
          a.target = target;
          if (target === "_blank") a.rel = "noopener noreferrer";
          a.style.left = `${item.x}px`;
          a.style.top = `${item.y}px`;
          a.style.setProperty("--booth-accent", app.accent || "#3A86FF");
          a.setAttribute("aria-label", `${app.title} を新しいタブでひらく`);

          const awning = document.createElement("div");
          awning.className = "booth-awning";

          const screen = document.createElement("div");
          screen.className = "booth-screen";
          screen.appendChild(createThumbNode(app, "", false));

          const badges = document.createElement("div");
          badges.className = "booth-badges";
          if (isAppNew(app)) {
            const bn = document.createElement("span");
            bn.className = "booth-chip is-new";
            bn.textContent = "NEW!";
            badges.appendChild(bn);
          }
          if (app.badge) {
            const bs = document.createElement("span");
            bs.className = "booth-chip";
            bs.textContent = app.badge;
            badges.appendChild(bs);
          }

          const favStar = document.createElement("span");
          favStar.className = "booth-fav-star";
          favStar.textContent = "⭐";
          favStar.hidden = !isFavorite(app.id);

          const playTag = document.createElement("span");
          playTag.className = "booth-play-tag";
          playTag.textContent = "▶ あそぶ！ ↗";

          const infoBtn = document.createElement("button");
          infoBtn.type = "button";
          infoBtn.className = "booth-info-btn";
          infoBtn.title = "くわしく見る";
          infoBtn.setAttribute("aria-label", `${app.title} のくわしい情報`);
          infoBtn.textContent = "🔍";
          infoBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenDetail(app);
          });

          screen.append(badges, favStar, playTag, infoBtn);

          const stampSeal = document.createElement("div");
          stampSeal.className = "booth-stamp-seal";
          stampSeal.title = "スタンプ獲得済み！";
          stampSeal.textContent = "🏅";
          stampSeal.hidden = !isStamped(app.id);

          const plate = document.createElement("div");
          plate.className = "booth-nameplate";

          const em = document.createElement("span");
          em.className = "booth-emoji";
          em.textContent = app.emoji || "🎮";

          const tcol = document.createElement("div");
          tcol.className = "booth-title-col";

          const t = document.createElement("span");
          t.className = "booth-title";
          t.textContent = app.title;

          tcol.appendChild(t);
          if (app.subtitle) {
            const s = document.createElement("span");
            s.className = "booth-sub";
            s.textContent = app.subtitle;
            tcol.appendChild(s);
          }

          plate.append(em, tcol);
          a.append(stampSeal, awning, screen, plate);

          a.addEventListener("click", (e) => {
            e.stopPropagation();
            triggerJump(true);
            onLaunchApp(app, e);
          });

          el.booths.appendChild(a);
          boothNodes.set(item.id, { node: a, stampSeal, favStar });
        } else if (item.kind === "gacha") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "map-landmark landmark-gacha";
          btn.style.left = `${item.cx}px`;
          btn.style.top = `${item.cy}px`;
          const ic = document.createElement("span");
          ic.className = "lm-icon";
          ic.textContent = "🎰";
          const lb = document.createElement("span");
          lb.className = "lm-label";
          lb.textContent = "ゲームガチャ";
          btn.append(ic, lb);
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            onOpenGacha();
          });
          el.booths.appendChild(btn);
          boothNodes.set(item.id, { node: btn });
        } else if (item.kind === "pick") {
          const spot = getSpotlightApp();
          const a = document.createElement("a");
          a.className = "map-landmark landmark-pick";
          a.style.left = `${item.cx}px`;
          a.style.top = `${item.cy}px`;
          if (spot) {
            a.href = spot.url;
            a.target = target;
            if (target === "_blank") a.rel = "noopener noreferrer";
            if (spot.image) {
              const img = document.createElement("img");
              img.className = "landmark-pick-img";
              img.src = spot.image;
              img.alt = spot.title;
              a.appendChild(img);
            }
          }
          const lb = document.createElement("span");
          lb.className = "lm-label";
          lb.textContent = "🏆 イチオシ↗";
          a.appendChild(lb);
          a.addEventListener("click", (e) => {
            e.stopPropagation();
            const cur = getSpotlightApp();
            if (cur) {
              triggerJump(true);
              onLaunchApp(cur, e);
            }
          });
          el.booths.appendChild(a);
          boothNodes.set(item.id, { node: a });
        } else if (item.kind === "npc") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "map-landmark landmark-npc";
          btn.style.left = `${item.cx}px`;
          btn.style.top = `${item.cy}px`;
          const bub = document.createElement("span");
          bub.className = "npc-bubble-mini";
          bub.textContent = "💬 はなしかけて！";
          const ic = document.createElement("span");
          ic.className = "lm-icon";
          ic.textContent = "🤖";
          const lb = document.createElement("span");
          lb.className = "lm-label";
          lb.textContent = "そすうくん";
          btn.append(bub, ic, lb);
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            talkToNpc();
          });
          el.booths.appendChild(btn);
          boothNodes.set(item.id, { node: btn });
        }
      }
    }

    function renderWarpBar() {
      el.warpBar.textContent = "";
      const addWarp = (label, color, textColor, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "warp-btn";
        b.style.setProperty("--warp-color", color);
        b.style.setProperty("--warp-text", textColor);
        b.textContent = label;
        b.addEventListener("click", fn);
        el.warpBar.appendChild(b);
      };

      addWarp("★ ひろば", "#FFD166", "#232946", () => warpTo(centerX, centerY + 56));
      for (const z of zoneRects) {
        const shortName = z.cat.label.split("・")[0];
        addWarp(`${z.cat.emoji} ${shortName}`, z.cat.color, z.cat.textColor, () => {
          warpTo(z.cx, z.cy + 12);
        });
      }
    }

    function renderMinimap() {
      el.minimapCanvas.textContent = "";
      mmBoothDots.clear();

      for (const z of zoneRects) {
        const r = document.createElement("div");
        r.className = "mm-zone";
        r.style.left = `${(z.x / worldW) * 100}%`;
        r.style.top = `${(z.y / worldH) * 100}%`;
        r.style.width = `${(z.w / worldW) * 100}%`;
        r.style.height = `${(z.h / worldH) * 100}%`;
        r.style.background = z.cat.color || "#FFD166";
        el.minimapCanvas.appendChild(r);
      }

      for (const it of interactables) {
        if (it.kind !== "app") continue;
        const d = document.createElement("div");
        d.className = "mm-dot" + (isStamped(it.app.id) ? " is-stamped" : "");
        d.style.left = `${(it.cx / worldW) * 100}%`;
        d.style.top = `${(it.cy / worldH) * 100}%`;
        el.minimapCanvas.appendChild(d);
        mmBoothDots.set(it.app.id, d);
      }

      mmViewEl = document.createElement("div");
      mmViewEl.className = "mm-view";
      el.minimapCanvas.appendChild(mmViewEl);

      mmPlayerEl = document.createElement("div");
      mmPlayerEl.className = "mm-player";
      el.minimapCanvas.appendChild(mmPlayerEl);
    }

    /* ------------------------------------------------------------
     * 3. コイン＆そすうクリスタルの生成・取得
     * ------------------------------------------------------------ */
    function isInsideAnyBooth(x, y, margin = 24) {
      for (const it of interactables) {
        if (it.kind === "app") {
          if (
            x > it.x - margin &&
            x < it.x + it.w + margin &&
            y > it.y - margin &&
            y < it.y + it.h + margin
          ) {
            return true;
          }
        } else {
          if (Math.hypot(x - it.cx, y - it.cy) < 62) return true;
        }
      }
      return false;
    }

    function spawnCollectibles(showFx = false) {
      el.collectibles.textContent = "";
      collectibleItems = [];

      const createItem = (type, x, y, value = null) => {
        const id = nextCollectId++;
        const node = document.createElement("button");
        node.type = "button";
        node.className = `collectible ${type === "prime" ? "is-prime" : "is-coin"}`;
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        node.style.animationDelay = `${-(id % 5) * 0.35}s`;
        node.textContent = type === "prime" ? String(value) : "★";
        node.title = type === "prime" ? `そすうクリスタル ${value}（+25コイン）` : "コイン（+10コイン）";
        node.setAttribute("aria-label", node.title);

        const item = { id, type, x, y, value, node, collected: false };
        node.addEventListener("click", (e) => {
          e.stopPropagation();
          collectItem(item);
        });
        el.collectibles.appendChild(node);
        collectibleItems.push(item);
      };

      // 広場のまわりにきらきらコインをぐるっと配置
      for (let i = 0; i < 6; i += 1) {
        const ang = (Math.PI * 2 * i) / 6;
        const cx = centerX + Math.cos(ang) * 142;
        const cy = centerY + Math.sin(ang) * 142;
        if (!isInsideAnyBooth(cx, cy, 10)) createItem("coin", cx, cy);
      }

      // ランダムな通路・空きスペースにコインと素数クリスタルを配置
      let coinTarget = 10;
      let primeTarget = 7;
      let tries = 0;
      while ((coinTarget > 0 || primeTarget > 0) && tries < 400) {
        tries += 1;
        const rx = 120 + Math.random() * (worldW - 240);
        const ry = 115 + Math.random() * (worldH - 230);
        if (isInsideAnyBooth(rx, ry, 28)) continue;
        if (Math.hypot(rx - player.x, ry - player.y) < 70) continue;
        if (collectibleItems.some((c) => Math.hypot(c.x - rx, c.y - ry) < 88)) continue;

        if (primeTarget > 0) {
          const p = PRIMES[Math.floor(Math.random() * PRIMES.length)];
          createItem("prime", Math.round(rx), Math.round(ry), p);
          primeTarget -= 1;
        } else if (coinTarget > 0) {
          createItem("coin", Math.round(rx), Math.round(ry));
          coinTarget -= 1;
        }
      }

      if (showFx) {
        spawnWorldText(player.x, player.y - 45, "✨ たから ふっかつ！", true);
        if (onSpawnCoins) onSpawnCoins();
      }
    }

    function spawnWorldText(x, y, text, isPrime = false) {
      const node = document.createElement("span");
      node.className = "fx-float-text" + (isPrime ? " is-prime" : "");
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.textContent = text;
      el.fx.appendChild(node);
      window.setTimeout(() => node.remove(), 900);
    }

    function collectItem(item) {
      if (item.collected) return;
      item.collected = true;
      item.node.remove();
      if (item.type === "prime") {
        spawnWorldText(item.x, item.y - 12, `💎 そすう ${item.value}! +25`, true);
      } else {
        spawnWorldText(item.x, item.y - 10, `🪙 +10`, false);
      }
      onCollect(item.type, item.value);

      // 残り少なくなったら少し待って自動補充
      const left = collectibleItems.filter((c) => !c.collected).length;
      if (left <= 3) {
        window.setTimeout(() => {
          if (collectibleItems.filter((c) => !c.collected).length <= 3) {
            spawnCollectibles(true);
          }
        }, 900);
      }
    }

    /* ------------------------------------------------------------
     * 4. アクション（ジャンプ・ワープ・NPC会話・近づきバー）
     * ------------------------------------------------------------ */
    function triggerJump(silent = false) {
      if (player.z > 2) return;
      player.vz = 340;
      if (!silent && onJump) onJump();
    }

    function warpTo(x, y) {
      player.x = Math.max(55, Math.min(worldW - 55, x));
      player.y = Math.max(70, Math.min(worldH - 55, y));
      player.targetX = null;
      player.targetY = null;
      el.walkMarker.hidden = true;
      pet.x = player.x - 36;
      pet.y = player.y + 10;
      triggerJump(true);
      spawnWorldText(player.x, player.y - 42, "✨ ワープ！", true);
      if (onWarp) onWarp();
    }

    function talkToNpc() {
      const msg = NPC_LINES[npcLineIndex % NPC_LINES.length];
      npcLineIndex += 1;
      el.npcDialogMsg.textContent = msg;
      el.npcDialog.hidden = false;
      if (npcDialogTimer) window.clearTimeout(npcDialogTimer);
      npcDialogTimer = window.setTimeout(() => {
        el.npcDialog.hidden = true;
      }, 9500);
      if (onTalkNpc) onTalkNpc();
    }

    function updateProximityUI(near) {
      if (activeNear && (!near || near.id !== activeNear.id)) {
        const oldEntry = boothNodes.get(activeNear.id);
        if (oldEntry) oldEntry.node.classList.remove("is-near");
      }
      activeNear = near;

      if (!near) {
        el.proxBar.hidden = true;
        return;
      }

      const entry = boothNodes.get(near.id);
      if (entry) entry.node.classList.add("is-near");
      el.proxBar.hidden = false;
      const target = getLinkTarget();

      if (near.kind === "app") {
        const app = near.app;
        const cat = catMap.get(app.category);
        el.proxThumb.textContent = "";
        el.proxThumb.appendChild(createThumbNode(app, "", true));
        el.proxTag.textContent = cat ? `${cat.emoji} ${cat.label}` : "アプリ";
        el.proxStamp.hidden = !isStamped(app.id);
        el.proxTitle.textContent = `${app.emoji || "🎮"} ${app.title}`;
        el.proxCatch.textContent = app.catchcopy || app.description || "";

        el.proxPlayLink.hidden = false;
        el.proxPlayLink.href = app.url;
        el.proxPlayLink.target = target;
        el.proxPlayLink.rel = target === "_blank" ? "noopener noreferrer" : "";
        el.proxPlayLink.dataset.appId = app.id;
        el.proxPlayLink.style.setProperty("--prox-accent", app.accent || "#3A86FF");
        el.proxPlayLink.classList.toggle("is-light-bg", isLightHex(app.accent));
        el.proxActionBtn.hidden = true;
        el.proxDetailBtn.hidden = false;
      } else if (near.kind === "gacha") {
        el.proxThumb.textContent = "🎰";
        el.proxTag.textContent = "★ ひろば";
        el.proxStamp.hidden = true;
        el.proxTitle.textContent = "ゲームガチャ マシン";
        el.proxCatch.textContent = "まよったら ルーレットで うんめいの 1本を えらぼう！";
        el.proxPlayLink.hidden = true;
        el.proxDetailBtn.hidden = true;
        el.proxActionBtn.hidden = false;
        el.proxActionBtn.style.setProperty("--prox-accent", "#FF5C8A");
        el.proxActionBtn.classList.remove("is-light-bg");
        el.proxActionBtn.innerHTML = 'まわす！ <kbd>Enter</kbd>';
      } else if (near.kind === "pick") {
        const spot = getSpotlightApp();
        if (!spot) {
          el.proxBar.hidden = true;
          return;
        }
        el.proxThumb.textContent = "";
        el.proxThumb.appendChild(createThumbNode(spot, "", true));
        el.proxTag.textContent = "🏆 きょうの イチオシ";
        el.proxStamp.hidden = !isStamped(spot.id);
        el.proxTitle.textContent = `${spot.emoji || "🎮"} ${spot.title}`;
        el.proxCatch.textContent = spot.catchcopy || spot.description || "";
        el.proxPlayLink.hidden = false;
        el.proxPlayLink.href = spot.url;
        el.proxPlayLink.target = target;
        el.proxPlayLink.rel = target === "_blank" ? "noopener noreferrer" : "";
        el.proxPlayLink.dataset.appId = spot.id;
        el.proxPlayLink.style.setProperty("--prox-accent", spot.accent || "#FF9F1C");
        el.proxPlayLink.classList.toggle("is-light-bg", isLightHex(spot.accent));
        el.proxActionBtn.hidden = true;
        el.proxDetailBtn.hidden = false;
      } else if (near.kind === "npc") {
        el.proxThumb.textContent = "🤖";
        el.proxTag.textContent = "ガイド";
        el.proxStamp.hidden = true;
        el.proxTitle.textContent = "そすうくん";
        el.proxCatch.textContent = "あそびかた や そすうの まめちしきを おしえるよ！";
        el.proxPlayLink.hidden = true;
        el.proxDetailBtn.hidden = true;
        el.proxActionBtn.hidden = false;
        el.proxActionBtn.style.setProperty("--prox-accent", "#0EA5E9");
        el.proxActionBtn.classList.remove("is-light-bg");
        el.proxActionBtn.innerHTML = 'はなす！ <kbd>Enter</kbd>';
      }
    }

    /* ------------------------------------------------------------
     * 5. 60fps メインゲームループ
     * ------------------------------------------------------------ */
    function update(dt) {
      let dx = 0;
      let dy = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA") || dpadState.left) dx -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD") || dpadState.right) dx += 1;
      if (keys.has("ArrowUp") || keys.has("KeyW") || dpadState.up) dy -= 1;
      if (keys.has("ArrowDown") || keys.has("KeyS") || dpadState.down) dy += 1;

      const dashing = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const speed = dashing ? 460 : 300;
      let walking = false;

      if (dx !== 0 || dy !== 0) {
        // キー／十字キー入力時はクリック移動を解除
        player.targetX = null;
        player.targetY = null;
        el.walkMarker.hidden = true;
        const len = Math.hypot(dx, dy);
        player.x += (dx / len) * speed * dt;
        player.y += (dy / len) * speed * dt;
        if (dx < 0) player.facingLeft = true;
        if (dx > 0) player.facingLeft = false;
        walking = true;
      } else if (player.targetX !== null && player.targetY !== null) {
        const tx = player.targetX - player.x;
        const ty = player.targetY - player.y;
        const dist = Math.hypot(tx, ty);
        if (dist <= 10) {
          player.targetX = null;
          player.targetY = null;
          el.walkMarker.hidden = true;
        } else {
          const step = Math.min(dist, speed * 1.08 * dt);
          player.x += (tx / dist) * step;
          player.y += (ty / dist) * step;
          if (tx < -2) player.facingLeft = true;
          if (tx > 2) player.facingLeft = false;
          walking = true;
        }
      }

      // ワールド境界クランプ
      player.x = Math.max(46, Math.min(worldW - 46, player.x));
      player.y = Math.max(64, Math.min(worldH - 46, player.y));

      // ジャンプ物理
      if (player.z > 0 || player.vz > 0) {
        player.z += player.vz * dt;
        player.vz -= 1150 * dt;
        if (player.z <= 0) {
          player.z = 0;
          player.vz = 0;
        }
      }

      // 歩行バウンス
      if (walking) player.walkTime += dt * (dashing ? 16 : 11);
      const bob = walking && player.z === 0 ? Math.abs(Math.sin(player.walkTime)) * 5 : 0;

      el.player.classList.toggle("is-walking", walking && player.z === 0);
      el.player.classList.toggle("is-facing-left", player.facingLeft);
      el.player.style.transform = `translate3d(${player.x.toFixed(1)}px, ${player.y.toFixed(1)}px, 0)`;

      const lift = player.z + bob;
      const flip = player.facingLeft ? -1 : 1;
      el.playerBody.style.transform = `translate3d(0, ${(-lift).toFixed(1)}px, 0) scaleX(${flip})`;
      if (el.playerShadow) {
        const sc = Math.max(0.55, 1 - player.z / 120);
        el.playerShadow.style.transform = `scale(${sc.toFixed(2)})`;
      }

      // ペット追従
      if (pet.emoji) {
        const goalX = player.x + (player.facingLeft ? 40 : -40);
        const goalY = player.y + 8;
        const followRate = Math.min(1, dt * 5.2);
        pet.x += (goalX - pet.x) * followRate;
        pet.y += (goalY - pet.y) * followRate;
        el.pet.style.transform = `translate3d(${pet.x.toFixed(1)}px, ${pet.y.toFixed(1)}px, 0)`;
      }

      // コイン・そすうクリスタル当たり判定
      for (const item of collectibleItems) {
        if (item.collected) continue;
        if (Math.hypot(player.x - item.x, player.y - item.y) < 42) {
          collectItem(item);
        }
      }

      // 一番近いブース／ランドマークを検出
      let closest = null;
      let bestDist = Infinity;
      for (const it of interactables) {
        const d = Math.hypot(player.x - it.cx, player.y - it.cy);
        if (d < it.radius && d < bestDist) {
          bestDist = d;
          closest = it;
        }
      }
      if ((closest && (!activeNear || closest.id !== activeNear.id)) || (!closest && activeNear)) {
        updateProximityUI(closest);
      }

      // カメラ追従（スムーズ lerp）
      const vw = el.viewport.clientWidth;
      const vh = el.viewport.clientHeight;
      if (vw > 0 && vh > 0) {
        const maxX = Math.max(0, worldW - vw);
        const maxY = Math.max(0, worldH - vh);
        const goalCamX = worldW <= vw ? -(vw - worldW) / 2 : Math.max(0, Math.min(maxX, player.x - vw / 2));
        const goalCamY = worldH <= vh ? -(vh - worldH) / 2 : Math.max(0, Math.min(maxY, player.y - vh / 2));

        if (!cam.ready) {
          cam.x = goalCamX;
          cam.y = goalCamY;
          cam.ready = true;
        } else {
          const lerp = Math.min(1, dt * 8.5);
          cam.x += (goalCamX - cam.x) * lerp;
          cam.y += (goalCamY - cam.y) * lerp;
        }
        el.map.style.transform = `translate3d(${(-cam.x).toFixed(1)}px, ${(-cam.y).toFixed(1)}px, 0)`;

        // ミニマップ更新
        if (mmPlayerEl) {
          mmPlayerEl.style.left = `${(player.x / worldW) * 100}%`;
          mmPlayerEl.style.top = `${(player.y / worldH) * 100}%`;
        }
        if (mmViewEl) {
          mmViewEl.style.left = `${(Math.max(0, cam.x) / worldW) * 100}%`;
          mmViewEl.style.top = `${(Math.max(0, cam.y) / worldH) * 100}%`;
          mmViewEl.style.width = `${Math.min(100, (vw / worldW) * 100)}%`;
          mmViewEl.style.height = `${Math.min(100, (vh / worldH) * 100)}%`;
        }
      }
    }

    function loop(ts) {
      if (!isRunning) return;
      if (!lastTime) lastTime = ts;
      const dt = Math.min(0.05, (ts - lastTime) / 1000);
      lastTime = ts;
      if (!document.hidden && !isAnyModalOpen()) {
        update(dt);
      }
      rafId = window.requestAnimationFrame(loop);
    }

    function start() {
      if (isRunning) return;
      isRunning = true;
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    }

    function stop() {
      isRunning = false;
      keys.clear();
      dpadState.up = dpadState.down = dpadState.left = dpadState.right = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    /* ------------------------------------------------------------
     * 6. 入力イベント
     * ------------------------------------------------------------ */
    function isTypingTarget(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    }

    function bindEvents() {
      window.addEventListener("keydown", (e) => {
        if (!isRunning || isAnyModalOpen() || isTypingTarget(e.target)) return;

        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
          e.preventDefault();
        }

        if (e.code === "Space") {
          triggerJump(false);
          return;
        }

        if (e.code === "Enter" && activeNear) {
          e.preventDefault();
          if (activeNear.kind === "app" || activeNear.kind === "pick") {
            el.proxPlayLink.click();
          } else if (activeNear.kind === "gacha") {
            onOpenGacha();
          } else if (activeNear.kind === "npc") {
            talkToNpc();
          }
          return;
        }

        keys.add(e.code);
      });

      window.addEventListener("keyup", (e) => {
        keys.delete(e.code);
      });

      window.addEventListener("blur", () => {
        keys.clear();
      });

      // 地面クリック／タップで自動歩行
      el.viewport.addEventListener("click", (e) => {
        if (
          e.target.closest(
            ".map-booth, .map-landmark, .collectible, .world-minimap, .dpad, .world-pad-right, .proximity-bar, .npc-dialog"
          )
        ) {
          return;
        }
        const rect = el.viewport.getBoundingClientRect();
        const wx = e.clientX - rect.left + cam.x;
        const wy = e.clientY - rect.top + cam.y;
        player.targetX = Math.max(46, Math.min(worldW - 46, wx));
        player.targetY = Math.max(64, Math.min(worldH - 46, wy));
        el.walkMarker.style.left = `${player.targetX}px`;
        el.walkMarker.style.top = `${player.targetY}px`;
        el.walkMarker.hidden = false;
      });

      // ミニマップクリックで即ワープ
      el.minimap.addEventListener("click", (e) => {
        e.stopPropagation();
        const rect = el.minimapCanvas.getBoundingClientRect();
        const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        warpTo(rx * worldW, ry * worldH);
      });

      // 十字キー（pointer イベントでマウス・タッチ共通）
      el.dpadBtns.forEach((btn) => {
        const dir = btn.getAttribute("data-dir");
        const setDir = (on) => {
          dpadState[dir] = on;
          btn.classList.toggle("is-pressed", on);
        };
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.setPointerCapture(e.pointerId);
          setDir(true);
        });
        btn.addEventListener("pointerup", () => setDir(false));
        btn.addEventListener("pointercancel", () => setDir(false));
        btn.addEventListener("lostpointercapture", () => setDir(false));
      });

      el.jumpBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerJump(false);
      });

      el.spawnCoinsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        spawnCollectibles(true);
      });

      el.npcDialogClose.addEventListener("click", (e) => {
        e.stopPropagation();
        el.npcDialog.hidden = true;
      });

      // 近づきバーのボタン
      el.proxPlayLink.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = el.proxPlayLink.dataset.appId;
        const app = apps.find((a) => a.id === id);
        if (app) {
          triggerJump(true);
          onLaunchApp(app, e);
        }
      });

      el.proxActionBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!activeNear) return;
        if (activeNear.kind === "gacha") onOpenGacha();
        else if (activeNear.kind === "npc") talkToNpc();
      });

      el.proxDetailBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!activeNear) return;
        const app = activeNear.kind === "pick" ? getSpotlightApp() : activeNear.app;
        if (app) onOpenDetail(app);
      });
    }

    /* ------------------------------------------------------------
     * 外部公開 API
     * ------------------------------------------------------------ */
    function refreshBadges() {
      for (const it of interactables) {
        if (it.kind !== "app") continue;
        const entry = boothNodes.get(it.id);
        if (entry) {
          entry.stampSeal.hidden = !isStamped(it.app.id);
          entry.favStar.hidden = !isFavorite(it.app.id);
        }
        const dot = mmBoothDots.get(it.app.id);
        if (dot) dot.classList.toggle("is-stamped", isStamped(it.app.id));
      }
      if (activeNear && (activeNear.kind === "app" || activeNear.kind === "pick")) {
        const app = activeNear.kind === "pick" ? getSpotlightApp() : activeNear.app;
        if (app) el.proxStamp.hidden = !isStamped(app.id);
      }
    }

    function setAppearance({ hatEmoji, outfitColor, petEmoji }) {
      if (el.playerHat) el.playerHat.textContent = hatEmoji || "🧢";
      if (el.playerTorso) el.playerTorso.style.setProperty("--outfit-color", outfitColor || "#3A86FF");
      pet.emoji = petEmoji || "";
      if (pet.emoji) {
        el.pet.textContent = pet.emoji;
        el.pet.hidden = false;
      } else {
        el.pet.hidden = true;
      }
    }

    function setTheme(theme) {
      currentTheme = theme;
      renderProps();
    }

    function recenter() {
      cam.ready = false;
      update(0.016);
    }

    // 初期化
    computeLayout();
    renderStaticWorld();
    spawnCollectibles(false);
    bindEvents();

    return {
      start,
      stop,
      refreshBadges,
      setAppearance,
      setTheme,
      recenter,
      warpTo,
      spawnWorldText: (text, isPrime = false) => spawnWorldText(player.x, player.y - 46, text, isPrime)
    };
  }

  window.KenchanWorld = { create: createWorld };
})();
