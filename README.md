# dai-xd

Adobe XD プラグイン - オブジェクトのスタイル情報を CSS 形式でコピー

## 機能概要

1. **スタイルコピー** - テキスト/図形のスタイルをCSS形式でクリップボードにコピー
2. **フォント一覧パネル** - ドキュメント内の全フォントを一覧表示、クリックで該当テキストにジャンプ

---

## 機能1: スタイルコピー

### 対応オブジェクト

- テキスト（Text）
- 長方形（Rectangle）
- 楕円（Ellipse）
- パス（Path）

### テキストのスタイル出力

| 取得項目 | XD API | CSS 出力 |
|---------|--------|----------|
| テキスト内容 | text | text |
| フォント名 | fontFamily | font-family |
| サイズ | fontSize | font-size |
| スタイル | fontStyle | font-style |
| ウェイト | fontStyle | font-weight |
| 字間 | charSpacing | letter-spacing |
| 行高 | lineSpacing / localBounds.height | line-height |
| 文字色 | fill | color |
| 影 | shadow | text-shadow |

**複数スタイル対応**: styleRanges がある場合、範囲ごとにスタイルを出力

### 図形のスタイル出力

| 取得項目 | XD API | CSS 出力 |
|---------|--------|----------|
| 塗り | fill | background-color / background |
| 線 | stroke, strokeWidth | border |
| 角丸 | cornerRadii / cornerRadius | border-radius |
| 透明度 | opacity | opacity |
| 影 | shadow | box-shadow |
| ぼかし | blur | filter / backdrop-filter |
| 描画モード | blendMode | mix-blend-mode |

## 出力例

### テキスト

```css
/* Adobe XD */

text: "お問い合わせはこちら";

font-family: Noto Sans JP;
font-size: 16px;
font-style: normal;
font-weight: Regular;
letter-spacing: 0em;
line-height: 24px;
text-shadow: 2px 4px 6px rgb(0 0 0 / 0.5);
```

### 図形（長方形）

```css
/* Adobe XD */

background-color: #4CAF50;
border: 2px solid #333333;
border-radius: 8px;
opacity: 0.9;
box-shadow: 4px 4px 10px rgb(0 0 0 / 0.3);
backdrop-filter: blur(10px);
mix-blend-mode: multiply;
```

### グラデーション

```css
/* Adobe XD */

background: linear-gradient(180deg, #FF0000 0%, #0000FF 100%);
background: radial-gradient(circle, #FFFFFF 0%, #000000 100%);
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

### スタイルコピー

1. テキストまたは図形を選択
2. **Ctrl + Shift + C**（Mac: Cmd + Shift + C）
3. CSS がクリップボードにコピーされる

またはメニュー: **プラグイン** → **dai-xd** → **Copy Style**

### フォント一覧パネル

1. メニュー: **プラグイン** → **dai-xd** → **Font List**
2. パネルでフォント名をクリック → 使用箇所を展開
3. テキストをクリック → 該当オブジェクトにジャンプ

---

## 機能2: フォント一覧パネル

### 概要

ドキュメント内で使用されている全フォントを一覧表示するパネル。

### 機能

- フォント名と使用箇所数を表示
- 使用箇所数の多い順にソート
- フォントをクリックで展開、使用テキスト一覧を表示
- テキストをクリックで該当オブジェクトを選択＆ビューポートにフォーカス
- 展開状態を保持

### 開き方

メニュー: **プラグイン** → **dai-xd** → **Font List**

---

## 仕様詳細

### カラー変換

| 条件 | 出力形式 | 例 |
|------|----------|-----|
| 不透明（α = 1） | HEX | `#FF5500` |
| 半透明（α < 1） | rgb() / a | `rgb(255 85 0 / 0.5)` |

### グラデーション変換

| XD タイプ | CSS 出力 |
|----------|---------|
| LinearGradient | `linear-gradient(角度deg, ...)` |
| RadialGradient | `radial-gradient(circle, ...)` |

角度は `startX/Y`, `endX/Y` から `atan2` で計算

### ブラー変換

| XD 設定 | CSS 出力 |
|--------|---------|
| オブジェクトぼかし | `filter: blur(Npx)` |
| 背景ぼかし | `backdrop-filter: blur(Npx)` |

### ブレンドモード変換

| XD | CSS |
|----|-----|
| PASS_THROUGH | normal |
| MULTIPLY | multiply |
| SCREEN | screen |
| OVERLAY | overlay |
| COLOR_BURN | color-burn |
| COLOR_DODGE | color-dodge |
| （その他対応） | soft-light, hard-light, difference, exclusion, hue, saturation, color, luminosity |

### 文字間隔

XD の `charSpacing` は milli-ems（1/1000 em）単位
→ CSS の `letter-spacing` は em 単位で出力（例: `0.05em`）

### 行高

- 1行テキスト: `localBounds.height` を使用
- 複数行テキスト: `lineSpacing` を使用

### バリデーション

| 条件 | 動作 |
|------|------|
| 未選択 | トースト「オブジェクトを選択してください」 |
| 非対応オブジェクト | トースト「テキストまたは図形を選択してください」 |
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
