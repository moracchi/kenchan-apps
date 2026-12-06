/**
 * ============================================================
 *  けんちゃんアプリ一覧 — 設定＆アプリデータ（カスタマイズ用）
 * ============================================================
 *
 * 【新しいアプリを追加する手順（3ステップ）】
 *  1. スクリーンショット画像を images/ フォルダに入れる（PNG / JPG / WebP どれでもOK）
 *     ※ 画像がまだ無いときは image: "" のままでも、絵文字つきのカードが自動表示されます！
 *  2. 下の KENCHAN_APPS 配列の先頭（または好きな位置）に、テンプレートをコピーして貼り付ける
 *  3. git push するだけで GitHub Pages に自動反映されます
 *
 *  ※ ページ最下部の「＋ アプリ追加コードを作る」ボタンから、
 *     入力フォームで貼り付け用コードを自動作成することもできます！
 *
 * 【コピー用テンプレート】
 * {
 *   id: "new-app-id",                                // 半角英数字・ハイフンで一意なID
 *   title: "あたらしいアプリ名",                      // カードに大きく出るタイトル
 *   subtitle: "",                                    // 補足タイトル（不要なら空文字 ""）
 *   catchcopy: "ドキドキの しんゲーム！",             // イチオシ枠やカードに出る短いひとこと（任意）
 *   url: "https://moracchi.github.io/new-app/",      // 公開URL
 *   repo: "https://github.com/moracchi/new-app",     // GitHubリポジトリURL（任意）
 *   image: "images/new-app.png",                     // スクショ画像パス（空文字 "" でもOK）
 *   category: "math",                                // "school" | "math" | "calc" | "tool"
 *   moods: ["thrill", "brain"],                      // 気分フィルタ（"thrill" | "brain" | "quick"、任意）
 *   badge: "3D",                                     // 画像左上のラベル（不要なら ""）
 *   description: "どんなアプリか 1〜2行で紹介！",     // 説明文
 *   tags: ["3D", "おとあり"],                         // 小さな特徴タグ（2〜4個がおすすめ）
 *   updated: "2026-12-07",                           // 最終更新日（YYYY-MM-DD）
 *   emoji: "🚀",                                     // 絵文字アイコン（画像未設定時にも使用）
 *   accent: "#FF5C8A",                               // カードのアクセントカラー
 *   isNew: true,                                     // true で「NEW!」バッジを強制表示（任意）
 *   hidden: false                                    // true にすると一時的に非表示にできる
 * },
 */

/** サイト全体の設定 */
window.SITE_CONFIG = {
  // ページのタイトル
  title: "けんちゃんアプリ一覧",
  // タイトル下のサブメッセージ
  subtitle: "きょうは どんな ゲーム やろうかなー？ すきな カードを タップして あそぼう！",
  // フッターの表示テキスト
  footerText: "けんちゃんアプリ一覧 — いつでも あたらしい アプリを ついかできるよ！",
  // リンクを新しいタブで開くか（true: 新しいタブ / false: 同じタブ）
  openInNewTab: true,
  // カードに GitHub リポジトリへの小さなリンクを表示するか
  showRepoLinks: true,
  // 更新日から何日以内のアプリに自動で「NEW!」バッジを付けるか（0 で自動判定OFF）
  newDaysThreshold: 7,
  // 最初に開く表示モード（"world": 2Dゲームワールド / "list": カード一覧）
  defaultView: "world",
  // 効果音の初期設定（true: ON / false: OFF。ユーザーがボタンを押すと保存されます）
  soundDefaultOn: true,
  // GitHub プロフィールURL（フッターに表示）
  githubProfileUrl: "https://github.com/moracchi"
};

/**
 * 「きょうの きぶん」クイック選択の定義
 * ※ アプリ側の moods 配列に同じ id を入れると絞り込まれます。
 */
window.APP_MOODS = [
  { id: "thrill", label: "ドキドキ 3D ぼうけん！", emoji: "🔥", color: "#FF6B6B" },
  { id: "brain", label: "そすう・けいさん チャレンジ！", emoji: "🧠", color: "#4D96FF" },
  { id: "quick", label: "サクッと すぐあそべる！", emoji: "⚡", color: "#FFB703" }
];

