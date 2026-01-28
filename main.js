const { Text, Rectangle, Ellipse, Path, Color, LinearGradient, RadialGradient } = require("scenegraph");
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
 * 不透明: HEX, 透明度あり: rgb(r g b / a)
 */
function colorToCSS(color) {
  if (!color) return null;

  const r = color.r;
  const g = color.g;
  const b = color.b;
  // XD APIのalphaは0-255の範囲
  const rawA = color.a !== undefined ? color.a : 255;
  const a = rawA > 1 ? rawA / 255 : rawA;

  if (a >= 1) {
    return rgbToHex(r, g, b);
  } else {
    return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${a})`;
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
 * Drop ShadowをCSS box-shadow形式に変換
 */
function boxShadowToCSS(shadow) {
  if (!shadow) return null;

  const x = shadow.x;
  const y = shadow.y;
  const blur = shadow.blur;
  const color = shadow.color;

  const colorStr = colorToCSS(color);
  return `${x}px ${y}px ${blur}px ${colorStr}`;
}

/**
 * グラデーションをCSS形式に変換
 */
function gradientToCSS(gradient) {
  if (!gradient) return null;

  const colorStops = gradient.colorStops.map(stop => {
    const colorStr = colorToCSS(stop.color);
    const position = Math.round(stop.stop * 100);
    return `${colorStr} ${position}%`;
  }).join(", ");

  if (gradient instanceof LinearGradient) {
    // 角度を計算（XDのstartX, startY, endX, endYから）
    const dx = gradient.endX - gradient.startX;
    const dy = gradient.endY - gradient.startY;
    const angle = Math.round(Math.atan2(dy, dx) * (180 / Math.PI) + 90);
    return `linear-gradient(${angle}deg, ${colorStops})`;
  } else if (gradient instanceof RadialGradient) {
    return `radial-gradient(circle, ${colorStops})`;
  }

  return null;
}

/**
 * 塗り（fill）をCSS形式に変換
 */
function fillToCSS(fill) {
  if (!fill) return null;

  // 単色の場合
  if (fill instanceof Color || (fill.r !== undefined && fill.g !== undefined && fill.b !== undefined)) {
    return colorToCSS(fill);
  }

  // グラデーションの場合
  if (fill instanceof LinearGradient || fill instanceof RadialGradient) {
    return gradientToCSS(fill);
  }

  // colorプロパティがある場合（Solid Color fill）
  if (fill.color) {
    return colorToCSS(fill.color);
  }

  return null;
}

/**
 * ブレンドモードをCSS形式に変換
 */
function blendModeToCSS(blendMode) {
  const blendModeMap = {
    "PASS_THROUGH": "normal",
    "NORMAL": "normal",
    "DARKEN": "darken",
    "MULTIPLY": "multiply",
    "COLOR_BURN": "color-burn",
    "LIGHTEN": "lighten",
    "SCREEN": "screen",
    "COLOR_DODGE": "color-dodge",
    "OVERLAY": "overlay",
    "SOFT_LIGHT": "soft-light",
    "HARD_LIGHT": "hard-light",
    "DIFFERENCE": "difference",
    "EXCLUSION": "exclusion",
    "HUE": "hue",
    "SATURATION": "saturation",
    "COLOR": "color",
    "LUMINOSITY": "luminosity"
  };
  return blendModeMap[blendMode] || "normal";
}

/**
 * 長方形ノードからスタイル情報を取得してCSS形式に整形
 */
function getRectangleStyleCSS(node) {
  const styles = [];

  styles.push("/* Adobe XD */");
  styles.push("");

  // background (fill)
  if (node.fillEnabled !== false && node.fill) {
    const fillCSS = fillToCSS(node.fill);
    if (fillCSS) {
      // グラデーションの場合は background、単色の場合は background-color
      if (fillCSS.includes("gradient")) {
        styles.push(`background: ${fillCSS};`);
      } else {
        styles.push(`background-color: ${fillCSS};`);
      }
    }
  }

  // border (stroke)
  if (node.strokeEnabled !== false && node.stroke && node.strokeWidth) {
    const strokeCSS = colorToCSS(node.stroke);
    if (strokeCSS) {
      styles.push(`border: ${node.strokeWidth}px solid ${strokeCSS};`);
    }
  }

  // border-radius (cornerRadii)
  if (node.cornerRadii) {
    const { topLeft, topRight, bottomRight, bottomLeft } = node.cornerRadii;
    if (topLeft === topRight && topRight === bottomRight && bottomRight === bottomLeft) {
      // すべて同じ値
      if (topLeft > 0) {
        styles.push(`border-radius: ${topLeft}px;`);
      }
    } else {
      // 個別の値
      styles.push(`border-radius: ${topLeft}px ${topRight}px ${bottomRight}px ${bottomLeft}px;`);
    }
  } else if (node.cornerRadius !== undefined && node.cornerRadius > 0) {
    // 単一の角丸値
    styles.push(`border-radius: ${node.cornerRadius}px;`);
  }

  // opacity
  if (node.opacity !== undefined && node.opacity < 1) {
    styles.push(`opacity: ${node.opacity};`);
  }

  // box-shadow (shadow)
  if (node.shadow && node.shadow.visible !== false) {
    const shadowCSS = boxShadowToCSS(node.shadow);
    if (shadowCSS) {
      styles.push(`box-shadow: ${shadowCSS};`);
    }
  }

  // blur (ぼかし効果)
  if (node.blur && node.blur.visible !== false) {
    if (node.blur.isBackgroundEffect) {
      // 背景ぼかし
      styles.push(`backdrop-filter: blur(${node.blur.blurAmount}px);`);
    } else {
      // オブジェクトぼかし
      styles.push(`filter: blur(${node.blur.blurAmount}px);`);
    }
  }

  // blend-mode
  if (node.blendMode && node.blendMode !== "PASS_THROUGH" && node.blendMode !== "NORMAL") {
    const blendCSS = blendModeToCSS(node.blendMode);
    if (blendCSS !== "normal") {
      styles.push(`mix-blend-mode: ${blendCSS};`);
    }
  }

  return styles.join("\n");
}

/**
 * スタイル範囲からCSS形式のスタイルを取得
 */
function getStyleRangeCSS(range, text) {
  const styles = [];

  // font-family
  if (range.fontFamily) {
    styles.push(`font-family: ${range.fontFamily};`);
  }

  // font-size
  if (range.fontSize !== undefined) {
    styles.push(`font-size: ${range.fontSize}px;`);
  }

  // font-style と font-weight (fontStyleから取得)
  if (range.fontStyle) {
    const fontStyleValue = range.fontStyle;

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

  // letter-spacing (charSpacing) - XDはmilli-ems (1/1000 em)
  const charSpacing = range.charSpacing ?? 0;
  const letterSpacingEm = charSpacing / 1000;
  styles.push(`letter-spacing: ${letterSpacingEm}em;`);

  // color (fill)
  if (range.fill && range.fill.color) {
    const colorCSS = colorToCSS(range.fill.color);
    if (colorCSS) {
      styles.push(`color: ${colorCSS};`);
    }
  }

  return styles;
}

/**
 * テキストノードからスタイル情報を取得してCSS形式に整形
 */
function getTextStyleCSS(textNode) {
  const styles = [];
  const fullText = textNode.text;

  styles.push("/* Adobe XD */");
  styles.push("");

  // テキスト内容
  styles.push(`text: "${fullText}";`);
  styles.push("");

  // styleRangesを取得
  const styleRanges = textNode.styleRanges;

  if (styleRanges && styleRanges.length > 1) {
    // 複数のスタイル範囲がある場合
    let charIndex = 0;
    styleRanges.forEach((range, index) => {
      const rangeText = fullText.substring(charIndex, charIndex + range.length);
      charIndex += range.length;

      styles.push(`/* Range ${index + 1}: "${rangeText}" */`);
      const rangeStyles = getStyleRangeCSS(range, rangeText);
      styles.push(...rangeStyles);
      styles.push("");
    });
  } else {
    // 単一スタイルの場合（従来の処理）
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

    // letter-spacing (charSpacing) - XDはmilli-ems (1/1000 em)
    const charSpacing = textNode.charSpacing ?? 0;
    const letterSpacingEm = charSpacing / 1000;
    styles.push(`letter-spacing: ${letterSpacingEm}em;`);
  }

  // line-height - 1行の場合はheight、複数行の場合はlineSpacing
  const isSingleLine = !fullText.includes("\n");
  if (isSingleLine && textNode.localBounds) {
    const height = Math.round(textNode.localBounds.height);
    styles.push(`line-height: ${height}px;`);
  } else {
    const lineHeight = textNode.lineSpacing || 0;
    styles.push(`line-height: ${lineHeight}px;`);
  }

  // text-shadow (shadow) - テキスト全体に適用
  if (textNode.shadow && textNode.shadow.visible !== false) {
    const shadowCSS = shadowToCSS(textNode.shadow);
    if (shadowCSS) {
      styles.push(`text-shadow: ${shadowCSS};`);
    }
  }

  return styles.join("\n");
}

/**
 * 図形ノード（Rectangle, Ellipse, Path）かどうかをチェック
 */
function isShapeNode(node) {
  return node instanceof Rectangle || node instanceof Ellipse || node instanceof Path;
}

/**
 * メインコマンド: スタイルをコピー
 */
function copyFontStyle(selection) {
  // 選択チェック
  if (!selection || selection.items.length === 0) {
    showToast("オブジェクトを選択してください", "");
    return;
  }

  // 先頭の選択アイテムを取得
  const firstItem = selection.items[0];

  let cssText = "";
  let nodeType = "";

  if (firstItem instanceof Text) {
    // テキストノード
    cssText = getTextStyleCSS(firstItem);
    nodeType = "テキスト";
  } else if (isShapeNode(firstItem)) {
    // 図形ノード（長方形、楕円、パス）
    cssText = getRectangleStyleCSS(firstItem);
    nodeType = firstItem instanceof Rectangle ? "長方形" :
               firstItem instanceof Ellipse ? "楕円" : "パス";
  } else {
    showToast("テキストまたは図形を選択してください", "");
    return;
  }

  // CSS形式に変換してクリップボードにコピー
  clipboard.copyText(cssText);
  showToast(`${nodeType}のスタイルをコピーしました`, cssText);
}

module.exports = {
  commands: {
    copyFontStyle: copyFontStyle
  }
};
