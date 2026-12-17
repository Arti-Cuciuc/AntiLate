// Asset generation only; this script is not needed by the app or EAS Build.
// Use an installed sharp module, or point ANTILATE_SHARP_MODULE at one.
const fs = require('node:fs/promises');
const path = require('node:path');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const sharp = require(process.env.ANTILATE_SHARP_MODULE || 'sharp');

const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'assets');
const source = path.join(root, 'design/icon/antilate-route.svg');
const website = path.join(root, 'website/public');

async function main() {
  const svg = await fs.readFile(source);
  const doc = new DOMParser().parseFromString(svg.toString(), 'image/svg+xml');
  const rect = doc.getElementById('background');
  const background = rect.getAttribute('fill');
  const icon = await sharp(svg).flatten({ background }).png().toBuffer();
  const favicon = await sharp(icon).resize(48).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-icon.png'), icon);
  await fs.writeFile(path.join(assets, 'antilate-favicon.png'), favicon);
  if (await fs.stat(website).then(dir => dir.isDirectory(), () => false)) {
    await fs.writeFile(path.join(website, 'app-icon.png'), icon);
    await fs.writeFile(path.join(website, 'favicon.png'), favicon);
  }

  // Outermost point: (hypot(264, 256) + 80) * 0.68 < 1024 * 33/108.
  rect.parentNode.removeChild(rect);
  doc.getElementById('route').setAttribute('transform', 'translate(512 512) scale(.68) translate(-512 -512)');
  const layer = Buffer.from(new XMLSerializer().serializeToString(doc));
  const foreground = await sharp(layer).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-adaptive-foreground.png'), foreground);
  const monochrome = await sharp(foreground).linear([0,0,0,1], [255,255,255,0]).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-monochrome.png'), monochrome);
  await sharp(monochrome).flatten({ background }).resize(512).png()
    .toFile(path.join(root, 'design/icon/antilate-monochrome-preview.png'));

  // Preview Android's final circular mask after clipping the outer 18/108.
  const clipped = await sharp(foreground).extract({ left: 171, top: 171, width: 682, height: 682 }).resize(512, 512).flatten({ background }).png().toBuffer();
  const circle = Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256" fill="white"/></svg>');
  await sharp(clipped).ensureAlpha().composite([{ input: circle, blend: 'dest-in' }]).png()
    .toFile(path.join(root, 'design/icon/antilate-android-preview.png'));
  console.log('Generated launcher, adaptive, monochrome and favicon assets from antilate-route.svg');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
