const { Text } = require("scenegraph");
const clipboard = require("clipboard");

/**
 * トースト風ダイアログを表示（自動で閉じる）
 */
async function showToast(title, content) {
  const dialog = document.createElement("dialog");
  const hasContent = content && content.length > 0;

  dialog.innerHTML = `
    <style>
      .toast {
        padding: 16px 20px;
        background: #323232;
        color: white;
        border-radius: 6px;
        font-size: 13px;
        border: none;
        max-width: 400px;
      }
      .toast-title {
        font-weight: bold;
        margin-bottom: ${hasContent ? '12px' : '0'};
        color: #4CAF50;
      }
      .toast-content {
        font-family: monospace;
        font-size: 11px;
        white-space: pre-wrap;
        background: #1e1e1e;
        padding: 10px;
        border-radius: 4px;
        max-height: 300px;
        overflow-y: auto;
      }
    </style>
    <div class="toast">
      <div class="toast-title">${title}</div>
      ${hasContent ? `<div class="toast-content">${content}</div>` : ''}
    </div>
  `;
  document.body.appendChild(dialog);
  dialog.showModal();

  setTimeout(() => {
    dialog.close();
    dialog.remove();
  }, 1500);
}

/**
 * RGBカラーをHEX形式に変換
 */
function rgbToHex(r, g, b) {
  const toHex = (n) => {
    const hex = Math.round(n).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * カラーオブジェクトをCSS形式に変換
 * α=1: HEX, α<1: rgba()
 */
function colorToCSS(color) {
  if (!color) return null;

  const r = color.r;
  const g = color.g;
  const b = color.b;
  const a = color.a !== undefined ? color.a : 1;

  if (a === 1) {
    return rgbToHex(r, g, b);
  } else {
    return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
  }
}

/**
 * Drop ShadowをCSS text-shadow形式に変換
 */
function shadowToCSS(shadow) {
  if (!shadow) return null;

  const x = shadow.x;
  const y = shadow.y;
  const blur = shadow.blur;
  const color = shadow.color;

  const colorStr = colorToCSS(color);
  return `${x}px ${y}px ${blur}px ${colorStr}`;
}

/**
 * テキストノードからスタイル情報を取得してCSS形式に整形
 */
function getTextStyleCSS(textNode) {
  const styles = [];

  // テキスト内容
  styles.push(`text: "${textNode.text}";`);
  styles.push("");

  // font-family
  if (textNode.fontFamily) {
    styles.push(`font-family: ${textNode.fontFamily};`);
  }

  // font-size
  if (textNode.fontSize !== undefined) {
    styles.push(`font-size: ${textNode.fontSize}px;`);
  }

  // font-style と font-weight (fontStyleから取得)
  if (textNode.fontStyle) {
    const fontStyleValue = textNode.fontStyle;

    // font-style: italic/oblique 判定
    const isItalic = /italic/i.test(fontStyleValue);
    const isOblique = /oblique/i.test(fontStyleValue);

    if (isItalic) {
      styles.push(`font-style: italic;`);
    } else if (isOblique) {
      styles.push(`font-style: oblique;`);
    } else {
      styles.push(`font-style: normal;`);
    }

    // font-weight
    styles.push(`font-weight: ${fontStyleValue};`);
  }

  // letter-spacing (characterSpacing)
  if (textNode.characterSpacing !== undefined) {
    styles.push(`letter-spacing: ${textNode.characterSpacing}px;`);
  }

  // line-height (lineSpacing)
  if (textNode.lineSpacing !== undefined) {
    styles.push(`line-height: ${textNode.lineSpacing}px;`);
  }

  // color (fill)
  if (textNode.fill && textNode.fill.color) {
    const colorCSS = colorToCSS(textNode.fill.color);
    if (colorCSS) {
      styles.push(`color: ${colorCSS};`);
    }
  }

  // text-shadow (shadow) - 存在する場合のみ出力
  if (textNode.shadow && textNode.shadow.visible !== false) {
    const shadowCSS = shadowToCSS(textNode.shadow);
    if (shadowCSS) {
      styles.push(`text-shadow: ${shadowCSS};`);
    }
  }

  return styles.join("\n");
}

/**
 * メインコマンド: フォントスタイルをコピー
 */
function copyFontStyle(selection) {
  // 選択チェック
  if (!selection || selection.items.length === 0) {
    showToast("テキストを選択してください", "");
    return;
  }

  // 先頭の選択アイテムを取得
  const firstItem = selection.items[0];

  if (!(firstItem instanceof Text)) {
    showToast("テキストオブジェクトを選択してください", "");
    return;
  }

  // CSS形式に変換してクリップボードにコピー
  const cssText = getTextStyleCSS(firstItem);
  clipboard.copyText(cssText);
  showToast("コピーしました", cssText);
}

module.exports = {
  commands: {
    copyFontStyle: copyFontStyle
  }
};
