#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const START_TAG = '<!-- ascii-wallpapers-ide:start -->';
const END_TAG = '<!-- ascii-wallpapers-ide:end -->';
const CHECKSUM_KEY = 'vs/code/electron-browser/workbench/workbench.html';
const JS_FILES = ['ascii-wallpapers-ide.js'];
const OBSOLETE_FILES = ['wallpaper-scenes.js'];

function sha256Base64(buf) {
  return crypto.createHash('sha256').update(buf).digest('base64').replace(/=+$/, '');
}

function candidateRoots(customPath) {
  const list = [];
  if (customPath) list.push(customPath);
  if (process.env.ANTIGRAVITY_IDE_PATH) list.push(process.env.ANTIGRAVITY_IDE_PATH);
  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) list.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Antigravity IDE'));
    if (process.env.ProgramFiles) list.push(path.join(process.env.ProgramFiles, 'Antigravity IDE'));
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Antigravity IDE.app');
  } else {
    list.push('/opt/Antigravity IDE', '/usr/share/antigravity-ide');
  }
  return list;
}

function resolveAppDir(customPath) {
  for (const base of candidateRoots(customPath)) {
    const candidates = [
      base,
      path.join(base, 'resources', 'app'),
      path.join(base, 'Contents', 'Resources', 'app')
    ];
    for (const dir of candidates) {
      const pkg = path.join(dir, 'package.json');
      const wb = path.join(dir, 'out', 'vs', 'code', 'electron-browser', 'workbench', 'workbench.html');
      if (fs.existsSync(pkg) && fs.existsSync(wb)) {
        return dir;
      }
    }
  }
  return null;
}

function loadInfo(appDir) {
  const pkg = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
  const productPath = path.join(appDir, 'product.json');
  const product = fs.existsSync(productPath) ? JSON.parse(fs.readFileSync(productPath, 'utf8')) : null;
  const wbDir = path.join(appDir, 'out', 'vs', 'code', 'electron-browser', 'workbench');
  const wbPath = path.join(wbDir, 'workbench.html');
  const wbHtml = fs.readFileSync(wbPath, 'utf8');
  const installed = wbHtml.includes(START_TAG);
  return { appDir, pkg, product, productPath, wbDir, wbPath, wbHtml, installed };
}

function patchHtml(html) {
  if (html.includes(START_TAG)) {
    const re = new RegExp(`\\r?\\n?\\s*${START_TAG}[\\s\\S]*?${END_TAG}`, 'g');
    html = html.replace(re, '');
  }
  const snippet = [
    '',
    `\t${START_TAG}`,
    `\t<script src="./ascii-wallpapers-ide.js"></script>`,
    `\t${END_TAG}`
  ].join('\n');
  if (!/<\/body>/i.test(html)) {
    throw new Error('Could not find </body> in workbench.html');
  }
  return html.replace(/<\/body>/i, snippet + '\n</body>');
}

function stripHtml(html) {
  const re = new RegExp(`\\r?\\n?\\t*${START_TAG}[\\s\\S]*?${END_TAG}`, 'g');
  return html.replace(re, '');
}

function updateProductChecksum(productPath, newHtmlBuf) {
  if (!fs.existsSync(productPath)) return false;
  const raw = fs.readFileSync(productPath, 'utf8');
  const product = JSON.parse(raw);
  if (!product.checksums || !(CHECKSUM_KEY in product.checksums)) return false;
  product.checksums[CHECKSUM_KEY] = sha256Base64(newHtmlBuf);
  fs.writeFileSync(productPath, JSON.stringify(product, null, '\t') + '\n', 'utf8');
  return true;
}

function main() {
  const action = (process.argv[2] || 'status').toLowerCase();
  const customPath = process.argv[3];
  const appDir = resolveAppDir(customPath);
  if (!appDir) {
    console.error('Antigravity IDE was not found. Pass its path as an argument or set ANTIGRAVITY_IDE_PATH.');
    process.exit(1);
  }

  const info = loadInfo(appDir);
  const ver = info.pkg.version || 'unknown';
  const name = info.pkg.name || 'Antigravity IDE';

  if (action === 'status') {
    console.log(`${name} ${ver}: ${info.installed ? 'wallpapers installed' : 'wallpapers not installed'}.`);
    console.log(`Path: ${appDir}`);
    return;
  }

  if (action === 'verify') {
    for (const f of JS_FILES) {
      const p = path.join(__dirname, f);
      if (!fs.existsSync(p)) throw new Error(`Missing ${f} in ${__dirname}`);
    }
    const patched = patchHtml(info.wbHtml);
    const hash = sha256Base64(Buffer.from(patched, 'utf8'));
    console.log(`${name} ${ver}: verified workbench.html patch and SHA-256 checksum (${hash}). No files changed.`);
    return;
  }

  if (action === 'install') {
    const wbBackup = info.wbPath + '.ascii-wallpapers.backup';
    const prodBackup = info.productPath + '.ascii-wallpapers.backup';

    if (!info.installed) {
      if (!fs.existsSync(wbBackup)) fs.copyFileSync(info.wbPath, wbBackup);
      if (fs.existsSync(info.productPath) && !fs.existsSync(prodBackup)) {
        fs.copyFileSync(info.productPath, prodBackup);
      }
    }

    for (const f of JS_FILES) {
      fs.copyFileSync(path.join(__dirname, f), path.join(info.wbDir, f));
    }
    for (const f of OBSOLETE_FILES) {
      const oldPath = path.join(info.wbDir, f);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    const cleanHtml = info.installed ? stripHtml(info.wbHtml) : info.wbHtml;
    const patched = patchHtml(cleanHtml);
    const buf = Buffer.from(patched, 'utf8');
    fs.writeFileSync(info.wbPath, buf);
    const checksumUpdated = updateProductChecksum(info.productPath, buf);

    console.log(`Installed Video Background for ${name} ${ver}.`);
    if (checksumUpdated) console.log('Updated product.json checksum.');
    console.log('Restart Antigravity IDE and click "Video BG" in the top-right (or press Ctrl+Alt+W) to open settings.');
    return;
  }

  if (action === 'uninstall' || action === 'restore') {
    const wbBackup = info.wbPath + '.ascii-wallpapers.backup';
    const prodBackup = info.productPath + '.ascii-wallpapers.backup';

    if (fs.existsSync(wbBackup)) {
      fs.copyFileSync(wbBackup, info.wbPath);
      fs.unlinkSync(wbBackup);
    } else if (info.installed) {
      const restored = stripHtml(info.wbHtml);
      const buf = Buffer.from(restored, 'utf8');
      fs.writeFileSync(info.wbPath, buf);
      updateProductChecksum(info.productPath, buf);
    }

    if (fs.existsSync(prodBackup)) {
      fs.copyFileSync(prodBackup, info.productPath);
      fs.unlinkSync(prodBackup);
    }

    for (const f of JS_FILES) {
      const target = path.join(info.wbDir, f);
      if (fs.existsSync(target)) fs.unlinkSync(target);
    }

    console.log(`Restored ${name} ${ver} to its original state. Restart Antigravity IDE.`);
    return;
  }

  console.error(`Unknown action: ${action}. Use status, verify, install, or uninstall.`);
  process.exit(1);
}

main();
