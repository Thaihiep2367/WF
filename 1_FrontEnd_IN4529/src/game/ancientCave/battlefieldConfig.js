export const BattlefieldConfig = {
  MAP: {
    tileSize: 32,
    cols: 30,
    rows: 22,
    minSpawnPlayerDist: 112,
    minSpawnMonsterGap: 36
  },

  PLAYER_COMBAT: {
    attackDamage: 3,
    critChance: 0.22,
    critMultiplier: 1.75,
    attackRange: 46,
    attackArcRad: 1.65,
    attackCooldown: 0.36,
    knockbackForce: 165,
    invulnDuration: 0.72,
    poisonDuration: 3.0,
    poisonTickInterval: 0.85,
    poisonTickDamage: 1,
    meleeFxId: 'melee/sword-slash',
    comboResetSec: 0.95,
    meleeCombo: [
      { fxId: 'melee/sword-slash', dmgMult: 1.0, range: 46, arcRad: 1.65, cooldown: 0.3, pushMult: 1.0, fullCircle: false },
      { fxId: 'melee/spear-sweep', dmgMult: 1.18, range: 52, arcRad: 2.1, cooldown: 0.32, pushMult: 1.15, fullCircle: false },
      {
        fxId: 'melee/spin-slash',
        dmgMult: 1.6,
        range: 58,
        arcRad: Math.PI * 2,
        cooldown: 0.46,
        pushMult: 1.6,
        fullCircle: true,
        label: 'XOÁY!'
      }
    ],
    ranger: {
      cooldown: 0.28,
      arrowSpeed: 315,
      arrowRange: 215,
      damage: 3,
      critChance: 0.28,
      trickbowSpreadRad: 0.21
    },
    soulPerHit: 4,
    soulPerKill: 15,
    maxSouls: 100
  },

  DODGE: {
    duration: 0.24,
    invulnSec: 0.3,
    speed: 275,
    cooldown: 1.25,
    postRollBuffSec: 1.25
  },

  ARTIFACTS: [
    {
      id: 'frost_nova',
      keyNum: 1,
      icon: '❄️',
      name: 'Bùa Băng',
      cost: 25,
      cooldown: 7.0,
      radius: 96,
      damage: 5,
      slowSec: 3.5,
      delaySec: 0.38
    },
    {
      id: 'death_cap',
      keyNum: 2,
      icon: '🍄',
      name: 'Nấm Tốc',
      cost: 20,
      cooldown: 9.0,
      duration: 5.5,
      speedMult: 1.38,
      atkCooldownMult: 0.58
    },
    {
      id: 'divine_shield',
      keyNum: 3,
      icon: '🛡️',
      name: 'Khiên Thần',
      cost: 30,
      cooldown: 11.0,
      duration: 6.0,
      shieldHp: 4,
      pushRadius: 68
    }
  ],

  MONSTERS: {
    cave_spider: {
      id: 'cave_spider',
      name: 'Nhện Hang',
      role: 'Nhanh, đi theo nhóm',
      maxHp: 11,
      damage: 1,
      poisonDamage: 1,
      speed: 62,
      chaseSpeed: 94,
      leapSpeed: 225,
      detectRange: 175,
      loseRange: 270,
      packAlertRadius: 125,
      attackRange: 102,
      leapRange: 64,
      telegraphSec: 0.48,
      cooldownSec: 1.35,
      radius: 11,
      spriteSize: 46,
      goldMin: 12,
      goldMax: 20,
      expReward: 22,
      dropRates: {
        gold: 1.0,
        heart: 0.25,
        seed: 0.18
      },
      assets: {
        idle: '/assets/ancient_cave/monsters/cave_spider/idle.png'
      }
    },
    skeleton_swordsman: {
      id: 'skeleton_swordsman',
      name: 'Xương Kiếm Sĩ',
      role: 'Cận chiến có khiên',
      maxHp: 18,
      damage: 2,
      speed: 52,
      chaseSpeed: 74,
      lungeSpeed: 195,
      detectRange: 190,
      loseRange: 300,
      packAlertRadius: 110,
      attackRange: 56,
      telegraphSec: 0.52,
      cooldownSec: 1.45,
      radius: 12,
      spriteSize: 48,
      goldMin: 18,
      goldMax: 28,
      expReward: 32,
      dropRates: {
        gold: 1.0,
        heart: 0.3,
        seed: 0.2
      },
      assets: {
        idle: '/assets/ancient_cave/monsters/skeleton_swordsman/idle.png'
      }
    },
    shadow_mage: {
      id: 'shadow_mage',
      name: 'Pháp Sư Bóng Tối',
      role: 'Tầm xa & Bẫy ma thuật',
      maxHp: 14,
      damage: 2,
      speed: 50,
      chaseSpeed: 68,
      preferredMinDist: 86,
      preferredMaxDist: 158,
      detectRange: 225,
      loseRange: 330,
      packAlertRadius: 120,
      attackRange: 185,
      telegraphSec: 0.65,
      cooldownSec: 1.85,
      radius: 11,
      spriteSize: 48,
      goldMin: 22,
      goldMax: 34,
      expReward: 38,
      dropRates: {
        gold: 1.0,
        heart: 0.25,
        seed: 0.25
      },
      assets: {
        idle: '/assets/ancient_cave/monsters/shadow_mage/idle.png'
      }
    },
    explosive_shroom: {
      id: 'explosive_shroom',
      name: 'Nấm Nổ Cảm Tử',
      role: 'Cảm tử vòng nổ rộng',
      maxHp: 12,
      damage: 2,
      friendlyFireDmg: 4,
      speed: 58,
      chaseSpeed: 102,
      detectRange: 185,
      loseRange: 280,
      packAlertRadius: 100,
      attackRange: 44,
      blastRadius: 56,
      telegraphSec: 0.85,
      cooldownSec: 1.0,
      radius: 11,
      spriteSize: 44,
      goldMin: 16,
      goldMax: 24,
      expReward: 28,
      dropRates: {
        gold: 1.0,
        heart: 0.2,
        seed: 0.22
      },
      assets: {
        idle: '/assets/ancient_cave/monsters/explosive_shroom/idle.png'
      }
    },
    stone_dragon_boss: {
      id: 'stone_dragon_boss',
      name: 'Rồng Đá Cổ Đại',
      role: 'BOSS 2 Pha',
      isBoss: true,
      maxHp: 95,
      damage: 2,
      heavyDamage: 3,
      speed: 44,
      chaseSpeed: 64,
      detectRange: 340,
      loseRange: 640,
      packAlertRadius: 0,
      attackRange: 180,
      telegraphSec: 0.78,
      cooldownSec: 1.55,
      radius: 22,
      spriteSize: 74,
      goldMin: 90,
      goldMax: 120,
      expReward: 120,
      dropRates: {
        gold: 1.0,
        heart: 1.0,
        seed: 1.0
      },
      assets: {
        idle: '/assets/ancient_cave/monsters/stone_dragon_boss/idle.png'
      }
    }
  },

  WAVES: [
    {
      wave: 1,
      title: 'Đợt 1: Nhện Hang & Xương Trinh Sát',
      groups: [
        { type: 'cave_spider', count: 3, groupRadius: 36 },
        { type: 'skeleton_swordsman', count: 1, groupRadius: 24 }
      ]
    },
    {
      wave: 2,
      title: 'Đợt 2: Phục Kích Bóng Tối',
      groups: [
        { type: 'skeleton_swordsman', count: 2, groupRadius: 34 },
        { type: 'shadow_mage', count: 2, groupRadius: 42 },
        { type: 'cave_spider', count: 2, groupRadius: 36 }
      ]
    },
    {
      wave: 3,
      title: 'Đợt 3: Bão Nấm Nổ & Pháp Sư',
      groups: [
        { type: 'explosive_shroom', count: 3, groupRadius: 44 },
        { type: 'shadow_mage', count: 2, groupRadius: 42 },
        { type: 'skeleton_swordsman', count: 2, groupRadius: 36 }
      ]
    },
    {
      wave: 4,
      title: 'Đợt 4: 🐉 BOSS RỒNG ĐÁ CỔ ĐẠI',
      groups: [
        { type: 'stone_dragon_boss', count: 1, groupRadius: 20 },
        { type: 'cave_spider', count: 2, groupRadius: 56 }
      ]
    }
  ],

  REWARD_CHEST: {
    goldBonus: 120,
    expBonus: 110,
    healFull: true,
    seedReward: { key: 'pumpkin', qty: 1 },
    rareSeeds: [
      { key: 'dragon_fruit', qty: 1 },
      { key: 'frost_berry', qty: 1 }
    ],
    grantEnchantDraft: true
  }
};
