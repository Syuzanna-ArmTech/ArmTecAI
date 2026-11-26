import { translateText, type Locale } from '../../../lib/locale';
export type HeroSnapshot = {
  locale?: Locale;
  code: string;
  output: string;
  running: boolean;
  error: boolean;
};
export const emptySnapshot: HeroSnapshot = {
  code: 'function buildFuture(skills) {\n  return skills.map(skill => skill + 1);\n}\n\nconsole.log(buildFuture([1, 2, 3]));',
  output: '',
  running: false,
  error: false,
};
const font = '"Noto Sans Armenian", "Segoe UI", sans-serif';
function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('CANVAS_UNAVAILABLE');
  return { canvas, ctx };
}
export function drawWorkspace(
  snapshot: HeroSnapshot,
  existing?: HTMLCanvasElement,
) {
  const text = <T>(value: T): T =>
    translateText(value, snapshot.locale ?? 'hy');
  const { canvas, ctx } = existing
    ? { canvas: existing, ctx: existing.getContext('2d')! }
    : surface(1280, 720);
  ctx.clearRect(0, 0, 1280, 720);
  const bg = ctx.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, '#102d58');
  bg.addColorStop(1, '#06152f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#1b3c6c';
  ctx.fillRect(0, 0, 1280, 67);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 26px ${font}`;
  ctx.fillText('ArmTec AI Learning', 33, 43);
  ctx.fillStyle = '#ff792c';
  ctx.fillRect(33, 82, 166, 4);
  ctx.font = `20px ${font}`;
  ctx.fillStyle = '#d6e5ff';
  ctx.fillText('App.js', 48, 123);
  ctx.fillStyle = '#081c3b';
  ctx.fillRect(24, 145, 820, 430);
  ctx.font = '22px Consolas, monospace';
  const lines = (snapshot.code || emptySnapshot.code).split('\n').slice(0, 12);
  lines.forEach((line, i) => {
    ctx.fillStyle = '#6d8cb7';
    ctx.fillText(String(i + 1).padStart(2, '0'), 42, 187 + i * 30);
    let x = 98;
    for (const part of line.match(
      /("[^"]*"|'[^']*'|\b(?:function|const|let|return|console|log|map)\b|\b\d+\b|[^\w'"\d]+|\w+)/g,
    ) || []) {
      ctx.fillStyle = /^(function|const|let|return)$/.test(part)
        ? '#ff9470'
        : /^(console|log|map)$/.test(part)
          ? '#65beff'
          : /^\d/.test(part)
            ? '#ffbd91'
            : /^["']/.test(part)
              ? '#ffd3b9'
              : '#dae8ff';
      ctx.fillText(part, x, 187 + i * 30);
      x += ctx.measureText(part).width;
      if (x > 830) break;
    }
  });
  ctx.fillStyle = '#12366a';
  ctx.fillRect(868, 145, 387, 190);
  ctx.font = `bold 24px ${font}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(text('AI օգնական'), 896, 188);
  ctx.font = `19px ${font}`;
  ctx.fillStyle = '#baceed';
  [
    text('Քայլ առ քայլ'),
    text('Հասկացիր քո կոդը'),
    text('Փորձիր նոր տարբերակ'),
  ].forEach((t, i) => ctx.fillText(text(t), 896, 232 + i * 32));
  ctx.fillStyle = '#132f58';
  ctx.fillRect(868, 355, 387, 220);
  ctx.font = `bold 22px ${font}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(text('Քո ուսուցման ուղին'), 892, 397);
  [text('Փոփոխականներ'), text('Ֆունկցիաներ'), text('Զանգվածներ')].forEach(
    (t, i) => {
      ctx.fillStyle = '#baceed';
      ctx.font = `18px ${font}`;
      ctx.fillText(text(t), 892, 438 + i * 45);
      ctx.fillStyle = '#244576';
      ctx.fillRect(892, 450 + i * 45, 310, 4);
      ctx.fillStyle = i === 0 ? '#ff792c' : '#1685ff';
      ctx.fillRect(892, 450 + i * 45, 170 - i * 40, 4);
    },
  );
  ctx.fillStyle = '#102b50';
  ctx.fillRect(24, 596, 1231, 100);
  ctx.font = `18px ${font}`;
  ctx.fillStyle = '#a8c2e8';
  ctx.fillText(text('Արդյունք · ուսումնական ցուցադրություն'), 45, 628);
  ctx.font = '21px Consolas, monospace';
  ctx.fillStyle = snapshot.error ? '#ffad92' : '#fff';
  ctx.fillText(
    (snapshot.running
      ? text('Գործարկվում է…')
      : snapshot.output || text('Սեղմիր «Գործարկել»՝ խմբագրիչում')
    ).slice(0, 88),
    45,
    669,
  );
  const shine = ctx.createLinearGradient(820, 0, 1220, 720);
  shine.addColorStop(0, '#ffffff00');
  shine.addColorStop(0.5, '#ffffff07');
  shine.addColorStop(1, '#ffffff00');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 1280, 720);
  return canvas;
}
export const technologyCards = [
  ['HTML', 'Վեբ կառուցվածք'],
  ['CSS', 'Տեսք և ոճ'],
  ['JS', 'Կոդի տրամաբանություն'],
  ['AI', 'AI օգնական'],
  ['Ուղի', 'Քայլ առ քայլ ուսուցում'],
  ['Կոդ', 'Կոդի վերլուծություն'],
];
export function drawTechnologyCard(index: number, locale: Locale = 'hy') {
  const text = <T>(value: T): T => translateText(value, locale);
  const { canvas, ctx } = surface(512, 320);
  const bg = ctx.createLinearGradient(0, 0, 512, 320);
  bg.addColorStop(0, index % 2 ? '#153c77' : '#12315b');
  bg.addColorStop(1, '#071a3b');
  ctx.beginPath();
  ctx.roundRect(2, 2, 508, 316, 30);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = index % 2 ? '#397dca' : '#ff795a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = index % 2 ? '#1685ff' : '#ff5a2c';
  ctx.fillRect(35, 34, 70, 5);
  ctx.font = `bold ${index < 4 ? 76 : 56}px ${font}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(text(technologyCards[index][0]), 35, 145);
  ctx.font = `26px ${font}`;
  ctx.fillStyle = '#bcd5f5';
  ctx.fillText(text(technologyCards[index][1]), 35, 202);
  ctx.strokeStyle = index % 2 ? '#1685ff' : '#ff792c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const x = 36 + i * 49,
      y = 270 - Math.sin(i * 0.7 + index) * 14 - i * 2;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  return canvas;
}
export function drawKeys() {
  const { canvas, ctx } = surface(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);
  ctx.fillStyle = '#a5bedf';
  ctx.font = '18px Consolas, monospace';
  const rows = [
    '~1234567890-=←',
    '↹QWERTYUIOP[]',
    'ASDFGHJKL;↵',
    '⇧ZXCVBNM,./',
    '⌘⌥    SPACE    ',
  ];
  rows.forEach((row, y) =>
    [...row]
      .slice(0, 14)
      .forEach((c, x) => ctx.fillText(c, 21 + x * 73, 52 + y * 98)),
  );
  return canvas;
}
