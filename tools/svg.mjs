// Draws the outlines so the map can be looked at before any 3D exists. node tools/svg.mjs out.svg [y0 y1]
import { writeFileSync } from 'fs';
import { level } from '../src/sim/level.js';
const [,, out, y0 = -6, y1 = 108] = process.argv;
const C = { rock:'#9a8f80', palm:'#8a7357', cloth:'#a66', metal:'#79a', wood:'#b8894f', slide:'#e55', ice:'#bde', asteroid:'#778' };
let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 ${-y1} 66 ${y1 - y0}"><rect x="-20" y="${-y1}" width="66" height="${y1-y0}" fill="#fff"/>`;
for (const p of level.solids) if (p.kind !== 'none') s += `<path fill="${C[p.mat]}" stroke="#000" stroke-width=".04" d="M${p.pts.map(q => q[0].toFixed(2) + ' ' + (-q[1]).toFixed(2)).join('L')}Z"/>`;
for (const w of level.swings) s += `<path stroke="#000" stroke-width=".06" d="M${w.x} ${-w.y}v${w.rope}"/>` + w.shapes.map(q=>`<path fill="#a73" d="M${q.map(a=>(w.x+a[0])+' '+(-(w.y-w.rope+a[1]))).join('L')}Z"/>`).join('');
level.path.forEach((p, i) => s += `<circle cx="${p[0]}" cy="${-p[1]}" r=".5" fill="none" stroke="#c0f" stroke-width=".06"/><text x="${p[0]-.3}" y="${-p[1]+.2}" font-size=".6">${i}</text>`);
writeFileSync(out, s + '</svg>');
