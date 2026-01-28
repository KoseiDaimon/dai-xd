const { Text } = require("scenegraph");
const clipboard = require("clipboard");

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
 * 選択されたテキストノードを取得
 */
function getSelectedTextNode(selection) {
  if (!selection || selection.items.length === 0) {
    return { error: "テキストを選択してください" };
  }

  // 先頭の選択アイテムを取得
  const firstItem = selection.items[0];

  if (!(firstItem instanceof Text)) {
    return { error: "テキストオブジェクトを選択してください" };
  }

  return { textNode: firstItem };
}

/**
 * パネルUI作成
 */
function create() {
  const panel = document.createElement("div");
  panel.innerHTML = `
    <style>
      .container {
        padding: 12px;
      }
      .copy-btn {
        width: 100%;
        padding: 10px;
        background-color: #0D66D0;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
      }
      .copy-btn:hover {
        background-color: #0956B5;
      }
      .message {
        margin-top: 10px;
        padding: 8px;
        border-radius: 4px;
        font-size: 12px;
        display: none;
      }
      .message.success {
        background-color: #E6F4EA;
        color: #1E7E34;
        display: block;
      }
      .message.error {
        background-color: #FCE8E6;
        color: #D93025;
        display: block;
      }
      .description {
        font-size: 11px;
        color: #707070;
        margin-bottom: 12px;
      }
    </style>
    <div class="container">
      <p class="description">テキストを選択してボタンを押すと、スタイル情報をCSS形式でコピーします。</p>
      <button class="copy-btn" id="copyBtn">Copy Font Style</button>
      <div class="message" id="message"></div>
    </div>
  `;

  return panel;
}

/**
 * パネル表示時の処理
 */
function show(event) {
  const panel = event.node;
  const copyBtn = panel.querySelector("#copyBtn");
  const messageDiv = panel.querySelector("#message");

  function showMessage(text, type) {
    messageDiv.textContent = text;
    messageDiv.className = `message ${type}`;

    // 3秒後にメッセージを非表示
    setTimeout(() => {
      messageDiv.className = "message";
    }, 3000);
  }

  copyBtn.addEventListener("click", () => {
    const { editDocument } = require("application");

    editDocument({ editLabel: "Copy Font Style" }, (selection) => {
      const result = getSelectedTextNode(selection);

      if (result.error) {
        showMessage(result.error, "error");
        return;
      }

      const cssText = getTextStyleCSS(result.textNode);
      clipboard.copyText(cssText);
      showMessage("コピーしました！", "success");
    });
  });
}

module.exports = {
  panels: {
    fontStyleCopyPanel: {
      show,
      create
    }
  }
};
