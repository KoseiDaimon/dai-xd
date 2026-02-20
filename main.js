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
 * 図形ノードからスタイル情報をJSONオブジェクトで取得
 */
function getShapeStyleJSON(node) {
  const obj = { source: "Adobe XD" };

  obj.name = node.name || null;
  obj.type = node instanceof Rectangle ? "rectangle"
           : node instanceof Ellipse   ? "ellipse"
           : "path";

  // background
  if (node.fillEnabled !== false && node.fill) {
    const fillCSS = fillToCSS(node.fill);
    if (fillCSS) obj.background = fillCSS;
  }

  // border
  if (node.strokeEnabled !== false && node.stroke && node.strokeWidth) {
    const strokeCSS = colorToCSS(node.stroke);
    if (strokeCSS) {
      obj.border = { width: node.strokeWidth, color: strokeCSS };
    }
  }

  // border-radius
  if (node.cornerRadii) {
    const { topLeft, topRight, bottomRight, bottomLeft } = node.cornerRadii;
    if (topLeft === topRight && topRight === bottomRight && bottomRight === bottomLeft) {
      if (topLeft > 0) obj.borderRadius = topLeft;
    } else {
      obj.borderRadius = { topLeft, topRight, bottomRight, bottomLeft };
    }
  } else if (node.cornerRadius !== undefined && node.cornerRadius > 0) {
    obj.borderRadius = node.cornerRadius;
  }

  // opacity
  if (node.opacity !== undefined && node.opacity < 1) {
    obj.opacity = node.opacity;
  }

  // box-shadow
  if (node.shadow && node.shadow.visible !== false) {
    const { x, y, blur, color } = node.shadow;
    obj.boxShadow = { x, y, blur, color: colorToCSS(color) };
  }

  // blur
  if (node.blur && node.blur.visible !== false) {
    obj.blur = {
      type: node.blur.isBackgroundEffect ? "backdrop" : "object",
      amount: node.blur.blurAmount
    };
  }

  // blend-mode
  if (node.blendMode && node.blendMode !== "PASS_THROUGH" && node.blendMode !== "NORMAL") {
    const blendCSS = blendModeToCSS(node.blendMode);
    if (blendCSS !== "normal") obj.blendMode = blendCSS;
  }

  return obj;
}

/**
 * スタイル範囲からJSONオブジェクトを取得
 */
function getStyleRangeJSON(range, rangeText) {
  const obj = {};

  if (rangeText !== undefined) obj.text = rangeText;
  if (range.fontFamily) obj.fontFamily = range.fontFamily;
  if (range.fontSize !== undefined) obj.fontSize = range.fontSize;

  if (range.fontStyle) {
    const isItalic  = /italic/i.test(range.fontStyle);
    const isOblique = /oblique/i.test(range.fontStyle);
    obj.fontStyle  = isItalic ? "italic" : isOblique ? "oblique" : "normal";
    obj.fontWeight = range.fontStyle;
  }

  const charSpacing = range.charSpacing ?? 0;
  obj.letterSpacing = `${charSpacing / 1000}em`;

  if (range.fill && range.fill.color) {
    const colorCSS = colorToCSS(range.fill.color);
    if (colorCSS) obj.color = colorCSS;
  }

  return obj;
}

/**
 * テキストノードからスタイル情報をJSONオブジェクトで取得
 */
function getTextStyleJSON(textNode) {
  const obj = { source: "Adobe XD", type: "text", name: textNode.name || null, content: textNode.text };
  const fullText = textNode.text;
  const styleRanges = textNode.styleRanges;

  if (styleRanges && styleRanges.length > 1) {
    // 複数スタイル範囲
    let charIndex = 0;
    obj.styleRanges = styleRanges.map(range => {
      const rangeText = fullText.substring(charIndex, charIndex + range.length);
      charIndex += range.length;
      return getStyleRangeJSON(range, rangeText);
    });
  } else {
    // 単一スタイル
    if (textNode.fontFamily) obj.fontFamily = textNode.fontFamily;
    if (textNode.fontSize !== undefined) obj.fontSize = textNode.fontSize;

    if (textNode.fontStyle) {
      const isItalic  = /italic/i.test(textNode.fontStyle);
      const isOblique = /oblique/i.test(textNode.fontStyle);
      obj.fontStyle  = isItalic ? "italic" : isOblique ? "oblique" : "normal";
      obj.fontWeight = textNode.fontStyle;
    }

    const charSpacing = textNode.charSpacing ?? 0;
    obj.letterSpacing = `${charSpacing / 1000}em`;

    // 単一スタイルの色
    if (textNode.fill) {
      const colorCSS = fillToCSS(textNode.fill);
      if (colorCSS) obj.color = colorCSS;
    }
  }

  // opacity
  if (textNode.opacity !== undefined && textNode.opacity < 1) {
    obj.opacity = textNode.opacity;
  }

  // line-height
  const isSingleLine = !fullText.includes("\n");
  if (isSingleLine && textNode.localBounds) {
    obj.lineHeight = Math.round(textNode.localBounds.height);
  } else {
    obj.lineHeight = textNode.lineSpacing || 0;
  }

  // text-shadow
  if (textNode.shadow && textNode.shadow.visible !== false) {
    const { x, y, blur, color } = textNode.shadow;
    obj.textShadow = { x, y, blur, color: colorToCSS(color) };
  }

  return obj;
}

/**
 * 図形ノード（Rectangle, Ellipse, Path）かどうかをチェック
 */
function isShapeNode(node) {
  return node instanceof Rectangle || node instanceof Ellipse || node instanceof Path;
}

/**
 * グループ/アートボード内のすべてのテキストノードのフォント情報をJSONオブジェクトで取得
 */
function getGroupFontJSON(groupNode, type) {
  const textNodes = getAllTextNodes(groupNode);

  if (textNodes.length === 0) {
    return null;
  }

  return {
    source: "Adobe XD",
    type: type,
    name: groupNode.name || null,
    texts: textNodes.map(node => getTextStyleJSON(node))
  };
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

    let jsonObj = null;
    let nodeType = "";

    if (firstItem instanceof Text) {
      jsonObj   = getTextStyleJSON(firstItem);
      nodeType  = "テキスト";
    } else if (isShapeNode(firstItem)) {
      jsonObj   = getShapeStyleJSON(firstItem);
      nodeType  = firstItem instanceof Rectangle ? "長方形"
                : firstItem instanceof Ellipse   ? "楕円" : "パス";
    } else if (firstItem instanceof Artboard || firstItem.children) {
      const isArtboard = firstItem instanceof Artboard;
      nodeType  = isArtboard ? "アートボード" : "グループ";
      jsonObj   = getGroupFontJSON(firstItem, nodeType);
      if (!jsonObj) {
        showToast(`${nodeType}内にテキストがありません`, "");
        return;
      }
    } else {
      showToast("テキストまたは図形を選択してください", "");
      return;
    }

    const jsonText = JSON.stringify(jsonObj, null, 2);
    clipboard.copyText(jsonText);
    showToast(`${nodeType}のスタイルをコピーしました`, jsonText);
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
