# けんちゃんアプリ一覧

けんちゃんのために作ったゲーム・でんたく・サイコロ・べんりツールをまとめた、ポップな一覧ページです。  
ビルド不要の静的 HTML / CSS / JavaScript で作っているため、**`apps.js` を編集するだけ**で簡単にアプリを追加・並び替え・カスタマイズできます。

- **公開URL**: https://moracchi.github.io/kenchan-apps/

---

## ファイル構成

```text
kenchan-apps/
├── index.html      # メインページ（ダブルクリックでローカル表示も可能）
├── style.css       # ポップなデザイン（冒頭の CSS 変数で色変更OK）
├── app.js          # 絞り込み・検索・お気に入り・ランダム抽選などの処理
├── apps.js         # ★アプリ追加・並び替え・カテゴリ設定はここだけ！
├── images/         # 各アプリのスクリーンショット画像（16:10 推奨）
├── favicon.svg     # サイトアイコン
└── README.md       # この説明書
```

---

## 新しいアプリを追加する方法（3ステップ）

### 1. スクリーンショット画像を入れる
`images/` フォルダに画像（`.png` / `.jpg` / `.webp` どれでも可、横長 `16:10` がきれい）を置きます。  
> 画像がまだ無い場合は、`image: ""` のままでも絵文字とグラデーションのカードが自動で表示されます。

### 2. `apps.js` に1件追加する
`apps.js` の `window.KENCHAN_APPS` 配列の好きな位置（先頭に置くと「おすすめ順」で1番目）に追加します。

```js
  {
    id: "new-app",                                   // 半角英数字・ハイフン（重複しないID）
    title: "あたらしいアプリ名",                      // カードに大きく表示されるタイトル
    subtitle: "3D版",                                // 補足タイトル（不要なら ""）
    url: "https://moracchi.github.io/new-app/",      // 公開URL
    repo: "https://github.com/moracchi/new-app",     // GitHubリポジトリURL（任意）
    image: "images/new-app.png",                     // images/ に入れた画像パス（空文字 "" でもOK）
    category: "math",                                // "school" | "math" | "calc" | "tool"
    badge: "3D",                                     // 画像左上のラベル（不要なら ""）
    description: "どんなアプリか 1〜2行で紹介！",     // 説明文
    tags: ["3D", "おとあり"],                         // 特徴タグ（2〜4個がおすすめ）
    updated: "2026-12-07",                           // 最終更新日（YYYY-MM-DD）
    emoji: "🚀",                                     // 絵文字アイコン
    accent: "#FF5C8A",                               // カードのアクセントカラー
    isNew: true,                                     // 任意: true で NEW! を強制表示
    hidden: false                                    // true にすると一時的に非表示
  },
```

> **かんたん作成ツールつき！**  
> ページ最下部の **「＋ アプリ追加コードを作る」** ボタンを押すと、入力フォームから貼り付け用コードを自動生成・コピーできます。

### 3. GitHub にプッシュする
```powershell
git add .
git commit -m "feat: 新しいアプリを追加"
git push
```
GitHub の Web 画面から直接 `images/` へ画像をアップロードして `apps.js` を編集しても、そのまま GitHub Pages に反映されます。

---

## その他のカスタマイズ

- **並び順を変える**: `apps.js` の `KENCHAN_APPS` 配列の順番を入れ替えるだけで「おすすめ順」が変わります。
- **一時的に隠す**: 対象アプリの `hidden: false` を `hidden: true` に変更します。
- **カテゴリを増やす・色を変える**: `apps.js` の `window.APP_CATEGORIES` を編集します。
- **サイトタイトル・NEW! 表示日数を変える**: `apps.js` の `window.SITE_CONFIG` を編集します。
- **全体の配色を変える**: `style.css` 冒頭の `:root` 内にある CSS 変数を変更します。