/**
 * カテゴリの定義
 * ※ 新しいカテゴリを増やしたいときは、ここに1行追加するだけです。
 */
window.APP_CATEGORIES = [
  { id: "all", label: "ぜんぶ", emoji: "🌟", color: "#FFD166", textColor: "#232946" },
  { id: "school", label: "がっこう・ぼうけん", emoji: "🏫", color: "#2EC4B6", textColor: "#FFFFFF" },
  { id: "math", label: "そすう・かずゲーム", emoji: "💎", color: "#FF5C8A", textColor: "#FFFFFF" },
  { id: "calc", label: "でんたく", emoji: "🔢", color: "#3A86FF", textColor: "#FFFFFF" },
  { id: "tool", label: "サイコロ・ツール", emoji: "🎲", color: "#FF9F1C", textColor: "#232946" }
];

/**
 * 掲載アプリ一覧（初期表示の「おすすめ順」はこの配列の並び順になります）
 */
window.KENCHAN_APPS = [
  {
    id: "prime-catcher",
    title: "素数をつかまえろ！Another",
    subtitle: "3D ナンバーロード版",
    catchcopy: "3Dロードで そすうだけ キャッチ！ 花火ランキングつき！",
    url: "https://moracchi.github.io/prime-catcher/",
    repo: "https://github.com/moracchi/prime-catcher",
    image: "images/prime-catcher.webp",
    category: "math",
    moods: ["thrill", "brain"],
    badge: "3D・Another",
    description: "手前からおくへ流れる3Dロードで、そすうだけをキャッチ！フィーバータイムやTOP10ランキング・花火えんしゅつもあるよ。",
    tags: ["3D", "そすう", "ランキング", "おとあり"],
    updated: "2026-12-06",
    emoji: "💎",
    accent: "#FF5C8A",
    hidden: false
  },
  {
    id: "sosu",
    title: "けんちゃんの そすうを つかまえろ！",
    subtitle: "オリジナル版",
    catchcopy: "そすうずかん 全46こ コンプリートできるかな？",
    url: "https://moracchi.github.io/ken-calculator/sosu/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/sosu.webp",
    category: "math",
    moods: ["brain", "quick"],
    badge: "そすうずかん",
    description: "そすうがきたらタッチ、ごうせいすうはみおくろう！2からじゅんばん・ランダム・そすうずかん（全46こ）であそべるよ。",
    tags: ["そすう", "ずかん", "ランキング", "おとあり"],
    updated: "2026-12-06",
    emoji: "🌈",
    accent: "#A855F7",
    hidden: false
  },
  {
    id: "8kumi-another",
    title: "8組出口 Another",
    subtitle: "もうひとつの 学校のろうか",
    catchcopy: "全34しゅるいの「いへん」を みぬけるかな！？",
    url: "https://moracchi.github.io/ken-calculator/8kumi-another/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/8kumi-another.webp",
    category: "school",
    moods: ["thrill"],
    badge: "3D・Another",
    description: "全34しゅるいの「いへん」がまぎれこむふしぎな3Dろうか！よくしらべて、すいそうのさかなを8ぴきあつめよう。",
    tags: ["3D", "いへんさがし", "ずかん", "こえあり"],
    updated: "2026-12-06",
    emoji: "🐠",
    accent: "#0EA5E9",
    hidden: false
  },
  {
    id: "8kumi",
    title: "8くみ でぐち",
    subtitle: "ほんけ 3D版",
    catchcopy: "夕やけの ふしぎな ろうか！ さかなを 8ぴき あつめよう！",
    url: "https://moracchi.github.io/ken-calculator/8kumi/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/8kumi.webp",
    category: "school",
    moods: ["thrill"],
    badge: "3D",
    description: "いへんをみつけたらすぐにひきかえす、なければすすむ！夕やけの3Dろうかで8くみのでぐちをめざそう。",
    tags: ["3D", "いへんさがし", "ずかん", "こえあり"],
    updated: "2026-12-06",
    emoji: "🏫",
    accent: "#10B981",
    hidden: false
  },
  {
    id: "tegami3d",
    title: "てがみがかり 3D",
    subtitle: "3D ろうか大ぼうけん",
    catchcopy: "あいさつ＆ジャンプで しょくいんしつの ポストへ GO！",
    url: "https://moracchi.github.io/ken-calculator/tegami3d/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/tegami3d.webp",
    category: "school",
    moods: ["thrill"],
    badge: "3D",
    description: "2ねん1くみからしょくいんしつのポストまで3Dろうかを大ぼうけん！スタンプカード・シールちょう・ランキングつき。",
    tags: ["3D", "がっこう", "シールちょう", "こえあり"],
    updated: "2026-12-06",
    emoji: "📮",
    accent: "#EF4444",
    hidden: false
  },
  {
    id: "tegami",
    title: "てがみがかり けんちゃん",
    subtitle: "2D イラスト版",
    catchcopy: "ハイタッチ＆きせかえも たのしい 2Dのおしごとゲーム！",
    url: "https://moracchi.github.io/ken-calculator/tegami/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/tegami.webp",
    category: "school",
    moods: ["quick"],
    badge: "2D",
    description: "2Dイラストのろうかを歩いてポストをみにいこう！あいさつ・ハイタッチ・ジャンプやきせかえもたのしめるよ。",
    tags: ["2D", "がっこう", "きせかえ", "シールちょう"],
    updated: "2026-12-05",
    emoji: "✉️",
    accent: "#14B8A6",
    hidden: false
  },
  {
    id: "ken-calculator",
    title: "けんちゃん専用計算機",
    subtitle: "45桁・多機能ポップ版",
    catchcopy: "45けた＆そいんすう＆よみあげ！ 虹色のスーパーでんたく！",
    url: "https://moracchi.github.io/ken-calculator/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/ken-calculator.webp",
    category: "calc",
    moods: ["brain"],
    badge: "多機能・45桁",
    description: "45けたまで計算できる虹色キーの多機能でんたく！そすう判定・そいんすう・2しんすう・16しんすう・ローマ数字・漢数字・よみあげ対応。",
    tags: ["45けた", "ふしぎモード", "よみあげ", "PWA"],
    updated: "2026-12-01",
    emoji: "🔢",
    accent: "#3A86FF",
    hidden: false
  },
  {
    id: "kenchan-calculator",
    title: "けんちゃん専用計算機",
    subtitle: "けんちゃんの数ラボ版",
    catchcopy: "おおきな数も ふしぎな式も！ きいろい数ラボでんたく♪",
    url: "https://moracchi.github.io/kenchan-calculator/",
    repo: "https://github.com/moracchi/moracchi.github.io",
    image: "images/kenchan-calculator.webp",
    category: "calc",
    moods: ["brain"],
    badge: "数ラボ版",
    description: "レトロポップなきいろいでんたく（別デザイン版）。発展キー・計算ツール・メモリー・計算キーの使い方つき。",
    tags: ["数ラボ", "発展キー", "メモリー", "おとあり"],
    updated: "2026-11-30",
    emoji: "🧮",
    accent: "#EAB308",
    hidden: false
  },
  {
    id: "battery",
    title: "かぞくのバッテリー",
    subtitle: "げんき度チェック",
    catchcopy: "パパ・ママ・けんちゃんの いまの げんきは 何％？",
    url: "https://moracchi.github.io/ken-calculator/battery/",
    repo: "https://github.com/moracchi/ken-calculator",
    image: "images/battery.webp",
    category: "tool",
    moods: ["quick"],
    badge: "ツール",
    description: "パパ・ママ・けんちゃんのげんき度をでんちの％でみえる化！じゅうでんボタンや、うごきがわかるグラフもあるよ。",
    tags: ["かぞく", "グラフ", "ツール"],
    updated: "2026-12-06",
    emoji: "🔋",
    accent: "#22C55E",
    hidden: false
  },
  {
    id: "dice",
    title: "すごろく サイコロ",
    subtitle: "タップ＆ふってころがす",
    catchcopy: "長おしチャージで にじいろサイコロが でるかも！？",
    url: "https://moracchi.github.io/dice/",
    repo: "https://github.com/moracchi/dice",
    image: "images/dice.webp",
    category: "tool",
    moods: ["quick"],
    badge: "サイコロ",
    description: "タップでもスマホをふってもころがる3D風サイコロ！長おしチャージ・かぞえる音・にじいろサイコロでワクワク。",
    tags: ["3D風", "ふってあそぶ", "おとあり"],
    updated: "2026-08-22",
    emoji: "🎲",
    accent: "#6366F1",
    hidden: false
  },
  {
    id: "nunberblocks_calc_m",
    title: "ナンバーブロックス計算機",
    subtitle: "√（ルート）・±つき拡張版",
    catchcopy: "かわいいキャラキーで √（ルート）や ± も けいさん！",
    url: "https://moracchi.github.io/nunberblocks_calc_m/",
    repo: "https://github.com/moracchi/nunberblocks_calc_m",
    image: "images/nunberblocks_calc_m.webp",
    category: "calc",
    moods: ["brain", "quick"],
    badge: "√・±つき",
    description: "パステル背景×かわいいキャラの数字キーでんたく！四則計算にくわえて「±」と「√（ルート）」も使える拡張版だよ。",
    tags: ["キャラキー", "√対応", "±対応"],
    updated: "2026-01-10",
    emoji: "🟩",
    accent: "#2EC4B6",
    hidden: false
  },
  {
    id: "nunberblocks_calc",
    title: "ナンバーブロックス計算機",
    subtitle: "四則演算シンプル版",
    catchcopy: "カラフルな ブロック背景×大きめキーで ぽちぽち計算！",
    url: "https://moracchi.github.io/nunberblocks_calc/",
    repo: "https://github.com/moracchi/nunberblocks_calc",
    image: "images/nunberblocks_calc.webp",
    category: "calc",
    moods: ["quick"],
    badge: "シンプル版",
    description: "カラフルなブロック柄の背景に、大きな「＝」と「0」キー！＋・−・×・÷ でわかりやすく使えるシンプル版だよ。",
    tags: ["キャラキー", "シンプル", "大きめキー"],
    updated: "2025-12-20",
    emoji: "🟥",
    accent: "#F97316",
    hidden: false
  },
  {
    id: "kakezan",
    title: "究極掛け算BATTLE",
    subtitle: "Super Multiplication Challenge",
    catchcopy: "3けた・4けたの かけざんバトル！ れんぞくせいかいを ねらえ！",
    url: "https://moracchi.github.io/kakezan/",
    repo: "https://github.com/moracchi/kakezan",
    image: "images/kakezan.webp",
    category: "math",
    moods: ["brain", "quick"],
    badge: "クイズ",
    description: "答えが3けた・4けたになるかけざんバトルに挑戦！れんぞくせいかい（STREAK）をのばしてハイスコアをめざそう。",
    tags: ["かけざん", "3けた・4けた", "スコア"],
    updated: "2025-12-13",
    emoji: "⚡",
    accent: "#FB7185",
    hidden: false
  },
  {
    id: "Saikoro_Roulette_gemini",
    title: "サイコロルーレット",
    subtitle: "BGM・出た目ログつき",
    catchcopy: "ねらってストップ！ 1〜6の 出た目ログも ぜんぶ記録！",
    url: "https://moracchi.github.io/Saikoro_Roulette_gemini/",
    repo: "https://github.com/moracchi/Saikoro_Roulette_gemini",
    image: "images/Saikoro_Roulette_gemini.webp",
    category: "tool",
    moods: ["quick"],
    badge: "きろくつき",
    description: "1〜6の目をルーレットみたいにストップ！これまでの出た目のかい数とログもじどうで記録されるよ。",
    tags: ["サイコロ", "きろく", "BGM"],
    updated: "2025-08-12",
    emoji: "🎯",
    accent: "#FF7F50",
    hidden: false
  }
];
