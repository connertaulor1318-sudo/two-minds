#!/usr/bin/env node
// Renders the Two Minds brand SVGs into every PNG and ICO that the app uses.
// Usage: npm install --no-save --package-lock=false @resvg/resvg-js && node scripts/build-branding.mjs
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BRAND = path.join(ROOT, 'assets', 'branding');
const read = (name) => fs.readFileSync(path.join(BRAND, name), 'utf8');

const master = read('icon-master.svg');
const foreground = read('icon-foreground.svg');
const background = read('icon-background.svg');
const monochrome = read('icon-monochrome.svg');

function withClip(svg, radius) {
  const clip = `<clipPath id="brandClip"><rect width="1024" height="1024" rx="${radius}" ry="${radius}"/></clipPath>`;
  const defsEnd = svg.indexOf('</defs>');
  const svgEnd = svg.lastIndexOf('</svg>');
  if (defsEnd < 0 || svgEnd < 0) throw new Error('SVG has no defs or end tag');
  const inner = svg.slice(defsEnd + 7, svgEnd);
  return `${svg.slice(0, defsEnd)}${clip}\n  </defs>\n  <g clip-path="url(#brandClip)">${inner}</g>\n</svg>`;
}

const rounded = withClip(master, 230);
const circle = withClip(master, 512);

function render(svg, size) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    font: { loadSystemFonts: false },
  });
  return resvg.render().asPng();
}

function write(file, data) {
  const full = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, data);
}

function writePng(file, svg, size) {
  write(file, render(svg, size));
}

function buildIco(sizes) {
  const pngs = sizes.map((size) => ({ size, data: render(master, size) }));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = Buffer.alloc(16 * pngs.length);
  let offset = 6 + entries.length;
  pngs.forEach(({ size, data }, index) => {
    const base = index * 16;
    entries.writeUInt8(size >= 256 ? 0 : size, base);
    entries.writeUInt8(size >= 256 ? 0 : size, base + 1);
    entries.writeUInt8(0, base + 2);
    entries.writeUInt8(0, base + 3);
    entries.writeUInt16LE(1, base + 4);
    entries.writeUInt16LE(32, base + 6);
    entries.writeUInt32LE(data.length, base + 8);
    entries.writeUInt32LE(offset, base + 12);
    offset += data.length;
  });
  return Buffer.concat([header, entries, ...pngs.map((p) => p.data)]);
}

// Root assets used by Expo, Android, the web favicon and Electron.
writePng('assets/icon.png', master, 1024);
writePng('assets/icon-rounded.png', rounded, 512);
writePng('assets/icon-foreground.png', foreground, 1024);
writePng('assets/icon-background.png', background, 1024);
writePng('assets/icon-monochrome.png', monochrome, 1024);
writePng('assets/favicon.png', master, 64);
write('assets/icon.ico', buildIco([16, 24, 32, 48, 64, 128, 256]));
for (const name of ['icon-master', 'icon-foreground', 'icon-background', 'icon-monochrome']) {
  const target = name === 'icon-master' ? 'icon.svg' : `${name}.svg`;
  write(`assets/${target}`, fs.readFileSync(path.join(BRAND, `${name}.svg`)));
}
fs.rmSync(path.join(ROOT, 'assets', 'icon.jpg'), { force: true });
fs.rmSync(path.join(ROOT, 'assets', 'icon-background.jpg'), { force: true });

// Editable export set kept next to the source art.
for (const size of [16, 24, 32, 48, 64, 128, 256, 512, 1024]) {
  writePng(`assets/branding/exports/png/icon-${size}.png`, master, size);
  writePng(`assets/branding/exports/png/icon-foreground-${size}.png`, foreground, size);
}
writePng('assets/branding/exports/png/icon-background-1024.png', background, 1024);
writePng('assets/branding/exports/png/icon-monochrome-1024.png', monochrome, 1024);
writePng('assets/branding/exports/web/icon-512.png', master, 512);
writePng('assets/branding/exports/web/icon-1024.png', master, 1024);
write('assets/branding/exports/windows/icon.ico', buildIco([16, 24, 32, 48, 64, 128, 256]));

const mipmaps = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(mipmaps)) {
  writePng(`assets/branding/exports/android/mipmap-${density}/ic_launcher.png`, rounded, size);
  writePng(`assets/branding/exports/android/mipmap-${density}/ic_launcher_round.png`, circle, size);
}
console.log('Branding exports built.');
