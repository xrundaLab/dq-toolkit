// 自绘 SVG 插画（原创几何，教学示意）。所有函数返回 SVG 字符串，由页面以 innerHTML 注入。
// 颜色与 CSS 变量保持一致：宫墙红 / 琉璃金 / 汉白玉 / 墨。
const RED = '#9b2f2a', RED_DEEP = '#7a221e', GOLD = '#d9a441', GOLD_LIGHT = '#f1cf86', GOLD_DEEP = '#b07f2a'
const INK = '#2b2522', MUTED = '#7d7369', IVORY = '#f3ecdd', IVORY_LINE = '#d8ccb6', JADE = '#3e6b5a', SKY = '#dfe9f3'
let uid = 0
const nextId = () => `g${++uid}`

function defs(id, extra = '') {
  return `<defs>
    <linearGradient id="${id}-roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${GOLD_LIGHT}"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
    <linearGradient id="${id}-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a83731"/><stop offset="1" stop-color="${RED_DEEP}"/></linearGradient>
    <linearGradient id="${id}-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf7ee"/><stop offset="1" stop-color="#e9dfcb"/></linearGradient>
    ${extra}
  </defs>`
}

/** 单体殿宇正立面。shape: wudian(重檐庑殿) | cuanjian(单檐四角攒尖) | xieshan(重檐歇山) | single(单檐庑殿,门) */
export function hallFront({ shape = 'wudian', w = 240, label = '', silhouette = false } = {}) {
  const id = nextId()
  const roofFill = silhouette ? INK : `url(#${id}-roof)`
  const wallFill = silhouette ? INK : `url(#${id}-wall)`
  const stoneFill = silhouette ? INK : `url(#${id}-stone)`
  const ridge = silhouette ? INK : GOLD_DEEP
  let roof = ''
  if (shape === 'wudian') {
    roof = `<polygon points="14,118 226,118 186,90 54,90" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <rect x="58" y="72" width="124" height="18" fill="${wallFill}"/>
      <polygon points="46,74 194,74 152,34 88,34" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <rect x="86" y="30" width="68" height="5" rx="2" fill="${ridge}"/>
      <rect x="82" y="24" width="7" height="11" rx="1.5" fill="${ridge}"/><rect x="151" y="24" width="7" height="11" rx="1.5" fill="${ridge}"/>`
  } else if (shape === 'xieshan') {
    roof = `<polygon points="14,118 226,118 186,90 54,90" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <rect x="58" y="72" width="124" height="18" fill="${wallFill}"/>
      <polygon points="46,74 194,74 176,60 64,60" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <polygon points="70,62 170,62 150,34 90,34" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <rect x="88" y="34" width="64" height="26" fill="${silhouette ? INK : '#8f2a25'}" opacity="${silhouette ? 1 : 0.0}"/>
      <rect x="86" y="30" width="68" height="5" rx="2" fill="${ridge}"/>`
  } else if (shape === 'cuanjian') {
    roof = `<polygon points="40,112 200,112 120,44" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <circle cx="120" cy="40" r="6" fill="${ridge}"/>`
  } else if (shape === 'single') {
    roof = `<polygon points="24,112 216,112 170,70 70,70" fill="${roofFill}" stroke="${ridge}" stroke-width="1.5"/>
      <rect x="66" y="66" width="108" height="5" rx="2" fill="${ridge}"/>`
  }
  const bodyTop = shape === 'cuanjian' ? 112 : shape === 'single' ? 112 : 118
  const columns = Array.from({ length: shape === 'cuanjian' ? 6 : 12 }, (_, i) => {
    const x = shape === 'cuanjian' ? 62 + i * 22 : 24 + i * ((192) / 11)
    return `<rect x="${x - 2}" y="${bodyTop}" width="4" height="46" fill="${silhouette ? INK : '#5e1512'}" opacity="${silhouette ? 1 : 0.55}"/>`
  }).join('')
  return `<svg viewBox="0 0 240 200" width="${w}" height="${Math.round(w * 200 / 240)}" role="img" aria-label="${label || '殿宇示意'}" class="art art-hall">
    ${silhouette ? '' : defs(id)}
    ${silhouette ? '' : `<rect x="0" y="0" width="240" height="200" fill="transparent"/>`}
    <rect x="${shape === 'cuanjian' ? 56 : 16}" y="${bodyTop}" width="${shape === 'cuanjian' ? 128 : 208}" height="46" fill="${wallFill}"/>
    ${columns}
    ${roof}
    ${silhouette ? '' : `
    <rect x="8" y="164" width="224" height="12" fill="${stoneFill}" stroke="${IVORY_LINE}"/>
    <rect x="20" y="152" width="200" height="12" fill="${stoneFill}" stroke="${IVORY_LINE}"/>
    <rect x="32" y="140" width="176" height="12" fill="${stoneFill}" stroke="${IVORY_LINE}"/>
    <rect x="106" y="140" width="28" height="24" fill="#cfc2a8" opacity=".9"/>`}
  </svg>`
}

