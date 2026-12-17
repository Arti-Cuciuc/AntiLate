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
  // Optical correction: the two lower nodes and filled left node pull the A down and left.
  const route = doc.getElementById('route');
  const render = (scale) => {
    route.setAttribute('transform', `translate(518 484) scale(${scale}) translate(-512 -512)`);
    return Buffer.from(new XMLSerializer().serializeToString(doc));
  };
  const icon = await sharp(render(.88)).flatten({ background }).png().toBuffer();
  const favicon = await sharp(icon).resize(48).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-icon.png'), icon);
  await fs.writeFile(path.join(assets, 'antilate-favicon.png'), favicon);
  if (await fs.stat(website).then(dir => dir.isDirectory(), () => false)) {
    await fs.writeFile(path.join(website, 'app-icon.png'), icon);
    await fs.writeFile(path.join(website, 'favicon.png'), favicon);
  }

  // Keep all three nodes inside the circular 66/108 adaptive safe zone.
  rect.parentNode.removeChild(rect);
  const layer = render(.59);
  const foreground = await sharp(layer).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-adaptive-foreground.png'), foreground);
  const monochrome = await sharp(foreground).linear([0,0,0,1], [255,255,255,0]).png().toBuffer();
  await fs.writeFile(path.join(assets, 'antilate-monochrome.png'), monochrome);
  await sharp(monochrome).flatten({ background }).resize(512).png()
    .toFile(path.join(root, 'design/icon/antilate-monochrome-preview.png'));

  // Preview Android's final circular mask after clipping the outer 18/108.
  const light = input => Buffer.from(input.toString().replaceAll('#F7F5F1', '#1C1A19'));
  const lightLayer = await sharp(light(layer)).png().toBuffer();
  const res = path.join(root, 'modules/antilate-alarm/android/src/main/res/mipmap-nodpi');
  await fs.mkdir(res, { recursive: true });
  await sharp(monochrome).resize(432).png().toFile(path.join(res, 'antilate_light_mask.png'));
  await sharp(lightLayer).resize(432).png().toFile(path.join(res, 'antilate_light_foreground.png'));
  await sharp(light(render(.88))).resize(192).flatten({ background: '#F7F5F1' }).png()
    .toFile(path.join(res, 'antilate_light.png'));

  const circle = Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256" fill="white"/></svg>');
  for (const [input, bg, suffix] of [[foreground, background, ''], [lightLayer, '#F7F5F1', '-light']]) {
    const clipped = await sharp(input).extract({ left: 171, top: 171, width: 682, height: 682 })
      .resize(512, 512).flatten({ background: bg }).png().toBuffer();
    await sharp(clipped).ensureAlpha().composite([{ input: circle, blend: 'dest-in' }]).png()
      .toFile(path.join(root, `design/icon/antilate-android${suffix}-preview.png`));
  }
  console.log('Generated launcher, adaptive, monochrome and favicon assets from antilate-route.svg');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
