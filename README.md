# Font Style Copy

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

### 1. アイコン画像を準備（任意）

`icons/` フォルダに PNG 画像を配置:

- `icon@1x.png` (48 × 48 px)
- `icon@2x.png` (96 × 96 px)

### 2. プラグインフォルダにコピー

**Mac:**
```
~/Library/Application Support/Adobe/Adobe XD/develop/
```

**Windows:**
```
%APPDATA%\Adobe\Adobe XD\develop\
```

`develop` フォルダがない場合は作成してください。

### 3. XD で有効化

1. Adobe XD を起動（または再起動）
2. メニュー: **プラグイン** → **開発版** → **Font Style Copy**

## 使い方

1. テキストオブジェクトを選択
2. パネルの「Copy Font Style」ボタンをクリック
3. CSS がクリップボードにコピーされる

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