/** 屋顶卡剪影（用于“先猜一猜”与揭晓） */
export function roofSilhouette(shape) {
  return hallFront({ shape, silhouette: true, w: 220 })
}

/** 开间：12 根柱、11 个空当，可点击空当 */
export function baysSVG() {
  const id = nextId()
  const xs = Array.from({ length: 12 }, (_, i) => 22 + i * (216 / 11))
  const gaps = xs.slice(0, -1).map((x, i) => {
    const w = 216 / 11
    return `<rect class="bay-gap" data-bay="${i + 1}" x="${x + 3}" y="78" width="${w - 6}" height="70" rx="6" fill="#fff" opacity=".18" stroke="${GOLD_LIGHT}" stroke-dasharray="4 4" role="button" tabindex="0" aria-label="第 ${i + 1} 间"/>`
  }).join('')
  return `<svg viewBox="0 0 240 170" class="art art-bays" role="img" aria-label="太和殿正面开间示意：十二根柱子之间有十一个空当">
    ${defs(id)}
    <polygon points="6,76 234,76 190,44 50,44" fill="url(#${id}-roof)" stroke="${GOLD_DEEP}" stroke-width="1.5"/>
    <rect x="90" y="40" width="60" height="5" rx="2" fill="${GOLD_DEEP}"/>
    <rect x="10" y="76" width="220" height="78" fill="url(#${id}-wall)"/>
    ${gaps}
    ${xs.map((x, i) => `<rect class="bay-col" data-col="${i + 1}" x="${x - 4}" y="74" width="8" height="80" rx="3" fill="#5e1512" stroke="${RED_DEEP}"/>`).join('')}
    <rect x="0" y="154" width="240" height="10" fill="url(#${id}-stone)" stroke="${IVORY_LINE}"/>
  </svg>`
}

