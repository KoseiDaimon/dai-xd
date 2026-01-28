# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Adobe XD plugin that copies style information from selected objects (text, rectangles, ellipses, paths) to clipboard in CSS format.

## Development

No build step required. Edit `main.js` directly.

**Reload plugin after changes:**
1. In XD: プラグイン → 開発版 → 開発フォルダーを表示
2. Make changes to files
3. Restart XD or use プラグイン → 開発版 → プラグインを再読み込み

## Architecture

Single-file plugin (`main.js`) with these responsibilities:

- **scenegraph imports**: `Text`, `Rectangle`, `Ellipse`, `Path`, `Color`, `LinearGradient`, `RadialGradient`
- **Color conversion**: `colorToCSS()` outputs HEX (#RRGGBB) for opaque colors, rgba() for transparent
- **Gradient conversion**: `gradientToCSS()` handles LinearGradient and RadialGradient to CSS
- **Style extraction**: `getTextStyleCSS()` for text nodes, `getRectangleStyleCSS()` for shape nodes
- **Entry point**: `copyFontStyle()` detects node type and dispatches to appropriate handler

## XD Plugin APIs Used

- `require("scenegraph")` - Node types and fill classes
- `require("clipboard")` - `clipboard.copyText()` for clipboard access
- `selection.items` - Array of selected nodes
- Node properties: `fill`, `stroke`, `strokeWidth`, `shadow`, `blur`, `opacity`, `blendMode`, `cornerRadii`

## Key Files

- `manifest.json` - Plugin metadata, keyboard shortcut (Ctrl/Cmd+Shift+C), menu label "Copy Style", min XD version (21.0)
- `main.js` - All plugin logic
