const CFG = {
  base: 'assets/',
  faceOffset: 0,
  speed: 9,
  cell: 4,
  lv: { ',': 0, g: 3, h: 6, A: 6, p: 0 },
  step: 3,
  cam: { fov: Math.PI / 2, pitch: 39, dist: 14 },
  scale: 1,
  fenceStep: 1,
  farFreeze: 90,
  pathW: 5,
  seaSize: 1600,
  farClip: 900,
  anims: [
    'characters/Rig_Medium_General.glb',
    'characters/Rig_Medium_MovementBasic.glb',
    'characters/Rig_Medium_MovementAdvanced.glb',
    'weapon/Rig_Medium_CombatMelee.glb',
    'characters/Rig_Medium_CombatRanged.glb'
  ],
  stamina: {
    max: 1000,
    regen: 28,
    regenDelay: 0.31,
    dashCost: 15,
    hud: { left: 16, top: 52, width: 190, height: 12 }
  },
  display: {
    landscape: true,
    fullscreen: 'auto',
    lockOrientation: true,
    button: true
  },
  player: {
    hp: 100,
    regen: 0,
    regenPct: 0.05,
    regenDelay: 5,
    iframe: 0.5,
    respawn: 3,
    spawn: { x: 0, z: 0 },
    stats: { power: 1, defense: 0 },
    hud: { left: 16, top: 28, width: 190, height: 16 },
    debugKeys: false
  },
  playerStats: {
    pointsPerLevel: 3,
    perPoint: { staminaMax: 5, meleeDamage: 5, maxHp: 5, fruitDamage: 5, swordDamage: 5 },
    weaponClass: { dagger: 'melee', dualAxe: 'melee', sword: 'sword' },
    debugLevelUp: true,
    more: { right: 10, top: 56 }
  },
  combat: {
    weapon: 'dagger',
    hotbar: ['dagger', 'sword', 'dualAxe'],
    autoAim: true,
    button: true,
    keys: { light: ['KeyJ'], heavy: ['KeyK'] },
    specialKeys: { z: ['KeyZ'], x: ['KeyX'] },
    weapons: {
      dagger: {
        special: {
          z: {
            type: 'sonicDash',
            name: 'Sonic Dash',
            cooldown: 6,
            cost: 40,
            dash: { distance: 12, duration: 0.26, iframe: 0.26 },
            hitRadius: 1.5,
            aimRange: 14,
            aimArc: 80,
            boomSpacing: 1.5,
            barrage: { duration: 0.75, tickInterval: 0.125, tickMult: 0.8, stun: 0.75 }
          },
          x: {
            type: 'slashBarrage',
            name: 'Slash Barrage',
            cooldown: 14,
            cost: 120,
            range: 8,
            maxTargets: 6,
            duration: 3,
            hitInterval: 0.25,
            tickMult: 0.5,
            stun: 3.6,
            finalMult: 6,
            finalRadius: 5,
            finisherDelay: 0.4,
            impactDelay: 0.12,
            finisherTail: 0.6
          }
        }
      },
      sword: {
        special: {
          z: {
            type: 'piercingBeam',
            name: 'Piercing Beam',
            cooldown: 8,
            cost: 60,
            length: 26,
            width: 1.5,
            beamMult: 3,
            explosion: { radius: 5.5, mult: 4, delay: 0.06 }
          },
          x: {
            type: 'crescentWave',
            name: 'Crescent Wave',
            cooldown: 12,
            cost: 100,
            range: 40,
            speed: 30,
            mult: 5,
            knock: { dist: 2.2, dur: 0.28 },
            height: 6.5
          }
        }
      },
      dualAxe: {
        models: [
          { path: 'weapon/axe_1handed.gltf', slot: 'handslot.r', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 },
          { path: 'weapon/axe_1handed.gltf', slot: 'handslot.l', pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 }
        ],
        special: {
          z: {
            type: 'stormCyclone',
            name: 'Cyclone Storm',
            cooldown: 18,
            cost: 85,
            lunge: { distance: 3.5, duration: 0.3 },
            radius: 9,
            duration: 3,
            tickInterval: 0.25,
            tickMult: 0.6,
            initialMult: 3,
            stun: true,
            stunPad: 0.15,
            collapse: 1.0,
            shrinkStart: 0.7,
            shrinkTo: 0.45,
            centerDist: 7,
            maxCenter: 12
          },
          x: {
            type: 'radialBurst',
            name: 'Slash Burst',
            cooldown: 15,
            cost: 80,
            crouchTime: 0.55,
            squash: 0.14,
            radius: 13,
            centerOffset: 3,
            rearLimit: 4,
            mult: 5.5,
            knock: { dist: 7, dur: 0.4 }
          }
        }
      }
    },
    skills: {}
  },
  run: {
    mult: 1.5,
    keys: ['ShiftLeft', 'ShiftRight'],
    button: true,
    staminaPerSec: 0
  },
  animSystem: {
    blend: 0.1,
    debugKeys: false,
    states: {}
  },
  dash: {
    distance: 9,
    duration: 0.22,
    keys: ['Space'],
    delay: 0.25,
    buffer: 0.15,
    iframe: 0.18,
    fovKick: 4,
    lean: 0.3
  }
};

const LIGHTING_CONFIG = {
  enabled: true,
  brightness: 1.12,
  debug: false,
  sky: {
    image: 'assets/sky/file_0000000011288207bde778a9ee0a3f6d.png',
    mode: 'panorama',
    yaw: 55,
    pitchScale: 4,
    pitchOffset: 3,
    span: 140,
    bottom: -4,
    tint: [0.98, 1.02, 1.16],
    brightness: 1.16,
    sunGlow: 0
  },
  sun: {
    azimuth: -90,
    elevation: 47,
    color: [1.0, 0.97, 0.74],
    intensity: 2.8
  },
  ambient: {
    intensity: 0.78,
    sky: [0.68, 0.82, 1.0],
    ground: [0.58, 0.54, 0.46]
  },
  shadows: {
    enabled: true,
    size: 2048,
    radius: 95,
    darkness: 0.22,
    filter: 'pcf',
    quality: 'medium',
    bias: 0.0003,
    normalBias: null,
    refreshEvery: 1,
    casterRefresh: 0.25
  },
  casters: {
    characters: true,
    monsters: true,
    props: [
      '^palm',
      '^pine$',
      '^tree$',
      '^tower(L|M)?$',
      '^house(L)?$',
      '^tent$',
      '^mast(L|M)?$',
      '^ship(L)?$',
      '^wreck$',
      '^wall(L|Win)?$',
      '^gateL?$',
      '^tBase(L|M)?$',
      '^tMidW(L|M)?$',
      '^tTop(L|M)?$',
      '^tRoof(L|M)?$',
      '^flag(H|P|N)(L)?$',
      '^platform$',
      '^pirateCastleDoor$',
      '^pirateStructureFence(Sides)?$',
      '^pirateTowerMiddle$',
      '^campLadder$',
      '^campRocks(High|Low|Ramp)$',
      '^skFence(Doorway|Fortified)?$',
      '^skChest$',
      '^skBarrel(Open)?$',
      '^skBox(Large)?(Open)?$'
    ],
    exclude: 'fx|puff|slash|particle|spark|trail|debug|helper|gizmo|hpbar|bar$|^ph$|ring|grip|shadow'
  },
  receivers: {
    terrain: true
  }
};