/** 斗栱：斗（方块）与栱（弯弓）交错，托住屋檐 */
export function bracketsSVG() {
  const id = nextId()
  const dou = (x, y, w = 18, h = 10) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="2" fill="${JADE}" stroke="#2d4f43"/>`
  const gong = (x, y, w, h = 7) => `<path d="M${x - w / 2},${y + h} q${w / 4},-${h + 4} ${w / 2},0 q${w / 4},-${h + 4} ${w / 2},0 v${h} z" fill="#345c7a" stroke="#24445d"/>`
  const cluster = (cx, base) => `
    ${dou(cx, base)}
    ${gong(cx, base - 8, 54)}
    ${dou(cx - 20, base - 14, 12, 8)}${dou(cx + 20, base - 14, 12, 8)}${dou(cx, base - 14)}
    ${gong(cx, base - 24, 80)}
    ${dou(cx - 34, base - 30, 12, 8)}${dou(cx + 34, base - 30, 12, 8)}${dou(cx, base - 30)}
    <rect x="${cx - 46}" y="${base - 40}" width="92" height="7" rx="2" fill="#c9902e"/>`
  return `<svg viewBox="0 0 240 170" class="art art-brackets" role="img" aria-label="斗栱示意：方块一样的斗和弓一样的栱交错组合，托住屋檐">
    ${defs(id)}
    <polygon points="0,36 240,36 240,12 0,12" fill="url(#${id}-roof)" stroke="${GOLD_DEEP}"/>
    <rect x="0" y="30" width="240" height="6" fill="#8f2a25"/>
    ${cluster(50, 96)}${cluster(120, 96)}${cluster(190, 96)}
    <rect x="0" y="98" width="240" height="8" fill="#8f2a25"/>
    ${[50, 120, 190].map((x) => `<rect x="${x - 9}" y="106" width="18" height="64" rx="4" fill="url(#${id}-wall)" stroke="${RED_DEEP}"/>`).join('')}
    <rect x="0" y="164" width="240" height="6" fill="url(#${id}-stone)"/>
  </svg>`
}

/** 檐角走兽“数量示意”：骑凤仙人领头，后面一排十个走兽，均可点击 */
export function beastsRowSVG(order, leader) {
  const n = order.length
  const items = order.map((name, i) => {
    const t = (i + 1) / (n + 1)
    const x = 60 + t * 170, y = 150 - t * 105
    const ear = i % 3 === 0 ? `<polygon points="${x - 5},${y - 16} ${x - 2},${y - 24} ${x + 1},${y - 16}" fill="${GOLD_DEEP}"/>` : i % 3 === 1 ? `<circle cx="${x - 6}" cy="${y - 18}" r="3" fill="${GOLD_DEEP}"/>` : `<rect x="${x - 1}" y="${y - 25}" width="3" height="9" fill="${GOLD_DEEP}"/>`
    return `<g class="beast" data-beast="${i}" role="button" tabindex="0" aria-label="第 ${i + 1} 个：${name}">
      <title>${i + 1} · ${name}</title>
      <ellipse cx="${x}" cy="${y}" rx="7" ry="9" fill="#c58f33" stroke="#6b4a17"/>
      <circle cx="${x}" cy="${y - 13}" r="5" fill="#c58f33" stroke="#6b4a17"/>${ear}
      <text class="beast-num" x="${x}" y="${y + 22}" text-anchor="middle" font-size="10" fill="${INK}">${i + 1}</text>
      <text class="beast-name" x="${x}" y="${y - 30}" text-anchor="middle" font-size="10" fill="${RED}" opacity="0">${name}</text>
    </g>`
  }).join('')
  return `<svg viewBox="0 0 240 190" class="art art-beasts" role="img" aria-label="檐角走兽数量示意：领头的骑凤仙人，后面一排十个走兽">
    <rect x="0" y="176" width="240" height="14" fill="#e6dcc7"/>
    <path d="M30,160 L220,52" stroke="#8e8273" stroke-width="10" stroke-linecap="round"/>
    <g class="beast beast-leader" data-beast="leader" role="button" tabindex="0" aria-label="领头的${leader}">
      <title>领头 · ${leader}</title>
      <path d="M18,142 q12,-16 30,-8 q10,-14 24,-4 l-6,8 q-16,2 -26,10 q-12,6 -22,-6z" fill="#b5552d" stroke="#6e2f14"/>
      <circle cx="36" cy="122" r="6" fill="#e0b15a" stroke="#6b4a17"/>
      <rect x="31" y="128" width="10" height="12" rx="3" fill="#3e6b5a"/>
      <text class="beast-name" x="40" y="112" text-anchor="middle" font-size="10" fill="${RED}" opacity="0">${leader}</text>
      <text x="46" y="160" text-anchor="middle" font-size="10" fill="${MUTED}">领头</text>
    </g>
    ${items}
    <text x="232" y="172" text-anchor="end" font-size="10" fill="${MUTED}">数量示意</text>
  </svg>`
}

/** 三层台基与丹陛石（侧视 / 正视混合示意） */
export function platformSVG() {
  const id = nextId()
  const rail = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="3" fill="#d9cdb5"/>${Array.from({ length: Math.floor(w / 16) }, (_, i) => `<rect x="${x + 4 + i * 16}" y="${y - 6}" width="3" height="9" fill="#d9cdb5"/>`).join('')}`
  return `<svg viewBox="0 0 240 170" class="art art-platform" role="img" aria-label="三重台基示意：三层石台层层升高，正中台阶中间斜铺丹陛石">
    ${defs(id)}
    <rect x="24" y="70" width="192" height="22" fill="url(#${id}-stone)" stroke="${IVORY_LINE}"/>${rail(24, 64, 192)}
    <rect x="12" y="92" width="216" height="22" fill="url(#${id}-stone)" stroke="${IVORY_LINE}"/>${rail(12, 86, 216)}
    <rect x="0" y="114" width="240" height="22" fill="url(#${id}-stone)" stroke="${IVORY_LINE}"/>${rail(0, 108, 240)}
    <polygon points="96,114 144,114 136,70 104,70" fill="#cfc2a8" stroke="#a8977a"/>
    <path d="M104,72 q16,6 32,0 M102,84 q18,8 36,0 M100,98 q20,10 40,0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".8"/>
    <polygon points="96,70 104,70 100,114 88,114" fill="#e9dfcb" stroke="#a8977a"/>
    <polygon points="136,70 144,70 152,114 140,114" fill="#e9dfcb" stroke="#a8977a"/>
    <text x="120" y="140" text-anchor="middle" font-size="10" fill="${MUTED}">丹陛石</text>
    <rect x="0" y="136" width="240" height="34" fill="#e6dcc7"/>
  </svg>`
}

