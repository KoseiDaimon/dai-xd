const { Text, Rectangle, Ellipse, Path, Color, LinearGradient, RadialGradient, Artboard, selection } = require("scenegraph");
const clipboard = require("clipboard");
const viewport = require("viewport");
const application = require("application");

/**
 * ドキュメント内のすべてのテキストノードを再帰的に取得
 */
function getAllTextNodes(node, textNodes = []) {
  if (node instanceof Text) {
    textNodes.push(node);
  }
  if (node.children) {
    const childArray = [];
    node.children.forEach(child => childArray.push(child));
    childArray.reverse().forEach(child => getAllTextNodes(child, textNodes));
  }
  return textNodes;
}

/**
 * フォント使用状況を収集
 */
function collectFontUsage(documentRoot) {
  const textNodes = getAllTextNodes(documentRoot);
  const fontUsage = new Map(); // fontFamily -> { styles: Set<fontStyle>, items: [{node, text, fontStyle}] }

  textNodes.forEach(node => {
    const styleRanges = node.styleRanges;

    if (styleRanges && styleRanges.length > 0) {
      // styleRangesがある場合はそこからフォント情報を取得
      let charIndex = 0;
      styleRanges.forEach(range => {
        const rangeText = node.text.substring(charIndex, charIndex + range.length);
        charIndex += range.length;

        const fontFamily = range.fontFamily || node.fontFamily;
        const fontStyle = range.fontStyle || node.fontStyle || "Regular";
        if (fontFamily) {
          if (!fontUsage.has(fontFamily)) {
            fontUsage.set(fontFamily, { styles: new Set(), items: [] });
          }
          const usage = fontUsage.get(fontFamily);
          usage.styles.add(fontStyle);
          usage.items.push({
            node: node,
            text: rangeText.substring(0, 30) + (rangeText.length > 30 ? "..." : ""),
            fullText: node.text,
            fontStyle: fontStyle
          });
        }
      });
    } else {
      // 単一スタイルの場合
      const fontFamily = node.fontFamily;
      const fontStyle = node.fontStyle || "Regular";
      if (fontFamily) {
        if (!fontUsage.has(fontFamily)) {
          fontUsage.set(fontFamily, { styles: new Set(), items: [] });
        }
        const text = node.text;
        const usage = fontUsage.get(fontFamily);
        usage.styles.add(fontStyle);
        usage.items.push({
          node: node,
          text: text.substring(0, 30) + (text.length > 30 ? "..." : ""),
          fullText: text,
          fontStyle: fontStyle
        });
      }
    }
  });

  return fontUsage;
}

/**
 * フォント一覧ダイアログを表示
 */
