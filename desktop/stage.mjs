// Puts together the folder the app is packed from: node desktop/stage.mjs -> desktop/out/app
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; const here = path.dirname(fileURLToPath(import.meta.url)); export const out = path.join(here, 'out');
export function stage() {
  const app = path.join(out, 'app'), game = path.join(here, '..', 'dist', 'index.html'); if (!fs.existsSync(game)) throw new Error('Build the game first: npm run build'); fs.rmSync(app, { recursive: true, force: true }); fs.mkdirSync(app, { recursive: true });
  fs.copyFileSync(game, path.join(app, 'index.html')); for (const f of ['main.cjs', 'preload.cjs', 'smoke.cjs']) fs.copyFileSync(path.join(here, f), path.join(app, f)); fs.copyFileSync(path.join(here, 'art', 'win256.png'), path.join(app, 'icon.png'));
  const p = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')); fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: p.name, productName: p.productName, version: p.version, description: p.description, main: p.main }, null, 1)); return { app, ...p };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(stage().app);