/** 保和殿后云龙阶石：纹样节选（龙、云、水各一处） */
export function stoneSVG() {
  const id = nextId()
  const cloud = (x, y, s = 1) => `<path d="M${x},${y} c-6,-10 8,-16 12,-6 c6,-8 16,0 10,8 c8,2 4,12 -4,10 h-16 c-8,0 -10,-8 -2,-12z" fill="#fff" stroke="#b8a98a" transform="scale(${s}) translate(${(x / s - x) / s},${(y / s - y) / s})"/>`
  return `<svg viewBox="0 0 240 170" class="art art-stone" role="img" aria-label="云龙阶石纹样节选：边框卷草，中部云龙，下部江崖海水">
    ${defs(id)}
    <rect x="20" y="8" width="200" height="154" rx="6" fill="#d9cdb5" stroke="#a8977a"/>
    <rect x="30" y="16" width="180" height="138" rx="3" fill="#cfc2a8" stroke="#a8977a"/>
    <path d="M34,20 q10,8 0,16 q-10,8 0,16 q10,8 0,16 q-10,8 0,16 q10,8 0,16 q-10,8 0,16 q10,8 0,16 q-10,8 0,16" stroke="#8f7f5f" fill="none" stroke-width="2"/>
    <path d="M206,20 q-10,8 0,16 q10,8 0,16 q-10,8 0,16 q10,8 0,16 q-10,8 0,16 q10,8 0,16 q-10,8 0,16 q10,8 0,16" stroke="#8f7f5f" fill="none" stroke-width="2"/>
    <path class="stone-dragon" d="M70,96 c10,-26 34,-30 46,-16 c10,12 -4,24 -16,18 c-10,-5 -2,-18 10,-16 c16,3 20,22 40,18 c12,-3 18,-12 30,-8" stroke="#7a5a2a" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M66,98 l-10,-4 l4,10 l-12,2 l14,6 l-4,8 l12,-4" stroke="#7a5a2a" stroke-width="3" fill="#c58f33"/>
    <circle cx="72" cy="94" r="2.2" fill="#2b2522"/>
    ${cloud(120, 58)}${cloud(150, 118, 0.9)}${cloud(96, 128, 0.8)}
    <path d="M34,136 q8,-8 16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0" stroke="#5f7f95" stroke-width="3" fill="none"/>
    <path d="M34,146 q8,-6 16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0 t16,0" stroke="#5f7f95" stroke-width="2.5" fill="none" opacity=".7"/>
    <text x="96" y="46" text-anchor="middle" font-size="10" fill="${MUTED}">云</text>
    <text x="150" y="84" text-anchor="middle" font-size="10" fill="${RED}">龙</text>
    <text x="186" y="140" text-anchor="middle" font-size="10" fill="#5f7f95">江崖海水</text>
    <text x="120" y="168" text-anchor="middle" font-size="10" fill="${MUTED}">纹样节选</text>
  </svg>`
}

