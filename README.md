<div align="center">

# Antigravity IDE — Custom Video Background

**Bring your own looping MP4, WebM, or MOV video wallpaper directly into Antigravity IDE** — with translucent editor & sidebar surfaces, crisp opaque menus, and 100% local storage.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-0078D4?style=for-the-badge)](#requirements)
[![Privacy](https://img.shields.io/badge/Storage-100%25%20Local-6366F1?style=for-the-badge)](#privacy--safety)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Features

- **🎬 Custom Video Wallpaper** — Upload any `.mp4` (H.264), `.webm`, `.mov`, `.ogg`, or `.mkv` file via the file picker or **drag & drop**.
- **🔒 100% Local & Private** — Videos are stored locally in the IDE's **IndexedDB** and streamed via `blob:` URLs. Nothing is ever uploaded or sent over the network.
- **🪟 Translucent UI, Crisp Readability** — Editor, sidebar, terminal, and panels become smoothly translucent while dropdown menus (`File`, `Edit`, `View`, etc.), command palette, tooltips, and autocomplete popups stay **solid & opaque**.
- **🎛️ Live Controls**
  - **On / Off** toggle to instantly restore the stock IDE look.
  - **Pause / Play** & auto-pause when the IDE window is hidden or minimized.
  - **Intensity** slider (`15% – 100%`) to dial in video visibility.
  - **Translucent UI** toggle and **Light / Dark** theme adaptation.
- **🛡️ Safe Patching & Checksums** — Automatically backs up `workbench.html` and `product.json` and updates the SHA-256 checksum cleanly.

---

## 📋 Requirements

- **Antigravity IDE** installed on Windows, macOS, or Linux.
- **[Node.js](https://nodejs.org/) 18+** *(only required to run the installer/uninstaller script)*.

---

## 🚀 Installation

### 1. Clone the repository

```bash
git clone https://github.com/nhutkhoi24/Antigravity-theme-custom.git
cd Antigravity-theme-custom
```

### 2. *(Optional)* Dry-run verification

Checks the detected IDE path, `workbench.html` patch, and SHA-256 checksum without modifying any files:

```bash
node manage-theme.cjs verify
```

### 3. Install into Antigravity IDE

```bash
node manage-theme.cjs install
```

> **Custom install location?** Pass the path as an argument or set `ANTIGRAVITY_IDE_PATH`:
> ```bash
> node manage-theme.cjs install "C:\Path\To\Antigravity IDE"
> ```

### 4. Restart Antigravity IDE

Restart the IDE (or run **`Developer: Reload Window`** from the Command Palette).

---

## 🎮 Usage

1. Click **Video BG** in the top-right titlebar (next to the layout controls) or press **`Ctrl+Alt+W`** (`Cmd+Option+W` on macOS).
2. Click **Upload Video** or **drag & drop** a video file into the panel.
3. Adjust **Intensity**, **Pause / Play**, **Translucent UI**, or **On / Off** anytime.

> [!TIP]
> For the smoothest playback and lowest CPU/GPU usage in Electron, **MP4 (H.264)** or **WebM (VP9 / VP8)** videos work best.

---

## 🛠️ CLI Reference

| Command | Description |
| :--- | :--- |
| `node manage-theme.cjs status` | Check Antigravity IDE version, path, and install status |
| `node manage-theme.cjs verify` | Dry-run patch & SHA-256 checksum verification (no changes made) |
| `node manage-theme.cjs install` | Install script and back up `workbench.html` & `product.json` |
| `node manage-theme.cjs uninstall` | Restore original Antigravity IDE files and remove backups |

---

## 🔐 Privacy & Safety

- **Zero network requests:** All media (`blob:`) and preferences (`localStorage`) stay strictly on your machine.
- **Reversible:** `install` creates `.custom-theme.backup` copies of `workbench.html` and `product.json` before patching.
- **Clean uninstall:** Running `uninstall` (or `restore`) puts the original files back and deletes the injected script.

---

## 🧹 Uninstall

```bash
node manage-theme.cjs uninstall
```

Restart Antigravity IDE to return to the stock appearance.

---

<div align="center">

Made by [@nhutkhoi24](https://github.com/nhutkhoi24) · Licensed under the [MIT License](LICENSE)

</div>
