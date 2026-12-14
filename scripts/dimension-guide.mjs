// Schematic views only. The guide identifies dimensions, never tolerances or stock.
const circle = (x, r) => `<circle cx="${x}" cy="75" r="${r}"/>`;
const polygon = (sides, outer, inner = outer) => {
  const points = Array.from({length: sides}, (_, i) => {
    const angle = 2 * Math.PI * i / sides;
    const radius = i % 2 ? inner : outer;
    return [75 + radius * Math.cos(angle), 75 + radius * Math.sin(angle)].map(Math.round).join(',');
  });
  return `<polygon points="${points.join(' ')}"/>`;
};
const hex = polygon(6, 49);
const socket = polygon(6, 23);
const cross = '<path d="M68 50h14v18h18v14H82v18H68V82H50V68h18Z"/>';
const round = circle(75, 46);
const block = '<path d="M170 38l6-6h47v86h-47l-6-6ZM176 32v86M170 54h53M170 96h53"/>';
const cap = '<path d="M155 38l6-6h62v86h-62l-6-6ZM162 32v86"/>';
const pan = '<path d="M223 29h-18q-43 3-43 46t43 46h18Z"/>';
const flange = '<path d="M215 22h8v106h-8l-8-10V32Z"/>';
const sunk = '<path d="M188 26h6l29 25v48l-29 25h-6Z"/>';
const star = polygon(12, 24, 16);
const washerPair = '<rect x="223" y="34" width="11" height="82"/><rect x="234" y="24" width="8" height="102"/>';
const heads = {
  hex: hex + block, flange: circle(75,54) + hex + block + flange,
  twelve: polygon(24,48,39) + block, square: '<rect x="33" y="33" width="84" height="84"/>' + cap,
  socket: round + socket + cap, low: round + socket + '<rect x="185" y="32" width="38" height="86"/>',
  slot: round + '<path d="M30 69h90M30 81h90"/>' + cap,
  button: round + socket + pan, pan: round + cross + pan, starPan: round + star + pan,
  socketFlange: circle(75,54) + round + socket + cap + flange,
  sunk: round + socket + sunk, crossSunk: round + cross + sunk, starSunk: round + star + sunk,
  raised: round + '<path d="M223 51l-29-25q-27 49 0 98l29-25Z"/>',
  thumb: round + cap + '<path d="M165 32l18 86m-4-86 18 86m-4-86 18 86"/>',
  carriage: round + pan + '<rect x="223" y="45" width="28" height="60"/>',
  round: round + pan, tee: '<rect x="22" y="47" width="106" height="56"/><rect x="188" y="26" width="35" height="98"/>',
  hammer: '<rect x="22" y="47" width="106" height="56" rx="16"/><rect x="188" y="26" width="35" height="98" rx="6"/>',
  eye: circle(169,49) + circle(169,29) + '<rect x="209" y="39" width="14" height="72"/>',
  swing: circle(175,42) + circle(175,19) + '<path d="M210 51h13v48h-13"/>',
  sems: round + cross + pan + washerPair,
  hexSems: hex + block + washerPair, socketSems: round + socket + cap + washerPair,
  captive: round + socket + cap, fitted: hex + block, shoulder: round + socket + cap,
  drill: hex + block, tap: round + cross + pan, drillSunk: round + cross + sunk,
};
const symbol = (x,y,value) => `<text x="${x}" y="${y}" stroke="none" fill="#a84b08" font-size="16" font-weight="700" text-anchor="middle" direction="ltr">${value}</text>`;
const horizontal = (x,y,end,key='L') => `<path stroke="#b9540b" d="M${x} ${y}V138M${end} ${y}V138M${x} 132H${end}m-7-3 7 3-7 3M${x+7} 129l-7 3 7 3"/>` + symbol((x+end)/2,149,key);
const vertical = (x, y, height, key='d') => `<path stroke="#b9540b" d="M${x} ${y}h34m-8 0v${height}m8 0h-34m23-7 3 7 3-7M${x+23} ${y+7}l3-7 3 7"/>` + symbol(x+43,y+height/2-6,key);
const squareFace = '<rect x="31" y="31" width="88" height="88"/>';
const roundHole = circle(75, 20);
const projections = '<path d="M31 45l14-14m60 0 14 14m0 60-14 14m-60 0-14-14"/>';
const ends = {
  wing: [circle(75,32) + '<path d="M44 66H9v18h35m62 0h35V66h-35"/>',
    'M252 105l8-59h50l8 59ZM259 56l-49-37-13 17 57 62M311 56l49-37 13 17-57 62',46,105,373],
  cap: [hex + circle(75,35), 'M239 115V76h92v39ZM247 76V56a38 38 0 0 1 76 0v20',50,115,331],
  squareNut: [squareFace, 'M236 42h98v66h-98Z',42,108,334],
  weld: [squareFace + projections + circle(75,30), 'M236 42h98v66h-98ZM236 42l7-9 7 9m70 0 7-9 7 9M255 42v-8h60v8',34,108,334],
  rivet: [round + circle(75,33), 'M237 22h96v9h-96ZM253 31v96h64V31M253 65h64M262 31v34m9 0V31m28 0v34m9 0V31',65,127,333],
  slotNut: ['<path d="M17 35h116v80H17ZM17 49h116M17 101h116"/>',
    'M227 108V73h25V35h66v38h25v35Z',35,108,343],
  metalLock: [hex + circle(75,36) + '<path d="M50 50l12 10m38-10L88 60M75 95v16"/>',
    'M235 112V52h100v60ZM245 52V37l8-6h64l8 6v15M250 37h70',31,112,335],
};
function nutView([front,path,top,base,right], shape) {
  const bore = shape === 'cap' ? '' : roundHole;
  const blind = shape === 'cap' ? 'M265 50h40' : '';
  return front + bore + `<path d="${path}"/><path stroke-dasharray="4 3" d="M265 ${top}V${base}M305 ${top}V${base}${blind}"/>` +
    horizontal(265,base,305,'d') + vertical(right,shape === 'cap' ? 18 : shape === 'rivet' ? 22 : shape === 'wing' ? 19 : top,base-(shape === 'cap' ? 18 : shape === 'rivet' ? 22 : shape === 'wing' ? 19 : top),'m');
}
function washerView(shape) {
  const radius = shape === 'wide' ? 16 : shape === 'narrow' ? 33 : 26;
  const rim = shape === 'taper' ? squareFace : shape === 'tooth' ? polygon(36,54,40) :
    shape === 'tab' ? circle(75,40) + Array.from({length:10},(_,i) => `<path transform="rotate(${i*36} 75 75)" d="M68 36V22h14v14"/>`).join('') + '<path d="M67 50v10h16V50"/>' : circle(75,52);
  const edge = shape === 'taper' ? 'M240 32l24-0v86h-12Z' : 'M246 23h18v104h-18Z';
  return rim + circle(75,radius) + `<path d="${edge}"/><path stroke-dasharray="4 3" d="M246 ${75-radius}h18M246 ${75+radius}h18"/>` +
    vertical(269,75-radius,2*radius) + vertical(132,shape === 'taper'?31:23,shape === 'taper'?88:104,shape === 'taper'?'s':'D') +
    (shape === 'taper' ? '' : horizontal(246,127,264,'t'));
}
function outline(shape, partial) {
  if (Object.hasOwn(ends,shape)) return nutView(ends[shape],shape);
  if (['wide','narrow','tooth','tab','taper'].includes(shape)) return washerView(shape);
  if (['washer','split','nut','lock','coupling','flangeNut'].includes(shape)) {
    const washer = ['washer','split'].includes(shape);
    const width = washer ? 18 : shape === 'coupling' ? 158 : 86;
    const end = 247 + width;
    const face = washer ? circle(75,52) : shape === 'flangeNut' ? circle(75,55) + hex : hex;
    const extra = {
      split:'<path d="M71 23l4 29M79 23l4 30"/>',
      lock:'<path d="M247 32q-21 0-21 20v46q0 20 21 20"/>',
      flangeNut:`<rect x="${end}" y="20" width="12" height="110"/>`,
    }[shape] || '';
    return face + circle(75,23) + extra + `<rect x="247" y="32" width="${width}" height="86"/>
      <path stroke-dasharray="5 3" d="M247 52H${end}M247 98H${end}"/>` +
      vertical(end + 13,52,46) + (washer
        ? horizontal(247,118,end,'t') + vertical(132,23,104,'D')
        : horizontal(shape === 'lock' ? 226 : 247,118,shape === 'flangeNut' ? end + 12 : end,'m'));
  }
  if (shape === 'anchor') return '<path d="M82 15v84h350V51H130V15ZM298 56h132M298 94h132M298 51v48"/>' + vertical(432,51,48) + horizontal(82,102,432);
  const headless = ['flat','cone','cup','dog','rod'].includes(shape);
  const tip = {cone:'l28 24-28 24',dog:'v10h28v28h-28v10',cup:'l20 3-10 21 10 21-20 3',tap:'l38 24-38 24',drill:'h19l13 24-13 24h-19',drillSunk:'h19l13 24-13 24h-19'}[shape];
  const left = headless ? 156 : shape === 'carriage' ? 251 : ['sems','hexSems','socketSems'].includes(shape) ? 242 : 223;
  const right = tip ? 399 : 433;
  const face = headless ? circle(75,34) + (shape === 'rod' ? '' : socket) : heads[shape];
  if (face === undefined) throw new Error('Missing profile: ' + shape);
  const shank = ['shoulder','fitted'].includes(shape) ? '<rect x="223" y="44" width="110" height="62"/>' : '';
  const start = shank ? 333 : partial || shape === 'captive' ? 310 : left;
  const dimensionStart = ['sunk','crossSunk','starSunk','drillSunk'].includes(shape) ? 188 : shape === 'raised' ? 194 : headless ? left : 223;
  const end = {tap:437,cup:419,drill:431,drillSunk:431,cone:427,dog:427,shoulder:333}[shape] ?? 438;
  return face + shank + `<path d="M${shank ? 333 : left} 51H${right}${tip || 'l5 5v38l-5 5'}H${shank ? 333 : left}Z"/>
  <g stroke="#607991" stroke-width=".95" data-hatch data-left="${left}" data-right="${right}">
  ${hatching(start,right)}</g>` + vertical(440,51,48) +
  horizontal(dimensionStart,dimensionStart < 223 && !headless ? 124 : 107,end) +
  (shape === 'shoulder' ? vertical(251,44,62,'D') : '');
}
function hatching(start,right) {
  const strokes = [];
  for (let x = right-2; x >= start+6; x -= 9) strokes.push(`M${x} 51l-6 48`);
  return `<path d="M${start} 56H${right}M${start} 94H${right}M${start} 51V99${strokes.join('')}"/>`;
}
export function dimensionGuide(shape, partial, fields) {
  return `<figure class="sc-drawing"><figcaption><span>Dimension guide</span><small>Not to scale</small></figcaption>
  <svg viewBox="0 0 500 156" aria-hidden="true" fill="none" stroke="#213952" stroke-width="1.6">
  ${outline(shape,partial)}
  <path d="M12 75H485" stroke-dasharray="12 4 2 4" stroke-width=".8"/></svg>
  <div>${fields.map(([name,label,symbol]) => `<span><b data-symbol="${symbol}"></b><span>${label}</span><strong data-reading="${name}"></strong></span>`).join('')}</div></figure>`;
}