/** 三殿对照：同一座“土”字形三台上，太和殿（重檐庑殿）、中和殿（单檐四角攒尖）、保和殿（重檐歇山） */
export function threeHallsSVG() {
  const id = nextId()
  return `<svg viewBox="0 0 300 150" class="art art-three" role="img" aria-label="三殿对照示意：从南往北依次是太和殿、中和殿、保和殿，共同站在三台上">
    ${defs(id)}
    <path d="M40,128 h220 v-18 h-56 v-30 h-16 v-26 h-40 v26 h-14 v30 h-94z" fill="url(#${id}-stone)" stroke="${IVORY_LINE}"/>
    <g transform="translate(18,26) scale(0.62)">${hallFront({ shape: 'wudian', w: 240 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>
    <g transform="translate(120,52) scale(0.42)">${hallFront({ shape: 'cuanjian', w: 240 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>
    <g transform="translate(176,38) scale(0.5)">${hallFront({ shape: 'xieshan', w: 240 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>
    <text x="92" y="146" text-anchor="middle" font-size="10" fill="${INK}">太和殿</text>
    <text x="171" y="146" text-anchor="middle" font-size="10" fill="${INK}">中和殿</text>
    <text x="236" y="146" text-anchor="middle" font-size="10" fill="${INK}">保和殿</text>
  </svg>`
}