async function showFontListDialog(fontUsage, sel) {
  const dialog = document.createElement("dialog");

  // フォントリストをソート（使用箇所数の多い順）
  const sortedFonts = Array.from(fontUsage.entries()).sort((a, b) => b[1].items.length - a[1].items.length);

  let fontListHTML = sortedFonts.map(([fontFamily, usage], index) => {
    return `<div class="font-item" data-font-index="${index}">
      <span class="font-name">${fontFamily}</span>
      <span class="font-count">(${usage.items.length}箇所)</span>
    </div>`;
  }).join("");

  dialog.innerHTML = `
    <style>
      .font-dialog {
        padding: 20px;
        background: #2d2d2d;
        color: white;
        border-radius: 8px;
        border: none;
        min-width: 400px;
        max-width: 600px;
        max-height: 80vh;
        display: flex;
        flex-direction: column;
      }
      .dialog-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        padding-bottom: 12px;
        border-bottom: 1px solid #444;
      }
      .dialog-title {
        font-size: 16px;
        font-weight: bold;
        color: #4CAF50;
      }
      .close-btn {
        background: none;
        border: none;
        color: #888;
        font-size: 20px;
        cursor: pointer;
        padding: 4px 8px;
      }
      .close-btn:hover {
        color: white;
      }
      .font-list {
        overflow-y: auto;
        max-height: 300px;
      }
      .font-item {
        padding: 10px 12px;
        cursor: pointer;
        border-radius: 4px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .font-item:hover {
        background: #3d3d3d;
      }
      .font-name {
        font-family: monospace;
        font-size: 13px;
      }
      .font-count {
        color: #888;
        font-size: 12px;
      }
      .detail-view {
        display: none;
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid #444;
      }
      .detail-view.active {
        display: block;
      }
      .detail-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .detail-title {
        font-size: 14px;
        font-weight: bold;
        color: #64B5F6;
      }
      .back-btn {
        background: #444;
        border: none;
        color: white;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      }
      .back-btn:hover {
        background: #555;
      }
      .text-list {
        max-height: 200px;
        overflow-y: auto;
      }
      .text-item {
        padding: 8px 12px;
        background: #1e1e1e;
        border-radius: 4px;
        margin-bottom: 6px;
        font-size: 12px;
        cursor: pointer;
      }
      .text-item:hover {
        background: #333;
      }
      .text-preview {
        color: #aaa;
        font-family: monospace;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
        min-width: 0;
      }
      .text-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .text-weight {
        color: #64B5F6;
        font-size: 11px;
        margin-left: 8px;
        flex-shrink: 0;
      }
      .total-info {
        color: #888;
        font-size: 12px;
        margin-bottom: 12px;
      }
      .weight-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
        padding-bottom: 12px;
        border-bottom: 1px solid #444;
      }
      .weight-tag {
        background: #444;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 11px;
        color: #64B5F6;
      }
    </style>
    <div class="font-dialog">
      <div class="dialog-header">
        <span class="dialog-title">使用フォント一覧</span>
        <button class="close-btn" id="closeBtn">×</button>
      </div>
      <div class="total-info">${sortedFonts.length}種類のフォント、${Array.from(fontUsage.values()).reduce((sum, usage) => sum + usage.items.length, 0)}箇所</div>
      <div class="font-list" id="fontList">
        ${fontListHTML}
      </div>
      <div class="detail-view" id="detailView">
        <div class="detail-header">
          <span class="detail-title" id="detailTitle"></span>
          <button class="back-btn" id="backBtn">← 戻る</button>
        </div>
        <div class="text-list" id="textList"></div>
      </div>
    </div>
  `;

  document.body.appendChild(dialog);

  const fontList = dialog.querySelector("#fontList");
  const detailView = dialog.querySelector("#detailView");
  const detailTitle = dialog.querySelector("#detailTitle");
  const textList = dialog.querySelector("#textList");
  const backBtn = dialog.querySelector("#backBtn");
  const closeBtn = dialog.querySelector("#closeBtn");

  // フォント項目クリック時の処理
  fontList.querySelectorAll(".font-item").forEach(item => {
    item.addEventListener("click", () => {
      const fontIndex = parseInt(item.dataset.fontIndex);
      const [fontFamily, usage] = sortedFonts[fontIndex];
      const items = usage.items;
      const styles = Array.from(usage.styles).sort();

      detailTitle.textContent = `${fontFamily} (${items.length}箇所)`;

      // weight一覧を表示
      const weightListHTML = `<div class="weight-list">${styles.map(s => `<span class="weight-tag">${s}</span>`).join("")}</div>`;

      textList.innerHTML = weightListHTML + items.map((data, idx) => {
        return `<div class="text-item" data-font-index="${fontIndex}" data-item-index="${idx}">
          <div class="text-preview">"${data.text}"</div>
          <span class="text-weight">${data.fontStyle}</span>
        </div>`;
      }).join("");

      // テキスト項目クリック時にオブジェクトを選択してフォーカス
      textList.querySelectorAll(".text-item").forEach(textItem => {
        textItem.addEventListener("click", () => {
          const fIdx = parseInt(textItem.dataset.fontIndex);
          const iIdx = parseInt(textItem.dataset.itemIndex);
          const targetNode = sortedFonts[fIdx][1].items[iIdx].node;

          // 選択を変更
          sel.items = [targetNode];

          // ビューポートをスクロールしてフォーカス
          viewport.scrollIntoView(targetNode);
        });
      });

      fontList.style.display = "none";
      detailView.classList.add("active");
    });
  });

  // 戻るボタン
  backBtn.addEventListener("click", () => {
    fontList.style.display = "block";
    detailView.classList.remove("active");
  });

  // 閉じるボタン
  closeBtn.addEventListener("click", () => {
    dialog.close();
    dialog.remove();
  });

  dialog.showModal();
}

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
 * グループ/アートボード内のすべてのテキストノードのフォント情報をCSS形式で取得
 */
