const GW = 183, GH = 114;
const wx = c => (c - GW / 2) * 4;
const wz = r => (GH / 2 - r) * 4;

const MAP = (() => {
  const g = Array.from({ length: GH }, () => Array(GW).fill('.'));
  const put = (c, r, ch) => { if (c >= 0 && r >= 0 && c < GW && r < GH) g[r][c] = ch; };
  const rect = (c1, r1, c2, r2, ch) => { for (let r = r1; r < r2; r++) for (let c = c1; c < c2; c++) put(c, r, ch); };
  const nz = (c, r) => Math.sin(c * 0.31 + r * 0.17) * 0.9 + Math.sin(c * 0.13 - r * 0.29 + 2) * 0.8 + Math.sin(c * 0.07 + r * 0.11 + 5) * 1.1;
  const blob = (c1, r1, c2, r2, rad, amp, ch) => {
    const mx = (c1 + c2) / 2, mr = (r1 + r2) / 2, hx = (c2 - c1) / 2 - rad, hr = (r2 - r1) / 2 - rad;
    for (let r = r1 - 3; r < r2 + 3; r++) for (let c = c1 - 3; c < c2 + 3; c++) {
      const qx = Math.abs(c + 0.5 - mx) - hx, qr = Math.abs(r + 0.5 - mr) - hr;
      const d = Math.hypot(Math.max(qx, 0), Math.max(qr, 0)) + Math.min(Math.max(qx, qr), 0) - rad;
      if (d + amp * nz(c, r) * 0.5 < 0) put(c, r, ch);
    }
  };
  const plate = (c1, r1, c2, r2, ch, nw, ne) => {
    for (let r = r1; r < r2; r++) for (let c = c1; c < c2; c++) {
      if ((c - c1) + (r - r1) < nw || (c2 - 1 - c) + (r - r1) < ne) continue;
      put(c, r, ch);
    }
  };
  const isle = (c, r, rc, rr) => blob(c - rc, r - rr, c + rc, r + rr, Math.min(rc, rr) - 1, 1.2, ',');

  blob(9, 45, 177, 91, 14, 2.4, ',');
  blob(15, 45, 172, 69, 9, 1.6, 'g');
  rect(22, 45, 166, 69, 'g');
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) if (g[r][c] === 'g' && (r < 45 || r >= 69)) g[r][c] = r >= 69 ? ',' : '.';
  plate(30, 9, 104, 45, 'h', 6, 0);
  plate(107, 9, 161, 45, 'A', 0, 6);
  for (let r = 9; r < 44; r++) for (let c = 30; c < 161; c++) {
    if (c >= 100 && c <= 110) continue;
    const edge = r < 13 || (c < 34) || (c > 156);
    if (edge && nz(c, r) > 1.5) g[r][c] = '.';
  }

  rect(104, 0, 107, 96, '.');
  [14, 55, 64, 78].forEach(r => rect(104, r, 107, r + 1, '='));

  [[86, 92], [120, 126], [144, 150]].forEach(([a, b]) => rect(a, 45, b, 46, '^'));
  [[38, 44], [82, 88], [134, 140]].forEach(([a, b]) => rect(a, 69, b, 70, '^'));

  rect(50, 88, 76, 94, 'p'); rect(62, 94, 65, 107, 'p');
  rect(82, 88, 98, 93, 'p'); rect(88, 93, 91, 105, 'p');
  rect(176, 54, 182, 57, 'p');

  isle(145, 103, 8, 6);
  isle(20, 100, 5, 4);
  isle(166, 96, 6, 4);
  isle(13, 33, 7, 6);

  return g.map(row => row.join(''));
})();