/** 研学完成印章（原创，不使用院徽） */
export function stampSVG(text, sub, { size = 120 } = {}) {
  const id = nextId()
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" class="art art-stamp" role="img" aria-label="研学完成标记">
    <defs><radialGradient id="${id}-s" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#d8453b"/><stop offset="1" stop-color="${RED}"/></radialGradient></defs>
    <circle cx="60" cy="60" r="56" fill="url(#${id}-s)" opacity=".92"/>
    <circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8"/>
    <circle cx="60" cy="60" r="40" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/>
    <text x="60" y="56" text-anchor="middle" font-size="18" fill="#fff" font-weight="700" font-family="var(--serif)">${text}</text>
    <text x="60" y="74" text-anchor="middle" font-size="9" fill="#fff" opacity=".9">${sub}</text>
    <path d="M44,82 q16,8 32,0" stroke="#fff" stroke-width="1.5" fill="none"/>
  </svg>`
}

/** 研学地图：360×760 逻辑画布，北向上，锚点取自资料包 */
export function mapSVG(data) {
  const byId = Object.fromEntries(data.stations.map((s) => [s.id, s]))
  const icon = (s, cls) => {
    const w = s.kind === 'hall' && s.id === 'S03' ? 96 : s.kind === 'hall' ? 84 : s.kind === 'square' ? 48 : s.kind === 'door' ? 64 : 0
    if (s.kind === 'gate') {
      return `<g class="st-icon"><path d="M110,676 h140 v24 h-140z M90,700 h20 v40 h-20z M250,700 h20 v40 h-20z" fill="#a83731" stroke="${RED_DEEP}" stroke-width="2"/><path d="M118,676 h124 v-8 h-124z" fill="${GOLD}"/></g>`
    }
    const shape = s.kind === 'square' ? 'cuanjian' : s.id === 'S05' ? 'xieshan' : s.kind === 'door' ? 'single' : 'wudian'
    const inner = hallFront({ shape, w }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
    const h = Math.round(w * 200 / 240)
    return `<g class="st-icon" transform="translate(${s.u - w / 2},${s.v - h / 2 - 6})"><svg width="${w}" height="${h}" viewBox="0 0 240 200" class="${cls}">${inner}</svg></g>`
  }
  const segments = []
  const order = data.stations
  for (let i = 0; i < order.length - 1; i++) segments.push([order[i], order[i + 1]])
  return `<svg id="map-svg" viewBox="0 0 360 760" class="map-svg" role="img" aria-label="故宫外朝中路教学示意图：从南到北依次为午门、太和门、太和殿、中和殿、保和殿">
    <defs>
      <linearGradient id="map-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9f4ea"/><stop offset="1" stop-color="#f1e9da"/></linearGradient>
      <radialGradient id="map-pulse"><stop offset="0" stop-color="${RED}" stop-opacity=".55"/><stop offset="1" stop-color="${RED}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="0" y="0" width="360" height="760" fill="url(#map-bg)"/>
    <rect x="18" y="18" width="324" height="724" rx="18" fill="none" stroke="#e4d7c2" stroke-width="2"/>
    <g class="north" transform="translate(42,52)"><path d="M0,-18 L7,8 L0,3 L-7,8z" fill="${INK}"/><text x="0" y="26" text-anchor="middle" font-size="12" fill="${INK}">北</text></g>
    <g class="lm-river">
    <path d="M70,560 C110,598 150,598 180,576 C214,552 250,552 292,588" stroke="#9bbbd3" stroke-width="12" fill="none" stroke-linecap="round" opacity=".85"/>
    ${[150, 165, 180, 195, 210].map((x, i) => `<rect x="${x - 6}" y="${[580, 577, 574, 574, 577][i] - 12}" width="12" height="24" rx="2" fill="#fbf6ea" stroke="#b9a98a"/>`).join('')}
    <text x="180" y="614" text-anchor="middle" font-size="10" fill="#5f7f95">内金水河 · 五桥</text>
    </g>
    <g class="lm-santai">
    <path d="M100,350 h160 v-80 h-40 v-70 h-16 v-40 h-40 v40 h-16 v70 h-48z" fill="#efe7d8" stroke="#cdbf9f" stroke-width="1.5"/>
    <text x="254" y="344" text-anchor="end" font-size="9" fill="${MUTED}">三台</text>
    </g>
    <g id="map-route">${segments.map(([a, b], i) => `<line class="route-seg" data-seg="${i}" x1="${a.u}" y1="${a.v}" x2="${b.u}" y2="${b.v}"/>`).join('')}</g>
    ${data.stations.map((s) => `<g class="station" data-id="${s.id}" role="button" tabindex="0" aria-label="${s.name}">${icon(s, 'st-art')}
      <circle class="st-pulse" cx="${s.u}" cy="${s.v - 10}" r="34" fill="url(#map-pulse)" opacity="0"/>
      <text class="st-label" x="${s.u + (s.kind === 'hall' ? 54 : s.kind === 'square' ? 34 : 76)}" y="${s.v + 4}" font-size="13" font-weight="700" fill="${INK}">${s.name}</text>
      <text class="st-sub" x="${s.u + (s.kind === 'hall' ? 54 : s.kind === 'square' ? 34 : 76)}" y="${s.v + 18}" font-size="9" fill="${MUTED}">${s.id}</text>
    </g>`).join('')}
    <g class="station station-rear" data-id="S05.rear" role="button" tabindex="0" aria-label="保和殿后云龙阶石">
      <line x1="${byId.S05.u}" y1="${byId.S05.v - 40}" x2="${data.rear.u}" y2="${data.rear.v + 10}" stroke="${MUTED}" stroke-dasharray="3 4"/>
      <circle cx="${data.rear.u}" cy="${data.rear.v}" r="10" fill="#d9cdb5" stroke="${GOLD_DEEP}"/>
      <text x="${data.rear.u}" y="${data.rear.v + 3.5}" text-anchor="middle" font-size="9" fill="${INK}">石</text>
      <text x="${data.rear.u + 18}" y="${data.rear.v + 4}" font-size="10" fill="${MUTED}">殿后 · 云龙阶石</text>
    </g>
    <text x="180" y="738" text-anchor="middle" font-size="10" fill="${MUTED}">${data.label}</text>
  </svg>`
}