function getGroupFontInfo(groupNode, label = "Group") {
  const textNodes = getAllTextNodes(groupNode);

  if (textNodes.length === 0) {
    return null;
  }

  const lines = [];
  lines.push(`/* Adobe XD - ${label} */`);
  lines.push(`/* テキスト ${textNodes.length}個 */`);

  textNodes.forEach((node, index) => {
    const text = node.text;
    const preview = text.substring(0, 30) + (text.length > 30 ? "..." : "");
    lines.push("");
    lines.push(`/* [${index + 1}] "${preview}" */`);

    const styleRanges = node.styleRanges;
    if (styleRanges && styleRanges.length > 1) {
      // 複数スタイル範囲がある場合は最初のrangeから取得
      const range = styleRanges[0];
      const rangeStyles = getStyleRangeCSS(range, text);
      lines.push(...rangeStyles);
    } else {
      // 単一スタイル
      if (node.fontFamily) lines.push(`font-family: ${node.fontFamily};`);
      if (node.fontSize !== undefined) lines.push(`font-size: ${node.fontSize}px;`);
      if (node.fontStyle) {
        const isItalic = /italic/i.test(node.fontStyle);
        const isOblique = /oblique/i.test(node.fontStyle);
        lines.push(`font-style: ${isItalic ? "italic" : isOblique ? "oblique" : "normal"};`);
        lines.push(`font-weight: ${node.fontStyle};`);
      }
      const charSpacing = node.charSpacing ?? 0;
      lines.push(`letter-spacing: ${charSpacing / 1000}em;`);
    }
  });

  return lines.join("\n");
}

/**
 * メインコマンド: スタイルをコピー
 */
function copyFontStyle(selection) {
  try {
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
    } else if (firstItem instanceof Artboard || firstItem.children) {
      // アートボードまたはグループ
      const isArtboard = firstItem instanceof Artboard;
      nodeType = isArtboard ? "アートボード" : "グループ";
      const result = getGroupFontInfo(firstItem, nodeType);
      if (!result) {
        showToast(`${nodeType}内にテキストがありません`, "");
        return;
      }
      cssText = result;
    } else {
      showToast("テキストまたは図形を選択してください", "");
      return;
    }

    // CSS形式に変換してクリップボードにコピー
    clipboard.copyText(cssText);
    showToast(`${nodeType}のスタイルをコピーしました`, cssText);
  } catch (err) {
    showToast("エラーが発生しました", String(err));
  }
}

/**
 * フォント一覧パネル
 */
let panelContainer = null;
let currentDocumentRoot = null;
let currentSelection = null;
let expandedFonts = new Set(); // 展開中のフォント名を保持

function createPanelUI() {
  const panel = document.createElement("div");
  panel.innerHTML = `
    <style>
      .font-panel {
        padding: 12px;
        background: #2d2d2d;
        color: white;
        height: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
      }
      .panel-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 1px solid #444;
      }
      .panel-title {
        font-size: 14px;
        font-weight: bold;
        color: #4CAF50;
      }
      .refresh-btn {
        background: #444;
        border: none;
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 11px;
      }
      .refresh-btn:hover {
        background: #555;
      }
      .total-info {
        color: #888;
        font-size: 11px;
        margin-bottom: 8px;
      }
      .font-list-panel {
        overflow-y: auto;
        flex: 1;
      }
      .font-item-panel {
        padding: 8px 10px;
        cursor: pointer;
        border-radius: 4px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 2px;
      }
      .font-item-panel:hover {
        background: #3d3d3d;
      }
      .font-item-panel.expanded {
        background: #3d3d3d;
      }
      .font-name-panel {
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
      }
      .font-count-panel {
        color: #888;
        font-size: 11px;
        margin-left: 8px;
      }
      .text-list-panel {
        display: none;
        padding-left: 12px;
        margin-bottom: 8px;
      }
      .text-list-panel.expanded {
        display: block;
      }
      .text-item-panel {
        padding: 6px 8px;
        background: #1e1e1e;
        border-radius: 3px;
        margin-bottom: 4px;
        font-size: 11px;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: #aaa;
      }
      .text-item-panel:hover {
        background: #333;
        color: white;
      }
      .text-item-panel {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .text-weight-panel {
        color: #64B5F6;
        font-size: 10px;
        margin-left: 8px;
        flex-shrink: 0;
      }
      .text-preview-panel {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        min-width: 0;
      }
      .empty-message {
        color: #888;
        font-size: 12px;
        text-align: center;
        padding: 20px;
      }
      .expand-icon {
        color: #888;
        font-size: 10px;
        margin-right: 6px;
      }
      .weight-list-panel {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 8px;
        padding: 6px 8px;
        background: #252525;
        border-radius: 3px;
      }
      .weight-tag-panel {
        background: #3d3d3d;
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 10px;
        color: #64B5F6;
      }
    </style>
    <div class="font-panel">
      <div class="panel-header">
        <span class="panel-title">フォント一覧</span>
        <button class="refresh-btn" id="refreshBtn">更新</button>
      </div>
      <div class="total-info" id="totalInfo"></div>
      <div class="font-list-panel" id="fontListPanel"></div>
    </div>
  `;
  return panel;
}