function castle(cx, cz) {
  const o = [], add = (k, x, z, h, t, dy) => o.push([k, cx + x, cz + z, h, t, dy]);
  const S = 6;
  for (const s of [-1, 1]) for (let x = 9; x <= 33; x += S) add('wallL', s * x, -24, Math.PI);
  add('gateL', 0, -24, Math.PI);
  for (let x = -33; x <= 33; x += S) add(Math.abs(x) < 6 ? 'wallWinL' : 'wallL', x, 24, 0);
  for (const s of [-1, 1]) for (let z = -18; z <= 18; z += S) add('wallL', s * 36, z, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('towerL', sx * 36, sz * 24, 0);
  for (const s of [-1, 1]) add('towerM', s * 21, -28, 0);
  for (const s of [-1, 1]) {
    const x = s * 18, z = 10;
    add('tBaseL', x, z, 0, undefined, 0);
    add('tMidWL', x, z, 0, undefined, 6);
    add('tTopL', x, z, 0, undefined, 12);
    add('tRoofL', x, z, 0, undefined, 20.34);
  }
  return o;
}

function lighthouse(x, z) {
  return [
    ['tBaseM', x, z, 0],
    ['tMidWM', x, z, 0, undefined, 4.8],
    ['tTopM', x, z, 0, undefined, 9.6],
    ['tRoofM', x, z, 0, undefined, 16.27]
  ];
}

const at = (k, tag, pts) => pts.map(([x, z, h = Math.PI]) => [k, x, z, h, tag]);
const pack = (cx, cz, ...m) => m.map(([k, dx, dz, h = Math.PI]) => [k, cx + dx, cz + dz, h, 'mob']);
const mobAt = (k, pts) => at(k, 'mob', pts);
const npcs = (k, pts) => at(k, 'npc', pts);
const npcTo = (k, x, z, tx, tz) => [[k, x, z, Math.atan2(tx - x, tz - z), 'npc']];
const line = (k, x1, z1, x2, z2, n, h = 0) => Array.from({ length: n }, (_, j) => { const t = n === 1 ? 0 : j / (n - 1); return [k, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, h]; });
const ring = (k, cx, cz, r, n, a0 = 0) => Array.from({ length: n }, (_, j) => { const a = a0 + j * Math.PI * 2 / n; return [k, cx + Math.cos(a) * r, cz + Math.sin(a) * r, a * 1.7]; });

const CASTLE = [-12, 108];
const TOWN = [168, 118];
const ARENA = [132, 0];

const PATHS = [
  [[-262, 6], [300, 6]],
  [[-12, 6], [-12, 60], [-12, 84]],
  [[-12, 66], [-60, 66], [-60, 170], [62, 170]],
  [[62, 170], [106, 170], [106, 112], [168, 112]],
  [[126, 6], [126, 100], [168, 100], [168, 112]],
  [[222, 6], [222, 100], [168, 100]],
  [[-202, 6], [-202, -46]],
  [[-26, 6], [-26, -46]],
  [[182, 6], [182, -46]],
  [[-202, -86], [300, -86]],
  [[-26, -46], [-26, -126]],
  [[-112, -86], [-112, -126]]
];

const KEEPOUT = [
  [-92, 44, 50, 146],
  [-66, 146, 2, 182],
  [-132, 98, -78, 142],
  [66, 52, 272, 186],
  [76, -32, 186, 32],
  [228, -30, 270, 38],
  [-266, -12, -226, 46],
  [-278, -24, -220, 26],
  [-172, -152, -60, -96],
  [-44, -152, 28, -96],
  [330, -8, 364, 18],
  [-330, -20, -278, 48],
  [278, -24, 326, 30],
  [196, -200, 232, -168]
];

const RINGS = [
  [CASTLE[0], CASTLE[1], '#c0392b', 9],
  [ARENA[0], ARENA[1], '#e67e22', 6]
];

const TX = TOWN[0], TZ = TOWN[1];
const fc = (k, x, z) => [k, x, z, Math.atan2(TX - x, TZ - z)];

const TOWN_PROPS = [
  ['mage', TX, TZ - 6, Math.PI, 'npc'],
  ['bCastleBlue', 168, 168, Math.PI],
  fc('bChurch', 126, 158), fc('bTavern', 208, 152),
  fc('bMarket', 132, 136), fc('bBlacksmith', 210, 128),
  fc('bWindmill', 242, 150), fc('bLumber', 244, 116),
  ['bTowerA', 116, 84, Math.PI], ['bTowerA', 226, 84, Math.PI],
  fc('bHomeA', 140, 122), fc('bHomeB', 198, 108),
  fc('bHomeA', 150, 86), fc('bHomeB', 186, 84), fc('bHomeA', 196, 170),
  ['bWell', 168, 134, 0], ['pfFlowers', 160, 134, 0], ['pfFlowersT', 176, 134, 0.5],
  ['flagNL', 154, 162, 0], ['flagNL', 182, 162, 0],
  ['pfSign', 162, 96, Math.PI], ['skCampfirePit', 168, 92, 0], ['skBedroll', 174, 90, 0.6],
  ['skWorkbenchAnvil', 200, 120, Math.PI / 2], ['barrel', 216, 138, 0], ['crate', 212, 142, 0.4],
  ['barrel', 200, 146, 0], ['crateB', 204, 144, 0.3],
  ['crate', 124, 132, 0.2], ['crateB', 128, 130, 0.5], ['skBox', 138, 132, 0],
  ['skChest', 172, 160, Math.PI], ['pfHedge', 148, 150, Math.PI / 2], ['pfHedge', 148, 142, Math.PI / 2],
  ['tree', 112, 98, 0], ['tree', 116, 148, 0], ['pfPine', 112, 172, 0], ['pfPine', 226, 172, 0],
  ['tree', 186, 150, 0], ['tree', 152, 150, 0],
  ['pine', 246, 92, 0], ['pine', 254, 100, 0], ['tree', 240, 86, 0], ['pfPine', 252, 88, 0], ['tree', 248, 106, 0], ['pine', 234, 96, 0],
  ...at('npcPink', 'npc', [[176, 124, Math.PI]]),
  ...at('chicken', 'npc', [[158, 126, 0]]),
  ...at('dog', 'npc', [[192, 116, 0]]),
  ...at('cat', 'npc', [[146, 128, 0]]),
  ...at('npcGreen', 'npc', [[162, 148, 0]]),
  ...at('mush', 'npc', [[182, 140, 0]])
];

const PLACE = [
  ...castle(CASTLE[0], CASTLE[1]),
  ...npcTo('chicken', 6, 58, CASTLE[0], 84),
  ...TOWN_PROPS,
  ['barbarian', ARENA[0], ARENA[1], Math.PI, 'dummy'],
  ['target', 102, -21, Math.PI], ['target', 132, -24, Math.PI], ['target', 162, -21, Math.PI],
  ['target', 96, 21, Math.PI], ['target', 168, 21, Math.PI],
  ['tent', 186, -36, 2.5], ['barrel', 177, -36, 0], ['crate', 181, -40, 0.5],
  ...npcTo('dog', 177, -27, ARENA[0], ARENA[1]),
  ...npcTo('mush', 33, 18, 0, 2),
  ['tent', 250, 18, 0.2], ['tent', 252, -24, -0.2], ['flagPL', 240, 36, 0], ['barrel', 266, 17, 0], ['crate', 254, -8, 0.4],
  ['tent', -250, 30, 0.6], ['tent', -238, 12, -0.4], ['barrel', -244, 18, 0], ['platform', -258, -18, 0.3], ['crate', -254, -10, 0],
  ['houseL', -150, -104, Math.PI], ['barrel', -130, -100, 0], ['crate', -124, -102, 0.7], ['crateB', -118, -100, 0.2],
  ['houseL', 150, -104, Math.PI], ['barrel', 130, -100, 0], ['crate', 124, -102, 0.3], ['crateB', 170, -100, 0.5],
  ['barrel', -34, -108, 0], ['crate', -28, -110, 0.5], ['barrel', 20, -106, 0], ['crate', 24, -110, 0.2],
  ['tent', 250, -70, 0.8], ['barrel', 240, -72, 0], ['crate', 258, -74, 0.4],
  ...npcTo('npcGreen', -60, -100, -112, -128),
  ...npcTo('mush', 90, -100, -8, -128),
  ['mastL', -160, -127, 0], ['mastL', -72, -127, 0.5], ['mastL', -160, -145, 1], ['mastL', -72, -145, 0],
  ['flagPL', -150, -127, 0], ['flagPL', -82, -127, 0],
  ['barrel', -98, -132, 0], ['crate', -92, -136, 0.4], ['crateB', -130, -136, 1], ['barrel', -136, -130, 0],
  ['mastL', -36, -127, 1], ['mastL', 20, -127, 0], ['mastL', -36, -141, 0],
  ['flagPL', -24, -127, 0], ['flagPL', 8, -127, 0], ['barrel', 0, -134, 0], ['crate', -20, -136, 0.3],
  ['mastL', 340, 10, 0], ['mastL', 356, 10, 0], ['flagPL', 348, 10, 0], ['barrel', 346, 18, 0],
  ['ship', -124, -178, 0], ['shipL', -98, -176, 0], ['ship', -20, -166, 0], ['shipL', 6, -168, 0],
  ['wreck', 90, -160, 0.5], ['shipL', 356, -14, Math.PI / 2], ['ship', -350, -30, Math.PI / 2],
  ...lighthouse(214, -184),
  ['seaB', 192, -176, 0], ['seaA', 238, -192, 1], ['seaC', 198, -202, 2], ['seaA', 230, -168, 3],
  ['palmDS', 204, -176, 0], ['grass', 224, -182, 0], ['grass', 208, -194, 1],
  ['palmDS', -286, -172, 0], ['seaB', -298, -178, 0], ['seaA', -276, -168, 2],
  ['palmStr', 298, -156, 0], ['seaB', 306, -160, 1], ['rockSAL', 290, -152, 0],
  ['tent', -314, 96, 0.5], ['barrel', -306, 92, 0], ['crate', -320, 100, 0.3], ['palmDB', -310, 104, 0], ['rockSBL', -322, 90, 1],
  ['seaA', -344, -20, 0], ['seaB', -352, 70, 1], ['seaC', -340, 150, 2], ['seaA', -346, -110, 3],
  ['seaB', 330, -100, 1], ['seaC', 346, 60, 2],
  ['seaA', -250, -200, 0], ['seaC', -40, -212, 1], ['seaB', 110, -226, 2], ['seaA', 300, -232, 3],
  ['seaB', -90, -222, 4], ['seaC', 340, 170, 5], ['seaA', -330, 200, 6],
  ['seaB', -300, -120, 2], ['seaA', 260, -130, 1], ['seaB', -200, -190, 3], ['seaC', 150, -200, 0]
];

const SCATTER = [
  ['pine', 9, -236, 60, -176, 184, 11], ['tree', 5, -236, 60, -176, 184, 23],
  ['pine', 8, -300, -40, -252, 44, 21], ['tree', 4, -300, -40, -252, 44, 25],
  ['pine', 5, -250, -46, 40, -34, 33], ['pine', 5, 70, -46, 300, -34, 34],
  ['rockB', 3, -250, -46, 300, -34, 35], ['rockC', 3, -250, -46, 300, -34, 36],
  ['pine', 6, 298, -40, 312, 40, 37], ['tree', 3, 298, -40, 312, 40, 38],
  ['pine', 3, -70, -40, -30, -20, 39], ['pine', 3, 70, -40, 110, -20, 40],
  ['palmStr', 6, -290, -72, 330, -56, 41], ['palmDS', 6, -290, -72, 330, -56, 42],
  ['palmDB', 4, -290, -72, 330, -56, 43], ['palmBend', 4, -290, -72, 330, -56, 44],
  ['rockSA', 3, -290, -122, 330, -100, 45], ['rockSB', 3, -290, -122, 330, -100, 46], ['rockSC', 3, -290, -122, 330, -100, 47],
  ['grass', 24, -290, -100, 330, -60, 52], ['grass', 16, -250, -44, 300, 40, 53]
];

const ZONES = [
  { name: 'โซนบอส (ปราสาท)', x: CASTLE[0], z: CASTLE[1], r: 62 },
  { name: 'โซน NPC / สุ่มผล', x: TOWN[0], z: TOWN[1], r: 100 },
  { name: 'ที่ราบสูงตะวันตก', x: -110, z: 118, r: 90 },
  { name: 'แม่น้ำกลาง', x: 56, z: 0, r: 30 },
  { name: 'โซนทดสอบสกิล', x: ARENA[0], z: ARENA[1], r: 62 },
  { name: 'ทุ่งตะวันออก', x: 262, z: 0, r: 56 },
  { name: 'จุดเกิดมอนสเตอร์ฝั่งซ้าย', x: -300, z: 12, r: 58 },
  { name: 'จุดเกิดมอนสเตอร์ฝั่งขวา', x: 300, z: 12, r: 58 },
  { name: 'ทุ่งมอนสเตอร์', x: -100, z: -6, r: 80 },
  { name: 'ชายหาด', x: 0, z: -95, r: 330 }
];
