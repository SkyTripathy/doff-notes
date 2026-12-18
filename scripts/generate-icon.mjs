import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const svgPath = path.join(rootDir, 'resources', 'icon.svg');
const outPngPath = path.join(rootDir, 'resources', 'icon.png');
const outIcoPath = path.join(rootDir, 'resources', 'icon.ico');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 256,
    height: 256,
    useContentSize: true,
    show: false,
    webPreferences: { offscreen: true },
    frame: false,
    transparent: true,
  });

  const svgContent = fs.readFileSync(svgPath, 'utf-8');
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          html, body {
            margin: 0;
            padding: 0;
            width: 256px;
            height: 256px;
            background: transparent;
            overflow: hidden;
          }
          svg {
            width: 256px;
            height: 256px;
            display: block;
          }
        </style>
      </head>
      <body>
        ${svgContent}
      </body>
    </html>
  `;

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 600));

  const image = await win.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
  const pngBuffer = image.toPNG();
  fs.writeFileSync(outPngPath, pngBuffer);
  console.log('Saved icon.png at:', outPngPath);

  // Build standard Windows Vista+ PNG-embedded ICO
  const icoHeader = Buffer.alloc(6);
  icoHeader.writeUInt16LE(0, 0);
  icoHeader.writeUInt16LE(1, 2);
  icoHeader.writeUInt16LE(1, 4);

  const icoDir = Buffer.alloc(16);
  icoDir.writeUInt8(0, 0);
  icoDir.writeUInt8(0, 1);
  icoDir.writeUInt8(0, 2);
  icoDir.writeUInt8(0, 3);
  icoDir.writeUInt16LE(1, 4);
  icoDir.writeUInt16LE(32, 6);
  icoDir.writeUInt32LE(pngBuffer.length, 8);
  icoDir.writeUInt32LE(22, 12);

  const icoBuffer = Buffer.concat([icoHeader, icoDir, pngBuffer]);
  fs.writeFileSync(outIcoPath, icoBuffer);
  console.log('Saved icon.ico at:', outIcoPath);

  app.quit();
});