function updatePanelContent() {
  if (!panelContainer || !currentDocumentRoot) return;

  const fontListEl = panelContainer.querySelector("#fontListPanel");
  const totalInfoEl = panelContainer.querySelector("#totalInfo");

  const fontUsage = collectFontUsage(currentDocumentRoot);

  if (fontUsage.size === 0) {
    fontListEl.innerHTML = '<div class="empty-message">テキストがありません</div>';
    totalInfoEl.textContent = "";
    return;
  }

  const sortedFonts = Array.from(fontUsage.entries()).sort((a, b) => b[1].items.length - a[1].items.length);
  const totalCount = Array.from(fontUsage.values()).reduce((sum, usage) => sum + usage.items.length, 0);

  totalInfoEl.textContent = `${sortedFonts.length}種類 / ${totalCount}箇所`;

  fontListEl.innerHTML = sortedFonts.map(([fontFamily, usage], fontIndex) => {
    const isExpanded = expandedFonts.has(fontFamily);
    const items = usage.items;
    const styles = Array.from(usage.styles).sort();

    // weight一覧
    const weightListHTML = `<div class="weight-list-panel">${styles.map(s => `<span class="weight-tag-panel">${s}</span>`).join("")}</div>`;

    const textItems = items.map((data, itemIndex) => {
      return `<div class="text-item-panel" data-font-index="${fontIndex}" data-item-index="${itemIndex}">
        <span class="text-preview-panel">"${data.text}"</span>
        <span class="text-weight-panel">${data.fontStyle}</span>
      </div>`;
    }).join("");

    return `
      <div class="font-group" data-font-index="${fontIndex}" data-font-family="${fontFamily}">
        <div class="font-item-panel${isExpanded ? ' expanded' : ''}" data-font-index="${fontIndex}" data-font-family="${fontFamily}">
          <span class="expand-icon">${isExpanded ? '▼' : '▶'}</span>
          <span class="font-name-panel">${fontFamily}</span>
          <span class="font-count-panel">${items.length}</span>
        </div>
        <div class="text-list-panel${isExpanded ? ' expanded' : ''}" data-font-index="${fontIndex}">
          ${weightListHTML}
          ${textItems}
        </div>
      </div>
    `;
  }).join("");

  // フォント項目クリックで展開/折りたたみ
  fontListEl.querySelectorAll(".font-item-panel").forEach(item => {
    item.addEventListener("click", (e) => {
      const fontIndex = item.dataset.fontIndex;
      const fontFamily = item.dataset.fontFamily;
      const textList = fontListEl.querySelector(`.text-list-panel[data-font-index="${fontIndex}"]`);
      const icon = item.querySelector(".expand-icon");

      const isExpanded = textList.classList.contains("expanded");
      textList.classList.toggle("expanded");
      item.classList.toggle("expanded");
      icon.textContent = isExpanded ? "▶" : "▼";

      // 展開状態を保存
      if (isExpanded) {
        expandedFonts.delete(fontFamily);
      } else {
        expandedFonts.add(fontFamily);
      }
    });
  });

  // テキスト項目クリックでフォーカス
  fontListEl.querySelectorAll(".text-item-panel").forEach(textItem => {
    textItem.addEventListener("click", (e) => {
      e.stopPropagation();
      const fontIndex = parseInt(textItem.dataset.fontIndex);
      const itemIndex = parseInt(textItem.dataset.itemIndex);
      const targetNode = sortedFonts[fontIndex][1].items[itemIndex].node;

      // 選択とスクロールを editDocument 内で実行
      application.editDocument({ editLabel: "Select text" }, () => {
        if (currentSelection) {
          currentSelection.items = [targetNode];
        }

        // globalBounds を使ってスクロール
        const bounds = targetNode.globalBounds;
        if (bounds) {
          // 大きめの領域でズームを弱く
          const padding = 1000;
          viewport.zoomToRect(
            bounds.x - padding,
            bounds.y - padding,
            bounds.width + padding * 2,
            bounds.height + padding * 2
          );
        }
      });
    });
  });
}

function showPanel(event) {
  // event.node の中身をクリア
  event.node.innerHTML = "";

  panelContainer = document.createElement("div");
  panelContainer.appendChild(createPanelUI());

  panelContainer.querySelector("#refreshBtn").addEventListener("click", () => {
    updatePanelContent();
  });

  event.node.appendChild(panelContainer);
}

function hidePanel(event) {
  panelContainer = null;
}

function updatePanel(selection, documentRoot) {
  currentSelection = selection;
  currentDocumentRoot = documentRoot;
  updatePanelContent();
}

module.exports = {
  commands: {
    copyFontStyle: copyFontStyle
  },
  panels: {
    fontListPanel: {
      show: showPanel,
      hide: hidePanel,
      update: updatePanel
    }
  }
};
