const MON_DIR = {
  blob: 'monster/blob/',
  big: 'monster/big/',
  fly: 'monster/flying/'
};

const MON_FACE = 0;

const SIZE = {
  npc: 0.6,
  mini: 0.7,
  large: 0.95,
  sub: 1.8,
  boss: 3
};

const MON = {
  mush: ['blob', 'Mushnub', SIZE.npc, 0, 0.5],
  npcPink: ['blob', 'PinkBlob', SIZE.npc, 0, 0.5],
  npcGreen: ['blob', 'GreenBlob', SIZE.npc, 0, 0.5],
  cat: ['blob', 'Cat', SIZE.npc, 0, 0.4],
  dog: ['blob', 'Dog', SIZE.npc, 0, 0.4],
  chicken: ['blob', 'Chicken', SIZE.npc, 0, 0.4],
  pink: ['blob', 'PinkBlob', SIZE.mini],
  gblob: ['blob', 'GreenBlob', SIZE.mini],
  fish: ['blob', 'Fish', SIZE.mini],
  birb: ['blob', 'Birb', SIZE.mini],
  pigeon: ['blob', 'Pigeon', SIZE.mini],
  spiky: ['blob', 'GreenSpikyBlob', SIZE.mini],
  mushE: ['blob', 'Mushnub_Evolved', SIZE.mini],
  cactoro: ['blob', 'Cactoro', SIZE.mini],
  alien: ['blob', 'Alien', SIZE.mini],
  orcB: ['blob', 'Orc', SIZE.mini],
  ninjaB: ['blob', 'Ninja', SIZE.mini],
  wizard: ['blob', 'Wizard', SIZE.mini],
  ghost: ['fly', 'Ghost', SIZE.mini, 1],
  ghostSkull: ['fly', 'Ghost_Skull', SIZE.mini, 1],
  demonF: ['fly', 'Demon', SIZE.mini, 1],
  hywirl: ['fly', 'Hywirl', SIZE.mini, 1],
  squidle: ['fly', 'Squidle', SIZE.mini, 1],
  glub: ['fly', 'Glub', SIZE.mini, 0.8],
  goleling: ['fly', 'Goleling', SIZE.mini, 0.8],
  yeti: ['big', 'Yeti', SIZE.large],
  orcL: ['big', 'Orc', SIZE.large],
  ninjaL: ['big', 'Ninja', SIZE.large],
  cactoroL: ['big', 'Cactoro', SIZE.large],
  alienL: ['big', 'Alien', SIZE.large],
  frog: ['big', 'Frog', SIZE.large],
  bunny: ['big', 'Bunny', SIZE.large],
  monkroose: ['big', 'Monkroose', SIZE.large],
  demon: ['big', 'Demon', SIZE.sub],
  blueDemon: ['big', 'BlueDemon', SIZE.sub],
  alpakingE: ['fly', 'Alpaking_Evolved', SIZE.sub * 0.8, 1.8],
  armabeeE: ['fly', 'Armabee_Evolved', SIZE.sub * 0.8, 1.8],
  golelingE: ['fly', 'Goleling_Evolved', SIZE.sub * 0.8, 1.5],
  dragonE: ['fly', 'Dragon_Evolved', SIZE.sub, 2.2],
  kingMush: ['big', 'MushroomKing', SIZE.boss * 1.1],
  dino: ['big', 'Dino', SIZE.boss],
  orcSkull: ['big', 'Orc_Skull', SIZE.boss * 0.95],
  tribal: ['big', 'Tribal', SIZE.boss * 0.9]
};

if (typeof PREFABS !== 'undefined') {
  for (const [k, [d, n, s, hv, r]] of Object.entries(MON)) {
    PREFABS[k] = {
      f: MON_DIR[d] + n + '.gltf',
      s,
      mon: true,
      fo: MON_FACE,
      hover: hv || 0,
      ...(r ? { r } : {})
    };
  }
}
