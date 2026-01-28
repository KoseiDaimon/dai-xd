# dai-xd

Adobe XD プラグイン - テキストのスタイル情報を CSS 形式でコピー

## 機能

選択したテキストオブジェクトから以下の情報を取得し、CSS 形式でクリップボードにコピーします。

| 取得項目 | XD API | CSS 出力 |
|---------|--------|----------|
| テキスト内容 | text | text |
| フォント名 | fontFamily | font-family |
| サイズ | fontSize | font-size |
| スタイル | fontStyle | font-style |
| ウェイト | fontStyle | font-weight |
| 字間 | characterSpacing | letter-spacing |
| 行間 | lineSpacing | line-height |
| 文字色 | fill | color |
| 影 | shadow | text-shadow |

## 出力例

```css
text: "お問い合わせはこちら";

font-family: Noto Sans JP;
font-size: 16px;
font-style: normal;
font-weight: Regular;
letter-spacing: 0px;
line-height: 24px;
color: #222D43;
text-shadow: 2px 4px 6px rgba(0, 0, 0, 0.5);
```

## インストール

### 1. 開発フォルダを開く

1. Adobe XD を起動
2. メニュー: **プラグイン** → **開発版** → **開発フォルダーを表示**
3. エクスプローラー（Finder）が開く

### 2. プラグインをコピー

開いたフォルダに `dai-xd` フォルダを **丸ごと** コピー

```
develop/
└── dai-xd/           ← フォルダごとコピー
    ├── manifest.json
    ├── main.js
    └── README.md
```

**注意:** ファイルだけをコピーしないでください。`dai-xd` フォルダごとコピーしてください。

### 3. XD を再起動

プラグインが読み込まれます。

### アイコン画像（任意）

`icons/` フォルダに PNG 画像を配置するとアイコンが表示されます:

- `icon@1x.png` (48 × 48 px)
- `icon@2x.png` (96 × 96 px)

※ アイコンがなくても動作します

## 使い方

1. テキストオブジェクトを選択
2. **Ctrl + Shift + C**（Mac: Cmd + Shift + C）
3. CSS がクリップボードにコピーされる

またはメニュー: **プラグイン** → **dai-xd** → **Copy Font Style**

## 仕様

### カラー変換

| 条件 | 出力形式 |
|------|----------|
| α = 1 | HEX (`#RRGGBB`) |
| α < 1 | `rgba(r, g, b, a)` |

### Drop Shadow

- shadow あり → `text-shadow` を出力
- shadow なし → 行自体を出力しない

### バリデーション

| 条件 | 動作 |
|------|------|
| テキスト未選択 | エラー表示 |
| 非テキスト選択 | エラー表示 |
| 複数選択 | 先頭のみ処理 |

## ファイル構成

```
dai-xd/
├── manifest.json    # プラグイン設定
├── main.js          # メインロジック
├── icons/           # アイコン画像
│   ├── icon@1x.png
│   └── icon@2x.png
└── README.md
```

## 動作環境

- Adobe XD 21.0 以上

## ライセンス

MIT
