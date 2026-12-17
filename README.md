# Photoshop MCP for Antigravity

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Adobe Photoshop](https://img.shields.io/badge/Adobe%20Photoshop-CC%202018--2025%2B-31A8FF.svg)](https://www.adobe.com/products/photoshop.html)
[![Node.js Version](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![Model Context Protocol](https://img.shields.io/badge/Protocol-MCP-blue.svg)](https://modelcontextprotocol.io/)

A lightweight, zero-extension **Model Context Protocol (MCP)** integration that connects **Google Antigravity** (and compatible MCP clients such as Claude Desktop and Cursor) directly to **Adobe Photoshop (CC 2018 through CC 2025+ / 2027)** on Windows 10/11 via native Windows COM ExtendScript automation.

It enables AI assistants to inspect active PSD documents, list recursive layer trees, create vertical/horizontal canvases, add styled text layers with Hindi/Devanagari & English fonts, transform/reposition layers, apply layer effects via ExtendScript, save PSDs, and export PNG/JPEG thumbnails directly from natural language.

---

## 📖 Table of Contents
- [What is it & Why Use It?](#-what-is-it--why-use-it)
- [How It Works (Architecture)](#-how-it-works-architecture)
- [Key Features & Reliability](#-key-features--reliability)
- [Supported Tools (10 Operations)](#-supported-tools-10-operations)
- [Prerequisites](#-prerequisites)
- [Step-by-Step Setup Guide](#-step-by-step-setup-guide)
  - [Step 1: Clone the Repository](#step-1-clone-the-repository)
  - [Step 2: Install Node Dependencies](#step-2-install-node-dependencies)
  - [Step 3: Launch Adobe Photoshop](#step-3-launch-adobe-photoshop)
  - [Step 4: Configure Google Antigravity](#step-4-configure-google-antigravity)
- [Verification & Diagnostics](#-verification--diagnostics)
- [Prompt Examples for Antigravity](#-prompt-examples-for-antigravity)
- [Project Structure](#-project-structure)
- [Troubleshooting & FAQ](#-troubleshooting--faq)
- [License](#-license)

---

## 💡 What is it & Why Use It?

- Unlike CEP panel bridges that require enabling `PlayerDebugMode` registry keys and deploying unsigned extensions, **Photoshop MCP** connects directly to the active Adobe Photoshop desktop instance over Windows COM (`Photoshop.Application`).
- Ask Antigravity to inspect open PSD files, design YouTube/Instagram Reels thumbnails around your cutout layers, add styled typography, move or resize layers cleanly, and export final assets in seconds.
- Includes full **UTF-8 with BOM** JSX execution and an **ES3-safe JSON serializer**, ensuring Hindi/Devanagari, emojis, quotes, and complex nested document info return cleanly from Photoshop's ExtendScript engine.

---

## 🏗️ How It Works (Architecture)

Adobe Photoshop exposes its ExtendScript automation runtime on Windows via COM (`DoJavaScriptFile`). Modern MCP clients communicate using JSON-RPC 2.0 over `stdio`. This repository bridges both cleanly:

```text
┌───────────────────────────────────────┐
│     Google Antigravity / MCP Client   │
└───────────────────┬───────────────────┘
                    │  (stdio JSON-RPC 2.0)
                    ▼
┌───────────────────────────────────────┐
│       Node.js MCP Server Process      │
│         (mcp-server/index.js)         │
│  - Tool schemas & JSON-RPC handlers   │
└───────────────────┬───────────────────┘
                    │  (Temp UTF-8 BOM .jsx via PowerShell COM)
                    ▼
┌───────────────────────────────────────┐
│       Windows COM Automation Bridge   │
│      (Photoshop.Application COM)      │
└───────────────────┬───────────────────┘
                    │  (app.activeDocument / DoJavaScriptFile)
                    ▼
┌───────────────────────────────────────┐
│       Adobe Photoshop Desktop         │
│    Layers, Text, FX, Save & Export    │
└───────────────────────────────────────┘
```

1. **Node.js MCP Server (`mcp-server/index.js`)**: Launched automatically by Google Antigravity over `stdio`.
2. **COM ExtendScript Bridge (`mcp-server/bridge.js`)**: Wraps each action in an error-safe ExtendScript function with an ES3 JSON polyfill (`__toJson`), writes a UTF-8 BOM `.jsx` file, and invokes `$ps.DoJavaScriptFile(...)` on the running Photoshop instance (with `DialogModes.NO` so modals never block automation).
3. **Clean Cleanup & Timeout Guard**: Automatically cleans up temporary `.jsx`/`.ps1` files after each call and enforces a 60s execution timeout.

---

## 🛡️ Key Features & Reliability

- **No CEP Registry Tweaks Required**: Works out of the box with Adobe Photoshop CC 2018 through CC 2025+ / 2027 on Windows 10/11.
- **Unicode & Devanagari Safe**: UTF-8 BOM `.jsx` transport preserves Hindi, English, and special typographic symbols without encoding corruption.
- **ES3 JSON Serializer**: Built-in ExtendScript `__toJson` helper prevents `[object Object]` serialization bugs across older ExtendScript runtimes.
- **Non-Modal Execution**: Temporarily sets `app.displayDialogs = DialogModes.NO` and restores your original dialog setting cleanly in a `finally` block.

---

## ⚡ Supported Tools (10 Operations)

| Category | Available Tools | Description |
|---|---|---|
| **System & Diagnostics** | `ps_ping`, `ps_health_check` | Verify live Photoshop connection, version, and open documents |
| **Document Inspection** | `get_document_info`, `list_layers` | Inspect active PSD dimensions, mode, and recursive layer hierarchy/bounds |
| **Creation & Typography** | `create_document`, `add_text_layer` | Create new PSD canvases and add styled text layers with PostScript fonts |
| **Layout & Transform** | `set_layer_transform` | Translate (`dx`/`dy`), scale, toggle visibility, or adjust layer opacity |
| **Save & Export** | `export_document`, `save_document` | Export PNG/JPEG thumbnails via Save For Web and save/Save-As PSDs |
| **Custom Automation** | `execute_extendscript` | Run full Photoshop ExtendScript (`.jsx`) & ActionManager scripts directly |

---

## 📋 Prerequisites

- **Operating System**: Windows 10 or 11 (64-bit)
- **Adobe Photoshop**: CC 2018, CC 2019, CC 2020, CC 2021, CC 2022, CC 2023, CC 2024, or CC 2025+ / 2027
- **Node.js**: Node.js 18.x or later installed
- **PowerShell**: Windows PowerShell 5.1+ (built into Windows 10/11)
- **MCP Client**: Google Antigravity, Claude Desktop, or Cursor

---

## 🚀 Step-by-Step Setup Guide

### Step 1: Clone the Repository
Open PowerShell or Command Prompt:
```powershell
git clone https://github.com/okaybhargav/Photoshop-MCP-for-Antigravity.git "C:\MCP\Photoshop MCP"
cd "C:\MCP\Photoshop MCP"
```

### Step 2: Install Node Dependencies
```powershell
npm install
```

### Step 3: Launch Adobe Photoshop
1. Open **Adobe Photoshop** on Windows.
2. Open an existing PSD/image or create a new document (optional—`create_document` and `ps_ping` also work with no documents open).

### Step 4: Configure Google Antigravity
Open your Antigravity MCP configuration file:
- File path: `C:\Users\<YourUsername>\.gemini\config\mcp_config.json`

Add the `photoshop` server to your `mcpServers` block:

```json
{
  "mcpServers": {
    "photoshop": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": [
        "C:\\MCP\\Photoshop MCP\\mcp-server\\index.js"
      ]
    }
  }
}
```
*(Adjust the `command` and `args` path if you cloned the repository to a different folder or use `node` on `PATH`.)*

Restart Antigravity or reload MCP servers so the `photoshop` toolset is discovered.

---

## 🔍 Verification & Diagnostics

Run the included PowerShell diagnostic script to check Node.js, installed dependencies, Antigravity `mcp_config.json`, and live Photoshop COM connectivity:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\diagnose.ps1
```

---

## 💬 Prompt Examples for Antigravity

- *"Check if Photoshop is connected and inspect all layers in the currently open PSD."*
- *"Create a 1080x1920 Reels thumbnail inside the active PSD around `Layer 0` with yellow highlighted typography."*
- *"Add a text layer with font `Baloo2-ExtraBold` and export the finished design as PNG."*
- *"Shift the subject cutout layer cleanly to `x = 0`, add a warm radial backlight behind it, and save the PSD."*

---

## 📁 Project Structure

```text
Photoshop-MCP-for-Antigravity/
├── mcp-server/
│   ├── index.js                  # MCP stdio server entry point
│   ├── bridge.js                 # Windows COM + UTF-8 BOM ExtendScript bridge
│   └── tools.js                  # 10 MCP tool definitions, JSON schemas & handlers
├── scripts/
│   └── diagnose.ps1              # Diagnostics & live Photoshop COM connection check
├── .gitignore
├── LICENSE                       # MIT License
├── package.json
└── README.md
```

---

## ❓ Troubleshooting & FAQ

- **Error: `No active document in Photoshop`**: Open or create a document in Adobe Photoshop first, or call `create_document`.
- **Error: COM connection fails or opens a blank instance**: Launch Adobe Photoshop normally once (not as Administrator if Antigravity runs as standard user—Windows UIPI blocks COM across mismatched elevation levels).
- **Font not found when adding text**: Use the exact **PostScript font name** (e.g., `Baloo2-ExtraBold`, `Arial-BoldMT`).

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
