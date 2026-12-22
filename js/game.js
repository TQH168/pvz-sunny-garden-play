/* 植物大战僵尸 · 晴空保卫战 — 游戏主逻辑与渲染
 * 经典脚本，无构建步骤、无外部依赖，可直接 file:// 打开。
 */
(function () {
  'use strict';

  // ===========================================================================
  // 基础常量
  // ===========================================================================
  const canvas = document.getElementById('gameCanvas');
  const shell = document.getElementById('gameShell');
  const srStatus = document.getElementById('srStatus');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const SPR = window.PVZSprites;
  const SFX = new window.PVZAudio();

  const W = 1440;
  const H = 810;
  const TAU = Math.PI * 2;
  const ROWS = 6;
  const COLS = 11;
  const GRID_X = 170;
  const GRID_Y = 246;
  const COL_W = 105;
  const ROW_H = 86;
  const GRID_R = GRID_X + COLS * COL_W; // 1325
  const GRID_B = GRID_Y + ROWS * ROW_H; // 762
  const MOWER_X = 124;
  const MOWER_TRIGGER = 148;
  const LOSS_X = 94;
  const PREP_TIME = 12;
  const SUN_FLY_X = 42;
  const SUN_FLY_Y = 52;
  const STORAGE_KEY = 'pvz-sunny-defense-v1';
  const PARAMS = new URLSearchParams(location.search);
  const DEBUG = PARAMS.has('debug');

  const FONT_CN = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif';

  // ===========================================================================
  // 数据表
  // ===========================================================================
  const PLANT_DEFS = [
    {
      key: 'sunflower', name: '向日葵', cost: 50, cd: 5, hp: 300,
      desc: '草坪的经济支柱',
      long: '每隔 7.5 秒生产 25 阳光，越早种下越划算。'
    },
    {
      key: 'peashooter', name: '豌豆射手', cost: 100, cd: 5, hp: 300,
      desc: '向前方发射豌豆',
      long: '每 1.35 秒发射一颗豌豆，每颗造成 20 点伤害。'
    },
    {
      key: 'wallnut', name: '坚果墙', cost: 50, cd: 14, hp: 1600,
      desc: '皮厚耐啃的前排肉盾',
      long: '拥有 1600 点生命，为后排射手争取大量时间。'
    },
    {
      key: 'snowpea', name: '寒冰射手', cost: 175, cd: 8, hp: 300,
      desc: '发射冰豌豆减速僵尸',
      long: '每颗冰豌豆造成 20 点伤害，并让僵尸减速 50%，持续约 3 秒。'
    },
    {
      key: 'repeater', name: '双发豌豆', cost: 200, cd: 9, hp: 300,
      desc: '一次发射两颗豌豆',
      long: '每轮连续射出两颗豌豆，火力翻倍，适合放在受压迫的一行。'
    },
    {
      key: 'cherry', name: '樱桃炸弹', cost: 150, cd: 18, hp: 300,
      desc: '炸掉周围 3×3 的僵尸',
      long: '种下后约 0.9 秒爆炸，对周围三行三列内的僵尸造成 1600 点伤害。'
    },
    {
      key: 'potatomine', name: '土豆地雷', cost: 25, cd: 12, hp: 300,
      desc: '埋伏爆炸的廉价陷阱',
      long: '种下约 5 秒后进入待发状态；僵尸靠近时会引爆，对触发者造成 1800 点伤害并消耗自身。'
    },
    {
      key: 'kernelpult', name: '玉米投手', cost: 150, cd: 7, hp: 300,
      desc: '抛射玉米，黄油定身',
      long: '每 2.2 秒向本行最靠前的僵尸抛射玉米；每第 4 发是黄油，造成 40 伤害并定身 1.6 秒（BOSS 免疫定身）。'
    },
    {
      key: 'jalapeno', name: '火爆辣椒', cost: 125, cd: 20, hp: 300,
      desc: '烧尽一整行的僵尸',
      long: '种下约 0.85 秒后引爆，对同一行所有僵尸造成 1600 点伤害，并留下一整行焦痕。'
    },
    {
      key: 'spikeweed', name: '地刺', cost: 75, cd: 8, hp: 300,
      desc: '铺在地上的持续伤害',
      long: '僵尸不会啃咬地刺，而是直接踩过去；每 0.55 秒对经过的僵尸造成 24 点伤害。'
    },
    {
      key: 'magnetshroom', name: '磁力菇', cost: 125, cd: 15, hp: 300,
      desc: '吸走铁桶，削弱重甲',
      long: '待机约 2.5 秒后，每隔 8 秒吸走附近 3 行内一只铁桶僵尸的铁桶（对 BOSS 无效）。'
    }
  ];

  const ZOMBIE_DEFS = {
    basic: { name: '普通僵尸', hp: 230, speed: 19, atk: 32, atkCd: 0.85, armor: 1 },
    flag: { name: '旗帜僵尸', hp: 300, speed: 21, atk: 32, atkCd: 0.85, armor: 1 },
    cone: { name: '路障僵尸', hp: 500, speed: 19, atk: 32, atkCd: 0.85, armor: 0.42 },
    bucket: { name: '铁桶僵尸', hp: 980, speed: 16.5, atk: 36, atkCd: 0.85, armor: 0.38 },
    boss: { name: '僵王博士', hp: 2600, speed: 7.2, atk: 220, atkCd: 1.2, armor: 1, boss: true }
  };

  const DIFFS = {
    easy: {
      key: 'easy', label: '悠闲', hp: 0.82, speed: 0.86, atk: 0.8,
      sunStart: 200, sunMin: 5.2, sunMax: 7.8
    },
    standard: {
      key: 'standard', label: '标准', hp: 1, speed: 1, atk: 1,
      sunStart: 150, sunMin: 6.0, sunMax: 9.0
    }
  };

  // ---- 关卡数据 -------------------------------------------------------------
  // 8 个关卡共用一套规则：每关 3–5 波，第 4 / 6 / 8 关最终波有 BOSS。
  function S(t, type, row) { return { t: t, type: type, row: row }; }
  function WV(name, duration, spawns) {
    return { name: name, duration: duration, spawns: spawns.map(function (s) { return S(s[0], s[1], s[2]); }) };
  }

  const LEVELS = [
    {
      id: 1, key: 'morning', name: '晨光前院', subtitle: '微风拂过第一片草坪',
      theme: 'morning', tag: '入门', tagColor: '#4b9a56', boss: null,
      waves: [
        WV('初来乍到', 20, [[2, 'basic', 2], [7, 'basic', 1], [12, 'basic', 3], [17, 'basic', 4]]),
        WV('摇旗呐喊', 22, [[1, 'flag', 2], [5, 'basic', 0], [9, 'basic', 4], [13, 'basic', 1], [17, 'basic', 3], [20, 'basic', 5]]),
        WV('路障小队', 26, [[1, 'cone', 2], [4, 'basic', 0], [7, 'basic', 5], [10, 'cone', 4], [13, 'basic', 1], [16, 'basic', 3], [19, 'flag', 2], [22, 'cone', 5], [24, 'basic', 0]])
      ]
    },
    {
      id: 2, key: 'meadow', name: '雏菊草甸', subtitle: '花香里藏着更多路障',
      theme: 'meadow', tag: '进阶', tagColor: '#578fb7', boss: null,
      waves: [
        WV('风起草动', 20, [[1, 'basic', 0], [4, 'basic', 3], [8, 'basic', 1], [12, 'basic', 4], [16, 'cone', 2]]),
        WV('旗帜飘扬', 23, [[1, 'flag', 3], [4, 'basic', 0], [7, 'basic', 5], [10, 'cone', 2], [14, 'basic', 1], [18, 'basic', 4], [21, 'cone', 5]]),
        WV('路障派对', 25, [[1, 'cone', 1], [4, 'basic', 4], [7, 'cone', 5], [10, 'basic', 2], [13, 'cone', 0], [16, 'basic', 3], [19, 'basic', 5], [22, 'cone', 4]]),
        WV('草甸守卫战', 28, [[1, 'flag', 2], [3, 'cone', 0], [6, 'basic', 5], [9, 'cone', 3], [12, 'basic', 1], [15, 'basic', 4], [18, 'cone', 2], [21, 'basic', 0], [24, 'cone', 5], [26, 'basic', 3]])
      ]
    },
    {
      id: 3, key: 'pumpkin', name: '南瓜农场', subtitle: '铁桶与路障的丰收季',
      theme: 'pumpkin', tag: '进阶', tagColor: '#bd773b', boss: null,
      waves: [
        WV('南瓜熟了', 20, [[1, 'basic', 1], [4, 'basic', 4], [7, 'cone', 0], [10, 'basic', 3], [13, 'cone', 5], [17, 'basic', 2]]),
        WV('铁桶初现', 24, [[1, 'bucket', 2], [4, 'basic', 5], [8, 'cone', 1], [11, 'basic', 4], [14, 'flag', 3], [18, 'basic', 0], [21, 'cone', 2]]),
        WV('田间混战', 26, [[1, 'cone', 0], [4, 'basic', 3], [7, 'bucket', 5], [10, 'cone', 2], [13, 'basic', 4], [16, 'basic', 1], [19, 'cone', 3], [22, 'bucket', 0], [24, 'basic', 2]]),
        WV('庄园保卫', 30, [[1, 'flag', 4], [3, 'bucket', 1], [6, 'cone', 5], [9, 'basic', 0], [12, 'cone', 2], [15, 'basic', 3], [18, 'bucket', 4], [21, 'basic', 1], [24, 'cone', 0], [26, 'basic', 5], [28, 'cone', 3]])
      ]
    },
    {
      id: 4, key: 'pond', name: '池塘花园', subtitle: '小心池底传来的巨响',
      theme: 'pond', tag: 'BOSS', tagColor: '#b14d5e', boss: { name: '池塘巨王', hp: 2600, minion: 'basic', minionCount: 2, summonEvery: 12, rageEvery: 8, firstSummon: 6, rageSpeed: 1.3 },
      waves: [
        WV('荷叶轻摇', 20, [[1, 'basic', 0], [4, 'basic', 4], [7, 'cone', 2], [10, 'basic', 5], [13, 'cone', 1], [16, 'basic', 3]]),
        WV('池畔来客', 24, [[1, 'flag', 2], [3, 'bucket', 4], [6, 'basic', 0], [9, 'cone', 5], [12, 'basic', 3], [15, 'cone', 1], [18, 'basic', 4], [21, 'cone', 0]]),
        WV('水花四溅', 27, [[1, 'bucket', 1], [4, 'basic', 5], [6, 'cone', 3], [9, 'basic', 0], [12, 'cone', 4], [15, 'bucket', 2], [18, 'basic', 1], [21, 'cone', 5], [23, 'basic', 3], [25, 'cone', 0]]),
        WV('池底巨影', 36, [[0, 'flag', 2], [2, 'cone', 0], [3, 'boss', 3], [7, 'cone', 5], [10, 'bucket', 1], [14, 'basic', 4], [18, 'cone', 2], [22, 'basic', 0], [26, 'bucket', 5], [30, 'cone', 3]])
      ]
    },
    {
      id: 5, key: 'sunflower', name: '向日葵坡', subtitle: '漫山金色，也挡不住尸潮',
      theme: 'sunflower', tag: '进阶', tagColor: '#c69327', boss: null,
      waves: [
        WV('金色斜坡', 22, [[1, 'basic', 1], [4, 'basic', 4], [7, 'cone', 0], [10, 'basic', 3], [13, 'cone', 5], [16, 'basic', 2], [20, 'cone', 4]]),
        WV('花海伏击', 25, [[1, 'flag', 2], [3, 'cone', 5], [6, 'basic', 0], [9, 'bucket', 3], [12, 'basic', 4], [15, 'cone', 1], [18, 'basic', 2], [21, 'flag', 5], [23, 'cone', 0]]),
        WV('烈日炙烤', 28, [[1, 'bucket', 1], [4, 'cone', 3], [7, 'basic', 5], [9, 'bucket', 0], [12, 'basic', 2], [15, 'cone', 4], [18, 'basic', 1], [21, 'bucket', 5], [24, 'cone', 0], [26, 'basic', 3], [27, 'cone', 2]]),
        WV('坡顶大决战', 34, [[1, 'flag', 3], [3, 'bucket', 0], [6, 'cone', 2], [8, 'basic', 5], [10, 'bucket', 4], [13, 'cone', 1], [15, 'basic', 3], [18, 'bucket', 2], [20, 'basic', 0], [22, 'cone', 5], [24, 'basic', 1], [26, 'bucket', 4], [29, 'cone', 3], [31, 'basic', 2], [33, 'cone', 0]])
      ]
    },
    {
      id: 6, key: 'greenhouse', name: '月光温室', subtitle: '玻璃屋顶下，暴君正在苏醒',
      theme: 'greenhouse', tag: 'BOSS', tagColor: '#3d8d83', boss: { name: '温室暴君', hp: 3600, minion: 'cone', minionCount: 2, summonEvery: 11, rageEvery: 7.5, firstSummon: 5.5, rageSpeed: 1.32 },
      waves: [
        WV('玻璃回廊', 22, [[1, 'basic', 0], [4, 'basic', 4], [7, 'cone', 2], [10, 'basic', 5], [12, 'bucket', 1], [15, 'cone', 3], [18, 'basic', 2], [20, 'flag', 4]]),
        WV('温室暗影', 25, [[1, 'cone', 1], [4, 'basic', 5], [7, 'bucket', 3], [10, 'cone', 0], [13, 'basic', 4], [16, 'cone', 2], [19, 'basic', 1], [21, 'bucket', 5], [23, 'cone', 4], [24, 'basic', 0]]),
        WV('藤蔓警戒', 28, [[1, 'flag', 2], [3, 'bucket', 0], [5, 'cone', 4], [8, 'basic', 1], [10, 'cone', 5], [13, 'bucket', 3], [16, 'basic', 2], [18, 'cone', 0], [21, 'basic', 4], [23, 'bucket', 1], [25, 'cone', 5], [27, 'basic', 3]]),
        WV('温室暴君', 38, [[0, 'flag', 4], [2, 'cone', 1], [3, 'boss', 2], [6, 'bucket', 5], [9, 'cone', 0], [12, 'basic', 3], [15, 'cone', 4], [18, 'bucket', 1], [22, 'basic', 5], [26, 'cone', 2], [30, 'basic', 0], [34, 'bucket', 4]])
      ]
    },
    {
      id: 7, key: 'cloud', name: '云端高台', subtitle: '风暴前夜，守住最后的高地',
      theme: 'cloud', tag: '高强度', tagColor: '#4f8fb5', boss: null,
      waves: [
        WV('云梯初战', 22, [[1, 'basic', 0], [3, 'cone', 3], [6, 'basic', 5], [9, 'cone', 1], [12, 'basic', 4], [15, 'bucket', 2], [18, 'cone', 0], [20, 'basic', 3]]),
        WV('高台风起', 25, [[1, 'flag', 5], [3, 'basic', 1], [5, 'cone', 4], [8, 'bucket', 0], [11, 'basic', 3], [14, 'cone', 2], [17, 'basic', 5], [20, 'bucket', 1], [23, 'cone', 4], [24, 'basic', 0]]),
        WV('云中伏击', 27, [[1, 'cone', 2], [4, 'bucket', 4], [6, 'basic', 0], [9, 'cone', 1], [11, 'basic', 5], [14, 'bucket', 3], [17, 'cone', 0], [19, 'basic', 4], [22, 'cone', 2], [24, 'basic', 1], [26, 'bucket', 5]]),
        WV('风暴前夜', 30, [[1, 'flag', 3], [3, 'bucket', 1], [5, 'cone', 5], [7, 'basic', 0], [10, 'bucket', 2], [12, 'cone', 4], [15, 'basic', 1], [17, 'bucket', 3], [20, 'cone', 0], [22, 'basic', 5], [24, 'cone', 2], [26, 'bucket', 4], [28, 'basic', 3]]),
        WV('云端决战', 36, [[0, 'flag', 2], [2, 'bucket', 0], [4, 'cone', 5], [6, 'basic', 3], [8, 'bucket', 4], [10, 'cone', 1], [12, 'bucket', 2], [15, 'basic', 5], [17, 'cone', 0], [19, 'bucket', 3], [21, 'basic', 4], [23, 'cone', 1], [25, 'bucket', 5], [28, 'cone', 2], [30, 'basic', 0], [32, 'bucket', 4], [34, 'cone', 3]])
      ]
    },
    {
      id: 8, key: 'storm', name: '风暴之巅', subtitle: '终极僵王降临，草坪的最后一战',
      theme: 'storm', tag: '最终 BOSS', tagColor: '#7a3c74', boss: { name: '终极僵王', hp: 5200, minion: 'cone', minionCount: 2, summonEvery: 11, rageEvery: 7, firstSummon: 5.5, rageSpeed: 1.36 },
      waves: [
        WV('风暴前哨', 22, [[1, 'basic', 0], [3, 'cone', 2], [5, 'basic', 4], [8, 'cone', 5], [10, 'bucket', 1], [13, 'basic', 3], [16, 'cone', 0], [18, 'basic', 2], [20, 'bucket', 4]]),
        WV('雷电交加', 25, [[1, 'flag', 3], [3, 'bucket', 5], [5, 'cone', 1], [7, 'basic', 4], [10, 'cone', 0], [12, 'bucket', 2], [15, 'basic', 5], [17, 'cone', 3], [19, 'bucket', 1], [22, 'cone', 4], [24, 'basic', 0]]),
        WV('黑云压境', 28, [[1, 'bucket', 0], [3, 'cone', 4], [5, 'basic', 2], [7, 'bucket', 5], [10, 'cone', 1], [12, 'bucket', 3], [15, 'basic', 4], [17, 'cone', 0], [19, 'bucket', 2], [21, 'basic', 5], [23, 'cone', 3], [25, 'bucket', 1], [27, 'basic', 4]]),
        WV('最后的高地', 32, [[1, 'flag', 2], [3, 'bucket', 4], [5, 'cone', 0], [7, 'bucket', 2], [9, 'basic', 5], [11, 'cone', 3], [13, 'bucket', 1], [15, 'basic', 4], [17, 'cone', 2], [19, 'bucket', 0], [21, 'basic', 5], [23, 'cone', 3], [25, 'bucket', 4], [27, 'basic', 1], [29, 'cone', 0], [31, 'bucket', 5]]),
        WV('风暴终焉', 44, [[0, 'flag', 3], [2, 'cone', 1], [3, 'boss', 2], [6, 'bucket', 5], [9, 'cone', 0], [12, 'bucket', 4], [15, 'cone', 3], [18, 'basic', 1], [21, 'bucket', 2], [24, 'cone', 5], [27, 'bucket', 4], [30, 'cone', 2], [33, 'bucket', 1], [36, 'cone', 3], [39, 'bucket', 5], [42, 'basic', 0]])
      ]
    }
  ];

  LEVELS.forEach(function (level) {
    level.totalWaveTime = level.waves.reduce(function (sum, wave) { return sum + wave.duration; }, 0);
    level.totalZombies = level.waves.reduce(function (sum, wave) { return sum + wave.spawns.length; }, 0);
  });

  // ===========================================================================
  // 小工具
  // ===========================================================================
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function easeOutCubic(t) { const p = 1 - clamp(t, 0, 1); return 1 - p * p * p; }
  function easeInOutQuad(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return c;
  }
  function fmtTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  function cellX(col) { return GRID_X + col * COL_W + COL_W / 2; }
  function rowTop(row) { return GRID_Y + row * ROW_H; }
  function rowBase(row) { return rowTop(row) + 84; }
  function idxOf(row, col) { return row * COLS + col; }
  function hashL(c, r, k) {
    let n = (Math.imul(c + 17, 374761393) + Math.imul(r + 31, 668265263) + Math.imul(k + 7, 1442695041)) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
    n = (n ^ (n >>> 16)) >>> 0;
    return n / 4294967296;
  }
  function announce(text) {
    if (srStatus) srStatus.textContent = text;
  }

  // ===========================================================================
  // 本地存档（容错处理）
  // ===========================================================================
  function defaultPrefs() {
    return {
      difficulty: 'standard', muted: false,
      best: { easy: 0, standard: 0 },
      wins: { easy: 0, standard: 0 },
      levelBest: { easy: {}, standard: {} },
      levelCleared: { easy: {}, standard: {} }
    };
  }
  function loadPrefs() {
    const base = defaultPrefs();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return base;
      if (DIFFS[p.difficulty]) base.difficulty = p.difficulty;
      base.muted = !!p.muted;
      if (p.best && typeof p.best === 'object') {
        base.best.easy = Math.max(0, Number(p.best.easy) || 0);
        base.best.standard = Math.max(0, Number(p.best.standard) || 0);
      }
      if (p.wins && typeof p.wins === 'object') {
        base.wins.easy = Math.max(0, Math.floor(Number(p.wins.easy) || 0));
        base.wins.standard = Math.max(0, Math.floor(Number(p.wins.standard) || 0));
      }
      ['easy', 'standard'].forEach(function (d) {
        const lb = p.levelBest && p.levelBest[d];
        if (lb && typeof lb === 'object') {
          Object.keys(lb).forEach(function (id) {
            const v = Number(lb[id]);
            if (Number.isFinite(v) && v > 0) base.levelBest[d][id] = v;
          });
        }
        const lc = p.levelCleared && p.levelCleared[d];
        if (lc && typeof lc === 'object') {
          Object.keys(lc).forEach(function (id) {
            if (lc[id]) base.levelCleared[d][id] = true;
          });
        }
        // 旧版（单关卡 8 波）纪录迁移为第 1 关通关 / 最佳纪录
        if (Object.keys(base.levelCleared[d]).length === 0 && base.wins[d] > 0) {
          base.levelCleared[d]['1'] = true;
          if (base.best[d] > 0) base.levelBest[d]['1'] = base.best[d];
        }
      });
    } catch (err) { /* 忽略损坏的本地存档 */ }
    return base;
  }
  function savePrefs() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (err) { /* ignore */ }
  }
  const prefs = loadPrefs();
  SFX.muted = !!prefs.muted;

  // ===========================================================================
  // 状态
  // ===========================================================================
  function createState(difficulty, screen, levelIndex) {
    const diffKey = DIFFS[difficulty] ? difficulty : 'standard';
    const diff = DIFFS[diffKey];
    const idx = clamp(Number(levelIndex) || 0, 0, LEVELS.length - 1);
    const level = LEVELS[idx];
    return {
      screen: screen || 'menu',
      difficulty: diffKey,
      levelIndex: idx,
      level: level,
      waves: level.waves,
      totalWaveTime: level.totalWaveTime,
      totalZombies: level.totalZombies,
      themeKey: level.theme,
      helpOpen: false,
      time: 0,
      overlayT: 0,
      wave: 0,
      waveElapsed: -PREP_TIME,
      waveSpawnIdx: 0,
      waveAnnounced: false,
      lastRewardWave: -1,
      sun: diff.sunStart,
      sunPulse: 0,
      selected: null,
      shovelMode: false,
      cooldowns: PLANT_DEFS.map(function () { return 0; }),
      plants: [],
      grid: new Array(ROWS * COLS).fill(null),
      zombies: [],
      projectiles: [],
      suns: [],
      particles: [],
      floaters: [],
      shockwaves: [],
      scorches: [],
      confetti: [],
      confettiAcc: 0,
      mowers: Array.from({ length: ROWS }, function (_, row) {
        return { row: row, x: MOWER_X, status: 'ready', anim: 0, dust: 0 };
      }),
      skySunTimer: 2.2,
      banner: null,
      toasts: [],
      shake: 0,
      flash: 0,
      stats: { kills: 0, planted: 0, sun: 0, plantsLost: 0, cherries: 0, mowers: 0, bossKills: 0 },
      newRecord: false,
      bestShown: 0
    };
  }

  let state = createState(prefs.difficulty, 'menu', 0);

  const ui = {
    mouse: { x: -999, y: -999 },
    inside: false,
    hoverId: null,
    pressedId: null,
    hits: []
  };
  const view = {
    last: 0,
    globalTime: 0,
    uiTime: 0
  };

  function registerHit(id, x, y, w, h, data) {
    ui.hits.push({ id: id, x: x, y: y, w: w, h: h, data: data });
  }
  function hitAt(x, y) {
    for (let i = ui.hits.length - 1; i >= 0; i--) {
      const h = ui.hits[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  }
  function isHot(id) { return ui.hoverId === id; }

  // ===========================================================================
  // 像素字体（仅字母、数字与常用符号；中文使用系统黑体并加硬描边）
  // ===========================================================================
  const FONT5_SRC = {
    '0': '01110/10001/10011/10101/11001/10001/01110',
    '1': '00100/01100/00100/00100/00100/00100/01110',
    '2': '01110/10001/00001/00010/00100/01000/11111',
    '3': '11110/00001/00001/01110/00001/00001/11110',
    '4': '00010/00110/01010/10010/11111/00010/00010',
    '5': '11111/10000/10000/11110/00001/00001/11110',
    '6': '01110/10000/10000/11110/10001/10001/01110',
    '7': '11111/00001/00010/00100/01000/01000/01000',
    '8': '01110/10001/10001/01110/10001/10001/01110',
    '9': '01110/10001/10001/01111/00001/00001/01110',
    A: '01110/10001/10001/11111/10001/10001/10001',
    B: '11110/10001/10001/11110/10001/10001/11110',
    C: '01110/10001/10000/10000/10000/10001/01110',
    D: '11110/10001/10001/10001/10001/10001/11110',
    E: '11111/10000/10000/11110/10000/10000/11111',
    F: '11111/10000/10000/11110/10000/10000/10000',
    G: '01110/10001/10000/10111/10001/10001/01111',
    H: '10001/10001/10001/11111/10001/10001/10001',
    I: '01110/00100/00100/00100/00100/00100/01110',
    J: '00111/00010/00010/00010/00010/10010/01100',
    K: '10001/10010/10100/11000/10100/10010/10001',
    L: '10000/10000/10000/10000/10000/10000/11111',
    M: '10001/11011/10101/10101/10001/10001/10001',
    N: '10001/11001/10101/10011/10001/10001/10001',
    O: '01110/10001/10001/10001/10001/10001/01110',
    P: '11110/10001/10001/11110/10000/10000/10000',
    Q: '01110/10001/10001/10001/10101/10010/01101',
    R: '11110/10001/10001/11110/10100/10010/10001',
    S: '01111/10000/10000/01110/00001/00001/11110',
    T: '11111/00100/00100/00100/00100/00100/00100',
    U: '10001/10001/10001/10001/10001/10001/01110',
    V: '10001/10001/10001/10001/10001/01010/00100',
    W: '10001/10001/10001/10101/10101/11011/10001',
    X: '10001/10001/01010/00100/01010/10001/10001',
    Y: '10001/10001/01010/00100/00100/00100/00100',
    Z: '11111/00001/00010/00100/01000/10000/11111',
    ' ': '00000/00000/00000/00000/00000/00000/00000',
    '/': '00001/00001/00010/00100/01000/10000/10000',
    '-': '00000/00000/00000/11111/00000/00000/00000',
    '+': '00000/00100/00100/11111/00100/00100/00000',
    '!': '00100/00100/00100/00100/00100/00000/00100',
    ':': '00000/00100/00100/00000/00100/00100/00000',
    '.': '00000/00000/00000/00000/00000/00000/00100',
    '?': '01110/10001/00001/00010/00100/00000/00100'
  };
  const FONT5 = {};
  Object.keys(FONT5_SRC).forEach(function (k) { FONT5[k] = FONT5_SRC[k].split('/'); });

  function pxTextWidth(text, scale) {
    const s = String(text);
    return Math.max(0, (s.length * 6 - 1) * scale);
  }

  function drawPx(text, x, y, scale, color, opts) {
    const o = opts || {};
    const str = String(text).toUpperCase();
    const sc = scale || 2;
    const total = pxTextWidth(str, sc);
    let sx = x;
    if (o.align === 'center') sx = Math.round(x - total / 2);
    else if (o.align === 'right') sx = Math.round(x - total);
    const paint = function (ox, oy, col) {
      ctx.fillStyle = col;
      for (let i = 0; i < str.length; i++) {
        const rows = FONT5[str[i]] || FONT5['?'];
        const gx = ox + i * 6 * sc;
        for (let ry = 0; ry < 7; ry++) {
          const row = rows[ry] || '';
          let runStart = -1;
          for (let rx = 0; rx <= 5; rx++) {
            const on = rx < 5 && row[rx] === '1';
            if (on && runStart < 0) runStart = rx;
            if (!on && runStart >= 0) {
              ctx.fillRect(gx + runStart * sc, oy + ry * sc, (rx - runStart) * sc, sc);
              runStart = -1;
            }
          }
        }
      }
    };
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    if (o.shadow !== false) {
      const off = Math.max(1, Math.round(sc * 0.55));
      paint(sx + off, y + off, o.shadowColor || 'rgba(7,24,19,.7)');
    }
    if (o.outline) {
      const oc = typeof o.outline === 'string' ? o.outline : '#17382b';
      paint(sx - 1, y, oc); paint(sx + 1, y, oc); paint(sx, y - 1, oc); paint(sx, y + 1, oc);
      paint(sx - 1, y - 1, oc); paint(sx + 1, y + 1, oc); paint(sx + 1, y - 1, oc); paint(sx - 1, y + 1, oc);
    }
    paint(sx, y, color);
    ctx.restore();
    return total;
  }

  function drawCN(text, x, y, size, color, opts) {
    const o = opts || {};
    const weight = o.weight || 800;
    ctx.save();
    ctx.font = weight + ' ' + size + 'px ' + FONT_CN;
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'middle';
    ctx.lineJoin = 'round';
    const lw = o.outlineWidth === undefined ? Math.max(3, size * 0.14) : o.outlineWidth;
    const ox = o.offsetX || 0;
    const oy = o.offsetY || 0;
    if (o.shadow) {
      const sd = o.shadowDist === undefined ? Math.max(2, size * 0.07) : o.shadowDist;
      ctx.fillStyle = o.shadowColor || 'rgba(7,25,21,.55)';
      ctx.strokeStyle = o.shadowColor || 'rgba(7,25,21,.55)';
      ctx.lineWidth = lw;
      if (o.outline !== false) ctx.strokeText(text, x + ox + sd, y + oy + sd);
      ctx.fillText(text, x + ox + sd, y + oy + sd);
    }
    if (o.outline !== false) {
      ctx.strokeStyle = o.outline || '#14352a';
      ctx.lineWidth = lw;
      ctx.strokeText(text, x + ox, y + oy);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x + ox, y + oy);
    ctx.restore();
  }

  function measureCN(text, size, weight) {
    ctx.save();
    ctx.font = (weight || 800) + ' ' + size + 'px ' + FONT_CN;
    const w = ctx.measureText(text).width;
    ctx.restore();
    return w;
  }

  function wrapCN(text, x, y, maxW, size, lineH, color, opts) {
    const o = opts || {};
    const noLineStart = '。，、；：！？）》】」』…,.!?;:)';
    ctx.save();
    ctx.font = (o.weight || 700) + ' ' + size + 'px ' + FONT_CN;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let cy = y;
    const paras = String(text).split('\n');
    for (let p = 0; p < paras.length; p++) {
      const chars = Array.from(paras[p]);
      let line = '';
      for (let i = 0; i < chars.length; i++) {
        const test = line + chars[i];
        // 不让句号、逗号等落在行首；必要时允许它们略超宽，保持中文排版干净
        if (ctx.measureText(test).width > maxW && line.length && noLineStart.indexOf(chars[i]) < 0) {
          drawCN(line, x, cy, size, color, o);
          cy += lineH;
          line = chars[i];
        } else {
          line = test;
        }
      }
      if (line.length) {
        drawCN(line, x, cy, size, color, o);
        cy += lineH;
      }
    }
    ctx.restore();
    return cy;
  }

  // ===========================================================================
  // 面板与按钮绘制
  // ===========================================================================
  function octRect(x, y, w, h, cut, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x + cut, y, w - cut * 2, h);
    ctx.fillRect(x, y + cut, w, h - cut * 2);
    ctx.fillRect(x + Math.floor(cut / 2), y + Math.floor(cut / 2), w - cut, h - cut);
  }

  function pixelPanel(x, y, w, h, opts) {
    const o = opts || {};
    const cut = o.cut === undefined ? 6 : o.cut;
    const bw = o.borderW === undefined ? 4 : o.borderW;
    if (o.shadow !== false) {
      const sx = o.shadowX === undefined ? 5 : o.shadowX;
      const sy = o.shadowY === undefined ? 6 : o.shadowY;
      octRect(x + sx, y + sy, w, h, cut, o.shadow || 'rgba(6,21,19,.42)');
    }
    if (o.border) octRect(x, y, w, h, cut, o.border);
    if (o.fill) octRect(x + bw, y + bw, w - bw * 2, h - bw * 2, Math.max(0, cut - bw), o.fill);
    if (o.highlight) {
      ctx.fillStyle = o.highlight;
      ctx.fillRect(x + bw + cut, y + bw, w - 2 * (bw + cut), 2);
    }
    if (o.bottomShade) {
      ctx.fillStyle = o.bottomShade;
      ctx.fillRect(x + bw + cut, y + h - bw - 4, w - 2 * (bw + cut), 4);
    }
  }

  const PALETTES = {
    green: { top: '#8ae668', fill: '#52b443', hover: '#61c650', bottom: '#2f7d34', border: '#153b25', text: '#fffbe8' },
    greenDim: { top: '#70c566', fill: '#3b8846', hover: '#479954', bottom: '#245d32', border: '#122f21', text: '#e7f3d2' },
    gold: { top: '#ffe582', fill: '#e9b43a', hover: '#f7c652', bottom: '#b37520', border: '#493112', text: '#3e2b13' },
    paper: { top: '#fff5d6', fill: '#ecd7a4', hover: '#f8e5b8', bottom: '#c7a56b', border: '#50381e', text: '#3f2d19' },
    blue: { top: '#9de8fc', fill: '#55b8e8', hover: '#69c9f2', bottom: '#2d82bd', border: '#143954', text: '#fffbe8' },
    dark: { top: '#497667', fill: '#2a4e42', hover: '#356052', bottom: '#16352b', border: '#0b1e19', text: '#fff0c8' },
    red: { top: '#ff9182', fill: '#e55446', hover: '#f36758', bottom: '#a5282a', border: '#481616', text: '#fffbe8' },
    disabled: { top: '#7f8e89', fill: '#5c6a65', hover: '#5c6a65', bottom: '#404d48', border: '#25302c', text: '#aeb9b4' }
  };

  /**
   * 绘制像素按钮（可悬停、可按压），同时登记点击热区。
   * 返回 true 表示该按钮可用视觉上被禁用也没关系，具体逻辑由 handleUi 决定。
   */
  function drawButton(id, x, y, w, h, label, opts) {
    const o = opts || {};
    const pal = o.palette || PALETTES.green;
    const hot = isHot(id);
    const pressed = ui.pressedId === id;
    const dy = pressed ? 2 : (hot ? -2 : 0);
    const cut = o.cut === undefined ? 5 : o.cut;
    const by = y + dy;
    pixelPanel(x, by, w, h, {
      border: pal.border, fill: pal.fill, borderW: 3, cut: cut,
      shadow: o.shadow || 'rgba(5,20,17,.42)', shadowX: o.shadowX === undefined ? 4 : o.shadowX,
      shadowY: o.shadowY === undefined ? 5 : o.shadowY
    });
    // 立体高光与底部暗面
    ctx.fillStyle = hot ? pal.top : pal.top;
    ctx.fillRect(x + cut + 3, by + 4, w - 2 * (cut + 3), 3);
    ctx.fillRect(x + cut + 3, by + 7, w - 2 * (cut + 3), 1);
    ctx.fillStyle = pal.bottom;
    ctx.fillRect(x + cut + 4, by + h - 8, w - 2 * (cut + 4), 4);
    ctx.fillRect(x + cut + 4, by + h - 4, w - 2 * (cut + 4) - 6, 2);
    // 角上的像素铆钉
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.fillRect(x + 9, by + 9, 3, 3);
    ctx.fillRect(x + w - 12, by + 9, 3, 3);
    // 文案
    const fs = o.fontSize || 22;
    const ty = by + h / 2 + (o.textDy || 0) + 1;
    if (label) {
      if (pal === PALETTES.paper || pal === PALETTES.gold) {
        // 浅色按钮上的深色文字：不加深色描边，保持像素感清晰利落
        drawCN(label, x + w / 2, ty, fs, pal.text, { align: 'center', outline: false, weight: 900 });
      } else {
        drawCN(label, x + w / 2, ty, fs, pal.text, { align: 'center', outline: pal.border, outlineWidth: o.outlineWidth || 4, weight: 900 });
      }
    }
    if (o.small) {
      drawCN(o.small, x + w / 2, by + h - 12, o.smallSize || 14, pal.text, { align: 'center', outline: pal.border, outlineWidth: 3, weight: 700 });
    }
    registerHit(id, x, y, w, h);
    return hot;
  }

  function drawHotkey(x, y, text, scale, bg, fg) {
    const s = scale || 2;
    const w = Math.max(22, pxTextWidth(text, s) + 10);
    const h = 7 * s + 10;
    octRect(x, y, w, h, 3, '#f0c14f');
    octRect(x + 2, y + 2, w - 4, h - 4, 2, bg || '#233d32');
    drawPx(text, x + w / 2, y + 5, s, fg || '#fff2ca', { align: 'center', shadow: false });
    return w;
  }

  // ===========================================================================
  // 主题配色、天空、云、远景与草坪背景
  // ===========================================================================
  const BASE_THEME = {
    key: 'morning', label: '晨光',
    lawnA: '#7bc84a', lawnB: '#6fbd42', lawnHiA: '#8ad45b', lawnHiB: '#7ac94e',
    grassLo: '#5ba936', grassHi: '#94db64', tuftLo: '#61ad3b', tuftHi: '#8fd35e',
    flowerA: '#fff4da', flowerCore: '#ffd34e', flowerAlt: '#f46e65', flowerChance: 0.13,
    hillA: '#85c987', hillB: '#78c17f', hillC: '#84cb87', hillD: '#71b97d', hillE: '#95d391', horizon: '#65ad79',
    treeTrunk: '#63442c', treeTrunkHi: '#8b623a', treeA: '#367c49', treeB: '#4b9858', treeHi: '#68b86d', treeLo: '#2f7043',
    fenceRail: '#ecd9ac', fenceHi: '#fff1d1', fenceLo: '#d0b680', fenceOutline: '#6d583b', fenceTop: '#f0ddb2', fenceDeep: '#ceb47f',
    pathA: '#d0c29d', pathB: '#c8ba95', stoneOutline: '#b9aa88', stoneA: '#e2d6b6', stoneB: '#dbcfaf', stoneHi: '#f1e8cc', stoneLo: '#cbbd9b',
    pathEdge: '#4f3b29', pathEdgeHi: '#a28760', laneBase: '#c8b991', laneHi: '#ddcfac', laneJoint: 'rgba(87,72,52,.23)',
    roof: ['#a53d34', '#c45142', '#b9483b', '#d05c49'], roofOutline: '#5a2c28', roofHi: '#e17b61', roofShade: 'rgba(74,29,27,.45)',
    roofChimney: '#a75f4b', roofChimneyHi: '#cf8061', roofChimneyLo: '#713c31', roofCap: '#3a2822',
    wall: '#ead3a8', wallHi: '#f6e4c1', wallLoA: '#d2b88a', wallLoB: '#bda173', wallJoint: 'rgba(109,80,50,.16)',
    trim: '#6c4a2e', trimHi: '#9e7549',
    windowFrame: '#513a27', windowTrim: '#f5e6c5', windowGlass: '#62bde5', windowGlassHi: '#8ddbf4', windowGlassLo: '#3f8fbe',
    windowSill: '#4b3424', windowSillHi: '#c89a61', windowSillTop: '#efc987',
    windowLeafA: '#4e9d4d', windowLeafB: '#3e8945', windowFlowerA: '#f46e65', windowFlowerB: '#ffe06a',
    rightA: '#c8b47f', rightB: '#d1bd8a', rightEdge: '#dac794', rightStoneLo: '#8e8069', rightStone: '#b9a988', rightStoneHi: '#d5c7a7', rightStoneShade: '#9f9078',
    hedgeA: '#286f39', hedgeB: '#368346', hedgeC: '#4d9e58', hedgeD: '#2f7941', hedgeEdge: '#2d743c', hedgeHi: '#3b8a4b',
    decor: 'flowers', pathDirt: '#ccb682'
  };
  function makeTheme(key, label, overrides) {
    return Object.assign({}, BASE_THEME, { key: key, label: label }, overrides || {});
  }
  const THEMES = {
    morning: makeTheme('morning', '晨光', { decor: 'flowers' }),
    meadow: makeTheme('meadow', '雏菊', {
      lawnA: '#8bcf5a', lawnB: '#7dc54f', lawnHiA: '#9cdb6e', lawnHiB: '#8ad162', grassLo: '#68b342', grassHi: '#a9e57d',
      tuftLo: '#6fbd45', tuftHi: '#a1de70', flowerA: '#fffdf2', flowerCore: '#ffe067', flowerAlt: '#f7b4c7', flowerChance: 0.24,
      hillA: '#9ad893', hillB: '#8bcb8a', hillC: '#97d595', hillD: '#86c686', hillE: '#a8dfa0', horizon: '#78bd86',
      treeA: '#3d875a', treeB: '#54a369', treeHi: '#79c081', treeLo: '#34744e',
      fenceRail: '#fff1d1', fenceHi: '#ffffff', fenceLo: '#dfd2aa', fenceOutline: '#887757',
      roof: ['#3f6d9a', '#4d82b3', '#4478a6', '#5a92c4'], roofOutline: '#233f5a', roofHi: '#7fb4df', roofShade: 'rgba(24,49,76,.4)',
      roofChimney: '#6c8ca7', roofChimneyHi: '#a8c7dc', roofChimneyLo: '#466279',
      wall: '#eef0e4', wallHi: '#fdfdf5', wallLoA: '#d4d7c6', wallLoB: '#bbc2b1', wallJoint: 'rgba(91,101,90,.15)', trim: '#4c7085', trimHi: '#8fb1be',
      rightA: '#bfd3b1', rightB: '#cbdcc0', rightEdge: '#e0e9d5', rightStoneLo: '#8f9b87', rightStone: '#b3bfa8', rightStoneHi: '#d7e1cc',
      decor: 'daisies'
    }),
    pumpkin: makeTheme('pumpkin', '南瓜', {
      lawnA: '#8ec34a', lawnB: '#81b840', lawnHiA: '#9ed15a', lawnHiB: '#90c850', grassLo: '#6e9f37', grassHi: '#b2df6c',
      tuftLo: '#75a33b', tuftHi: '#b4dd71', flowerA: '#fff0c5', flowerCore: '#ffc347', flowerAlt: '#ff9b3d', flowerChance: 0.10,
      hillA: '#cfae69', hillB: '#c19a5d', hillC: '#d9ba75', hillD: '#b38d55', hillE: '#dfc585', horizon: '#b89357',
      treeA: '#8d6a37', treeB: '#a77d44', treeHi: '#c49a5c', treeLo: '#74552d', treeTrunk: '#5d422a', treeTrunkHi: '#8b6b46',
      fenceRail: '#e5c48c', fenceHi: '#f8dfb3', fenceLo: '#c29c67', fenceOutline: '#725231', fenceTop: '#efd29d',
      roof: ['#8b4a26', '#ad5e2d', '#9c5328', '#bf6d37'], roofOutline: '#4c2a16', roofHi: '#de9054', roofShade: 'rgba(63,31,13,.45)',
      roofChimney: '#a3693d', roofChimneyHi: '#d59a66', roofChimneyLo: '#754829',
      wall: '#f0d7a1', wallHi: '#fbe6bd', wallLoA: '#d2b57e', wallLoB: '#b99962', trim: '#75502d', trimHi: '#b0814a',
      pathA: '#dcc69a', pathB: '#d0ba8d', stoneA: '#ecdcb9', stoneB: '#e4d2ad', stoneHi: '#f9edd3', stoneLo: '#c9b388',
      rightA: '#c7a96c', rightB: '#d1b477', rightEdge: '#dcc58e', rightStoneLo: '#8e7652', rightStone: '#b59d6e', rightStoneHi: '#d9c395',
      hedgeA: '#3e7134', hedgeB: '#4e8340', hedgeC: '#6b9d50', hedgeD: '#3c6c36', hedgeEdge: '#456b36', hedgeHi: '#5f8b44',
      decor: 'pumpkins'
    }),
    pond: makeTheme('pond', '池塘', {
      lawnA: '#6fc69a', lawnB: '#60b98d', lawnHiA: '#82d6ab', lawnHiB: '#72caa0', grassLo: '#4fa77f', grassHi: '#9ce6c5',
      tuftLo: '#58b38a', tuftHi: '#98e2bf', flowerA: '#e5fbff', flowerCore: '#ffec8a', flowerAlt: '#ff86a6', flowerChance: 0.17,
      hillA: '#7ab8b7', hillB: '#69aaae', hillC: '#84c3bd', hillD: '#5f9da2', hillE: '#90d0c6', horizon: '#62a3a3',
      treeA: '#2f7f78', treeB: '#40968a', treeHi: '#65b6a2', treeLo: '#266760', treeTrunk: '#5b4739', treeTrunkHi: '#87674f',
      fenceOutline: '#5f6d6a', fenceRail: '#d7e7dc', fenceHi: '#f3fff7', fenceLo: '#a7c7bc', fenceTop: '#e2f1e7',
      roof: ['#256678', '#2f8192', '#2b7488', '#3d96a5'], roofOutline: '#193f4a', roofHi: '#6cc4ce', roofShade: 'rgba(15,47,56,.42)',
      roofChimney: '#568b8b', roofChimneyHi: '#8fc1b9', roofChimneyLo: '#386a6d',
      wall: '#e0e2cf', wallHi: '#f0f2df', wallLoA: '#c4cbb6', wallLoB: '#aab29e', wallJoint: 'rgba(65,89,83,.15)', trim: '#4a6f6f', trimHi: '#7ba6a1',
      pathA: '#c3d6cf', pathB: '#b9cec7', stoneOutline: '#9cb9b2', stoneA: '#d3e5dc', stoneB: '#c8ddd6', stoneHi: '#eef9f2', stoneLo: '#b4cfc8',
      pathEdge: '#3f5958', pathEdgeHi: '#8ab5ae', laneBase: '#bfd0c8', laneHi: '#d9e7df',
      rightA: '#bfc7ad', rightB: '#cad2bb', rightEdge: '#d8e0ca', rightStoneLo: '#72827b', rightStone: '#a7b7ad', rightStoneHi: '#cfded5',
      hedgeA: '#2e7765', hedgeB: '#3a8a75', hedgeC: '#58a78c', hedgeD: '#2e776a', hedgeEdge: '#39745e', hedgeHi: '#4a9079',
      decor: 'pond'
    }),
    sunflower: makeTheme('sunflower', '向日葵', {
      lawnA: '#9bcf4b', lawnB: '#8cc442', lawnHiA: '#b0dc5c', lawnHiB: '#9cd153', grassLo: '#79a833', grassHi: '#c3e96c',
      tuftLo: '#82b53c', tuftHi: '#bfe569', flowerA: '#fff5d6', flowerCore: '#ffca36', flowerAlt: '#ffb23d', flowerChance: 0.12,
      hillA: '#b7cf72', hillB: '#a8c467', hillC: '#c2d67e', hillD: '#9dbb5f', hillE: '#d4e18d', horizon: '#9bb15e',
      treeA: '#4c9a3d', treeB: '#63ad48', treeHi: '#92d568', treeLo: '#3d8033',
      fenceRail: '#f5e4b3', fenceHi: '#fff5d4', fenceLo: '#d5bd80', fenceOutline: '#736039', fenceTop: '#f9eac1',
      roof: ['#b24b2d', '#d15c37', '#c05331', '#df6e44'], roofOutline: '#632d1a', roofHi: '#f79a66', roofShade: 'rgba(89,36,17,.42)',
      roofChimney: '#b26c46', roofChimneyHi: '#e19e70', roofChimneyLo: '#80482e',
      wall: '#f4deaa', wallHi: '#fff0c8', wallLoA: '#d8bd84', wallLoB: '#bea26c', trim: '#755126', trimHi: '#b68a4d',
      pathA: '#e3d09d', pathB: '#d8c38f', stoneA: '#f1e4bd', stoneB: '#ead9b2', stoneHi: '#fff6dd', stoneLo: '#cfbb90',
      rightA: '#d5bd7d', rightB: '#dec889', rightEdge: '#e8d59c', rightStoneLo: '#917e56', rightStone: '#bea977', rightStoneHi: '#e1cf9e',
      hedgeA: '#4a7e35', hedgeB: '#5b9142', hedgeC: '#79aa50', hedgeD: '#4b7d39', hedgeEdge: '#4f7a39', hedgeHi: '#6a9844',
      decor: 'sunflowers'
    }),
    greenhouse: makeTheme('greenhouse', '温室', {
      lawnA: '#79c78c', lawnB: '#69bb7e', lawnHiA: '#8edaa0', lawnHiB: '#7dcc91', grassLo: '#57a86f', grassHi: '#a8e5b4',
      tuftLo: '#61b37b', tuftHi: '#a4e2b2', flowerA: '#f3ffe8', flowerCore: '#ffe070', flowerAlt: '#d8b7ff', flowerChance: 0.14,
      hillA: '#79b997', hillB: '#68aa8a', hillC: '#86c5a1', hillD: '#5f9f80', hillE: '#96d3b1', horizon: '#62a486',
      treeA: '#2f7d68', treeB: '#429783', treeHi: '#6cc3a7', treeLo: '#286a5b',
      fenceRail: '#e4efe1', fenceHi: '#ffffff', fenceLo: '#c0d2c5', fenceOutline: '#4e6b64', fenceTop: '#eef7eb',
      roof: ['#2c6361', '#387b78', '#336f6c', '#468c87'], roofOutline: '#1f3f40', roofHi: '#7ac1b8', roofShade: 'rgba(15,46,44,.4)',
      roofChimney: '#587e75', roofChimneyHi: '#91b8ab', roofChimneyLo: '#3c5e58',
      wall: '#e1e8d2', wallHi: '#f0f6e5', wallLoA: '#c4d1b8', wallLoB: '#acbba1', wallJoint: 'rgba(70,95,78,.15)', trim: '#3f645b', trimHi: '#78a295',
      pathA: '#c8d4c5', pathB: '#beccbc', stoneOutline: '#a0b4a2', stoneA: '#dbe8d8', stoneB: '#d1dfd1', stoneHi: '#f2faf0', stoneLo: '#bfcfbf',
      pathEdge: '#3b574d', pathEdgeHi: '#85ad9b', laneBase: '#c5d2c1', laneHi: '#deead8',
      rightA: '#b8c9ad', rightB: '#c4d3ba', rightEdge: '#d0ddc9', rightStoneLo: '#758977', rightStone: '#a5b8a5', rightStoneHi: '#ccdccc',
      hedgeA: '#2e7558', hedgeB: '#3b8969', hedgeC: '#5ba583', hedgeD: '#2f755d', hedgeEdge: '#35725b', hedgeHi: '#4b9175',
      decor: 'greenhouse'
    }),
    cloud: makeTheme('cloud', '云端', {
      lawnA: '#8fd24f', lawnB: '#7fc648', lawnHiA: '#a3e060', lawnHiB: '#90d657', grassLo: '#70a937', grassHi: '#b5e677',
      tuftLo: '#78b240', tuftHi: '#b8e57d', flowerA: '#ffffff', flowerCore: '#ffe26a', flowerAlt: '#b7e5f5', flowerChance: 0.18,
      hillA: '#b4d9b6', hillB: '#a4ceb0', hillC: '#bfe0c0', hillD: '#9ac6a7', hillE: '#cfe9d0', horizon: '#98c4a8',
      treeA: '#4d9875', treeB: '#61ae85', treeHi: '#8ad0a5', treeLo: '#3e8165',
      fenceOutline: '#7d7a65', fenceRail: '#f4f0dd', fenceHi: '#ffffff', fenceLo: '#d3cfb5', fenceTop: '#fbf8e9',
      roof: ['#3f78a8', '#5290c2', '#4984b4', '#65a1d0'], roofOutline: '#244561', roofHi: '#91c8e9', roofShade: 'rgba(25,54,80,.4)',
      roofChimney: '#7997ad', roofChimneyHi: '#b3d0df', roofChimneyLo: '#536e84',
      wall: '#eef0e9', wallHi: '#fbfdf7', wallLoA: '#d0d8d4', wallLoB: '#b6c2c0', wallJoint: 'rgba(86,102,109,.15)', trim: '#5d7b89', trimHi: '#8fb1bb',
      pathA: '#d8e2e4', pathB: '#cdd9dc', stoneOutline: '#aebfc4', stoneA: '#eef6f7', stoneB: '#e3eef0', stoneHi: '#ffffff', stoneLo: '#c5d7db',
      pathEdge: '#57717c', pathEdgeHi: '#a3c0ca', laneBase: '#d2dee0', laneHi: '#eef5f5',
      rightA: '#c8dbe2', rightB: '#d3e4e9', rightEdge: '#e0edf0', rightStoneLo: '#82979e', rightStone: '#aec4cc', rightStoneHi: '#d8e8ed',
      hedgeA: '#387965', hedgeB: '#478b75', hedgeC: '#66aa8c', hedgeD: '#397b69', hedgeEdge: '#3e7967', hedgeHi: '#599981',
      decor: 'clouds'
    }),
    storm: makeTheme('storm', '风暴', {
      lawnA: '#5fa94f', lawnB: '#529b43', lawnHiA: '#72bb5d', lawnHiB: '#62ac51', grassLo: '#3f8037', grassHi: '#88c96e',
      tuftLo: '#4a8d3e', tuftHi: '#84c369', flowerA: '#e6e0ff', flowerCore: '#ffe45c', flowerAlt: '#ff8a6c', flowerChance: 0.11,
      hillA: '#5d8a82', hillB: '#4e7b75', hillC: '#69968d', hillD: '#456f6b', hillE: '#7ba79b', horizon: '#4d7a70',
      treeA: '#2e5d51', treeB: '#3b7162', treeHi: '#5a9680', treeLo: '#254e45',
      fenceRail: '#b8b29a', fenceHi: '#ded9c4', fenceLo: '#8d8975', fenceOutline: '#3e3f3a', fenceTop: '#c9c4ae',
      roof: ['#3b355b', '#4e4775', '#453e68', '#60558a'], roofOutline: '#211d35', roofHi: '#8e83bd', roofShade: 'rgba(17,14,34,.48)',
      roofChimney: '#6a6482', roofChimneyHi: '#a39cba', roofChimneyLo: '#4a4560',
      wall: '#b9b6b1', wallHi: '#d2cec6', wallLoA: '#97958f', wallLoB: '#7c7c78', wallJoint: 'rgba(46,46,52,.18)', trim: '#3e3d44', trimHi: '#70707a',
      pathA: '#8d909c', pathB: '#818492', stoneOutline: '#626679', stoneA: '#b5b9c6', stoneB: '#aaafbd', stoneHi: '#d6dae2', stoneLo: '#8d92a2',
      pathEdge: '#2e3140', pathEdgeHi: '#7d8298', laneBase: '#787b89', laneHi: '#a1a4b2', laneJoint: 'rgba(24,26,36,.28)',
      rightA: '#6d7180', rightB: '#777b8b', rightEdge: '#888c9f', rightStoneLo: '#4e5264', rightStone: '#85899b', rightStoneHi: '#afb3c4', rightStoneShade: '#62677b',
      hedgeA: '#2f5941', hedgeB: '#3b6a4d', hedgeC: '#518365', hedgeD: '#315d48', hedgeEdge: '#335b45', hedgeHi: '#4b755b',
      decor: 'storm'
    })
  };
  THEMES.morning.label = '晨光';

  function fillEllBlocks(g, cx, cy, rx, ry, color, block) {
    const b = block || 4;
    g.fillStyle = color;
    const x0 = Math.floor((cx - rx) / b) * b;
    const x1 = Math.ceil((cx + rx) / b) * b;
    const y0 = Math.floor((cy - ry) / b) * b;
    const y1 = Math.ceil((cy + ry) / b) * b;
    for (let y = y0; y < y1; y += b) {
      if (y < 0 || y >= g.canvas.height) continue;
      for (let x = x0; x < x1; x += b) {
        if (x < 0 || x >= g.canvas.width) continue;
        const nx = (x + b / 2 - cx) / rx;
        const ny = (y + b / 2 - cy) / ry;
        if (nx * nx + ny * ny <= 1) g.fillRect(x, y, b, b);
      }
    }
  }

  function fillArtEll(g, cx, cy, rx, ry, color) {
    g.fillStyle = color;
    const y0 = Math.ceil(cy - ry);
    const y1 = Math.floor(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (Math.abs(dy) >= 1) continue;
      const half = rx * Math.sqrt(1 - dy * dy);
      const x0 = Math.ceil(cx - half - 0.5);
      const x1 = Math.floor(cx + half - 0.5);
      if (x1 >= x0) g.fillRect(x0, y, x1 - x0 + 1, 1);
    }
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mixRgb(a, b, t) {
    return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  }
  function rgbStr(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

  function buildSky() {
    const skyH = 252;
    const c = makeCanvas(W, skyH);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const stops = ['#2a85d1', '#3d98da', '#56abe4', '#72bfec', '#94d8f4', '#b4e9f9', '#cff2fc'].map(hexToRgb);
    const bands = 30;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const seg = t * (stops.length - 1);
      const si = Math.min(stops.length - 2, Math.floor(seg));
      const col = mixRgb(stops[si], stops[si + 1], seg - si);
      g.fillStyle = rgbStr(col);
      const y0 = Math.floor((i * skyH) / bands);
      const y1 = Math.floor(((i + 1) * skyH) / bands);
      g.fillRect(0, y0, W, y1 - y0);
      if (i > 1 && i < bands - 2) {
        const dots = Math.round(W * (i % 2 === 0 ? 0.03 : 0.019));
        for (let k = 0; k < dots; k++) {
          const hx = hashL(i, k, 11);
          const hy = hashL(i, k, 23);
          g.fillStyle = rgbStr(col);
          g.fillRect(Math.floor(hx * W / 4) * 4, y0 + Math.floor(hy * 5) * 2, 4, 2);
        }
      }
    }
    // 远处太阳与光晕
    const sx = W - 170, sy = 78;
    fillEllBlocks(g, sx, sy, 96, 96, 'rgba(255,246,190,.10)', 8);
    fillEllBlocks(g, sx, sy, 72, 72, 'rgba(255,246,190,.17)', 8);
    fillEllBlocks(g, sx, sy, 52, 52, 'rgba(255,239,139,.38)', 4);
    fillEllBlocks(g, sx, sy, 40, 40, '#ffe16a', 4);
    fillEllBlocks(g, sx, sy, 32, 32, '#fff19e', 4);
    fillEllBlocks(g, sx - 8, sy - 8, 16, 16, '#fff9ce', 4);
    g.fillStyle = 'rgba(255,238,148,.55)';
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0], [0.707, -0.707], [-0.707, -0.707], [0.707, 0.707], [-0.707, 0.707]];
    dirs.forEach(function (d) {
      const bx = sx + d[0] * 68, by = sy + d[1] * 68;
      g.fillRect(Math.round((bx - 4) / 4) * 4, Math.round((by - 4) / 4) * 4, 8, 8);
    });
    return c;
  }

  function buildCloud(variant) {
    const c = makeCanvas(48, 16);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#ffffff';
    const shapes = [
      [[24, 10, 17, 4.6], [13, 8, 7, 4.5], [24, 6, 8.5, 5.2], [35, 8, 6.5, 4.2]],
      [[25, 10, 18, 4.5], [10, 9, 6, 4], [20, 6, 8, 5], [33, 7, 7.5, 5.2], [39, 9, 4.5, 3.5]],
      [[22, 10, 16, 4.3], [12, 8, 6, 4], [21, 7, 6.5, 4.8], [30, 6, 7, 5.2], [38, 9, 5, 3.7]]
    ][variant % 3];
    shapes.forEach(function (s) { fillArtEll(g, s[0], s[1], s[2], s[3], '#ffffff'); });
    g.fillRect(8, 9, 30, 5);
    if (variant === 1) g.fillRect(10, 8, 28, 6);
    if (variant === 2) g.fillRect(11, 8, 27, 6);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = '#d6edf8';
    g.fillRect(0, 11, 48, 5);
    g.fillStyle = '#c5e4f4';
    g.fillRect(10, 13, 32, 3);
    g.fillStyle = '#eef9ff';
    g.fillRect(17, 6, 9, 2);
    g.fillRect(8, 9, 5, 2);
    if (variant === 1) g.fillRect(31, 7, 6, 2);
    if (variant === 2) g.fillRect(26, 5, 6, 2);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  const CLOUDS = [
    { x: 80, y: 46, block: 4, speed: 4.4, v: 0 },
    { x: 360, y: 98, block: 3, speed: 3.2, v: 1 },
    { x: 640, y: 26, block: 5, speed: 5.1, v: 2 },
    { x: 900, y: 88, block: 4, speed: 3.8, v: 0 },
    { x: 1190, y: 114, block: 3, speed: 2.9, v: 1 },
    { x: 1320, y: 34, block: 4, speed: 4.7, v: 2 },
    { x: 250, y: 136, block: 3, speed: 3.5, v: 2 },
    { x: 760, y: 140, block: 3, speed: 3.9, v: 1 },
    { x: 500, y: 72, block: 4, speed: 3.4, v: 1 },
    { x: 1080, y: 56, block: 4, speed: 3.1, v: 0 },
    { x: 60, y: 162, block: 3, speed: 2.7, v: 0 }
  ];

  function drawBgTree(g, x, base, s, T) {
    const r = Math.round;
    g.fillStyle = T.treeTrunk;
    g.fillRect(r(x - 5 * s), r(base - 42 * s), r(10 * s), r(46 * s));
    g.fillStyle = T.treeTrunkHi;
    g.fillRect(r(x - 3 * s), r(base - 40 * s), r(3 * s), r(42 * s));
    fillEllBlocks(g, x, base - 46 * s, 25 * s, 22 * s, T.treeA, 4);
    fillEllBlocks(g, x - 6 * s, base - 51 * s, 16 * s, 13 * s, T.treeB, 4);
    fillEllBlocks(g, x - 10 * s, base - 54 * s, 8 * s, 6 * s, T.treeHi, 4);
    fillEllBlocks(g, x + 14 * s, base - 42 * s, 10 * s, 9 * s, T.treeLo, 4);
  }

  function drawHouseWindow(g, x, y, T) {
    g.fillStyle = T.windowFrame;
    g.fillRect(x - 4, y - 4, 42, 66);
    g.fillStyle = T.windowTrim;
    g.fillRect(x - 1, y - 1, 36, 60);
    g.fillStyle = T.windowGlass;
    g.fillRect(x + 3, y + 3, 28, 52);
    g.fillStyle = T.windowGlassHi;
    g.fillRect(x + 5, y + 5, 11, 20);
    g.fillStyle = '#bceefa';
    g.fillRect(x + 7, y + 7, 5, 10);
    g.fillStyle = T.windowGlassLo;
    g.fillRect(x + 19, y + 37, 12, 18);
    g.fillStyle = T.windowFrame;
    g.fillRect(x + 16, y + 3, 3, 52);
    g.fillRect(x + 3, y + 27, 28, 3);
    g.fillStyle = T.windowSill;
    g.fillRect(x - 8, y + 59, 50, 9);
    g.fillStyle = T.windowSillHi;
    g.fillRect(x - 6, y + 60, 46, 4);
    g.fillStyle = T.windowSillTop;
    g.fillRect(x - 5, y + 60, 42, 1);
    g.fillStyle = '#3f7b42';
    for (let i = 0; i < 7; i++) {
      const fx = x - 2 + i * 5;
      g.fillStyle = i % 2 ? T.windowLeafA : T.windowLeafB;
      g.fillRect(fx, y + 55, 4, 6);
      if (i === 1 || i === 4) {
        g.fillStyle = i === 1 ? T.windowFlowerA : T.windowFlowerB;
        g.fillRect(fx, y + 52, 4, 4);
        g.fillStyle = '#fff1ae';
        g.fillRect(fx + 1, y + 53, 2, 2);
      }
    }
  }

  function drawHouse(g, T) {
    // 烟囱
    g.fillStyle = T.roofCap;
    g.fillRect(40, 76, 22, 7);
    g.fillStyle = '#4d2e25';
    g.fillRect(42, 82, 18, 32);
    g.fillStyle = T.roofChimney;
    g.fillRect(45, 86, 12, 24);
    g.fillStyle = T.roofChimneyHi;
    g.fillRect(45, 86, 4, 20);
    g.fillStyle = T.roofChimneyLo;
    g.fillRect(47, 92, 10, 2);
    g.fillRect(45, 100, 12, 2);
    // 屋顶瓦片
    for (let i = 0; i < 8; i++) {
      const yy = 104 + i * 8;
      const x0 = i < 3 ? 10 - i * 3 : 4;
      g.fillStyle = T.roofOutline;
      g.fillRect(x0, yy + 6, 68 - x0, 4);
      g.fillStyle = T.roof[i % T.roof.length];
      g.fillRect(x0, yy, 68 - x0, 8);
      g.fillStyle = T.roofHi;
      g.fillRect(x0, yy, 68 - x0, 2);
      if (i < 7) {
        g.fillStyle = T.roofShade;
        for (let tx = x0 + 8; tx < 64; tx += 13) g.fillRect(tx + (i % 2) * 5, yy + 2, 2, 6);
      }
    }
    g.fillStyle = T.roofOutline;
    g.fillRect(4, 163, 67, 7);
    // 墙体延伸到画面底部
    g.fillStyle = T.wall;
    g.fillRect(0, 170, 68, H - 170);
    g.fillStyle = T.wallHi;
    g.fillRect(3, 170, 6, H - 170);
    g.fillRect(9, 170, 50, 3);
    g.fillStyle = T.wallLoA;
    g.fillRect(56, 170, 12, H - 170);
    g.fillStyle = T.wallLoB;
    g.fillRect(64, 170, 4, H - 170);
    g.fillStyle = T.wallJoint;
    for (let yy = 196; yy < H; yy += 26) g.fillRect(4, yy, 52, 2);
    for (let yy = 196; yy < H; yy += 26) {
      g.fillRect(18, yy + 2, 2, 12);
      g.fillRect(40, yy + 14, 2, 12);
    }
    g.fillStyle = T.trim;
    g.fillRect(60, 170, 6, H - 170);
    g.fillStyle = T.trimHi;
    g.fillRect(60, 170, 2, H - 170);
    drawHouseWindow(g, 17, 282, T);
    drawHouseWindow(g, 17, 528, T);
    g.fillStyle = 'rgba(30,20,12,.22)';
    g.fillRect(2, 170, 62, 8);
  }

  function drawFence(g, T) {
    for (let r = 0; r < 2; r++) {
      const yy = r === 0 ? 212 : 228;
      g.fillStyle = T.fenceOutline;
      g.fillRect(64, yy - 2, W - 64, 11);
      g.fillStyle = T.fenceRail;
      g.fillRect(64, yy, W - 64, 6);
      g.fillStyle = T.fenceHi;
      g.fillRect(64, yy, W - 64, 2);
      g.fillStyle = T.fenceLo;
      g.fillRect(64, yy + 5, W - 64, 1);
    }
    for (let x = 76; x < W; x += 34) {
      g.fillStyle = T.fenceOutline;
      g.fillRect(x, 196, 14, 52);
      g.fillRect(x + 2, 192, 10, 5);
      g.fillStyle = T.fenceTop;
      g.fillRect(x + 2, 198, 10, 44);
      g.fillStyle = T.fenceHi;
      g.fillRect(x + 2, 194, 10, 6);
      g.fillRect(x + 2, 198, 2, 42);
      g.fillStyle = T.fenceLo;
      g.fillRect(x + 9, 200, 3, 42);
      g.fillRect(x + 2, 240, 10, 4);
    }
  }

  function drawDecorPumpkin(g, cx, cy, s) {
    fillEllBlocks(g, cx, cy, 23 * s, 17 * s, '#7e431d', 4);
    fillEllBlocks(g, cx, cy, 20 * s, 14 * s, '#e88327', 4);
    fillEllBlocks(g, cx - 5 * s, cy - 3 * s, 10 * s, 9 * s, '#ffab42', 4);
    fillEllBlocks(g, cx + 12 * s, cy + 2 * s, 7 * s, 10 * s, '#bb591d', 4);
    g.fillStyle = '#4d7c30';
    g.fillRect(Math.round(cx - 2 * s), Math.round(cy - 21 * s), Math.round(6 * s), Math.round(8 * s));
    g.fillStyle = '#8dc353';
    g.fillRect(Math.round(cx - 1 * s), Math.round(cy - 23 * s), Math.round(4 * s), Math.round(6 * s));
    g.fillStyle = '#ffd56e';
    g.fillRect(Math.round(cx - 8 * s), Math.round(cy - 2 * s), 4, 4);
    g.fillRect(Math.round(cx + 7 * s), Math.round(cy - 2 * s), 4, 4);
    g.fillStyle = '#6e3618';
    g.fillRect(Math.round(cx - 6 * s), Math.round(cy + 5 * s), 13 * s, 3);
    g.fillRect(Math.round(cx - 9 * s), Math.round(cy + 2 * s), 3, 3);
    g.fillRect(Math.round(cx + 8 * s), Math.round(cy + 2 * s), 3, 3);
  }

  function drawDecorSunflower(g, x, y, s) {
    g.fillStyle = '#2f7a3b';
    g.fillRect(Math.round(x - 2 * s), Math.round(y), Math.round(4 * s), Math.round(32 * s));
    fillEllBlocks(g, x - 9 * s, y + 23 * s, 9 * s, 4 * s, '#3f9144', 4);
    fillEllBlocks(g, x + 9 * s, y + 29 * s, 9 * s, 4 * s, '#4ba44b', 4);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const px = Math.round(x + Math.cos(a) * 16 * s), py = Math.round(y + Math.sin(a) * 15 * s);
      fillEllBlocks(g, px, py, 6 * s, 6 * s, i % 2 ? '#f7b52c' : '#ffd34a', 4);
    }
    fillEllBlocks(g, x, y, 11 * s, 11 * s, '#6b3a17', 4);
    fillEllBlocks(g, x, y, 8 * s, 8 * s, '#a75e25', 4);
    g.fillStyle = '#2d1b0d';
    g.fillRect(Math.round(x - 4 * s), Math.round(y - 3 * s), 2, 3);
    g.fillRect(Math.round(x + 3 * s), Math.round(y - 3 * s), 2, 3);
    g.fillRect(Math.round(x - 2 * s), Math.round(y + 4 * s), 4, 2);
  }

  function drawRightDecor(g, T) {
    const x0 = GRID_R + 18;
    const cx = W - 46;
    if (T.decor === 'daisies') {
      for (let i = 0; i < 5; i++) {
        const fx = W - 48 + (i % 2) * 12, fy = 286 + i * 94;
        g.fillStyle = '#3a8a4b'; g.fillRect(fx + 2, fy + 4, 3, 16);
        fillEllBlocks(g, fx, fy, 12, 8, '#fffdf2', 4);
        fillEllBlocks(g, fx, fy, 5, 4, '#ffd657', 4);
      }
    } else if (T.decor === 'pumpkins') {
      drawDecorPumpkin(g, cx, 362, 1.15);
      drawDecorPumpkin(g, cx - 8, 518, 1.35);
      drawDecorPumpkin(g, cx + 4, 672, 1.0);
      g.fillStyle = '#6d522f'; g.fillRect(x0, 258, 42, 26);
      g.fillStyle = '#d2a957'; g.fillRect(x0 + 2, 260, 38, 22);
      g.fillStyle = '#f0ce7a'; g.fillRect(x0 + 3, 262, 36, 4);
      g.fillStyle = '#a27c3d'; for (let k = 0; k < 4; k++) g.fillRect(x0 + 6 + k * 9, 267, 2, 13);
    } else if (T.decor === 'pond') {
      fillEllBlocks(g, cx - 2, 514, 48, 166, '#8f7d59', 4);
      fillEllBlocks(g, cx - 2, 514, 43, 158, '#4d9bc0', 4);
      fillEllBlocks(g, cx - 8, 500, 28, 128, '#66b8d6', 4);
      g.fillStyle = '#a5e1ed';
      for (let i = 0; i < 6; i++) g.fillRect(cx - 28 + (i % 2) * 6, 390 + i * 43, 22, 3);
      fillEllBlocks(g, cx - 12, 438, 18, 10, '#4d9a55', 4);
      fillEllBlocks(g, cx + 10, 570, 16, 9, '#5ca85d', 4);
      g.fillStyle = '#ffd86a'; g.fillRect(cx - 14, 434, 5, 5);
      g.fillStyle = '#ff9eb4'; g.fillRect(cx + 9, 566, 5, 5);
      g.fillStyle = '#3b7950';
      for (let k = 0; k < 5; k++) g.fillRect(cx - 42 + k * 5, 628 - (k % 3) * 8, 3, 32);
      g.fillStyle = '#a08a62'; g.fillRect(cx - 26, 646, 42, 6);
    } else if (T.decor === 'sunflowers') {
      drawDecorSunflower(g, cx, 320, 1.0);
      drawDecorSunflower(g, cx - 8, 448, 1.15);
      drawDecorSunflower(g, cx + 4, 592, 1.05);
      drawDecorSunflower(g, cx - 6, 722, 0.9);
    } else if (T.decor === 'greenhouse') {
      // 右侧玻璃温室连廊
      const gx = GRID_R + 14, gy = GRID_Y + 12, gw = W - GRID_R - 26, gh = GRID_B - GRID_Y - 24;
      g.fillStyle = '#395f58'; g.fillRect(gx - 3, gy - 3, gw + 6, gh + 6);
      g.fillStyle = '#b7dfda'; g.fillRect(gx, gy, gw, gh);
      g.fillStyle = '#dff6ef'; g.fillRect(gx + 3, gy + 4, gw - 6, 10);
      g.fillStyle = '#88c8c2';
      for (let yy = gy + 8; yy < gy + gh; yy += 34) g.fillRect(gx, yy, gw, 3);
      g.fillRect(gx + Math.round(gw / 2) - 1, gy, 3, gh);
      g.fillStyle = '#f5fffb'; g.fillRect(gx + 6, gy + 15, 12, 4); g.fillRect(gx + 14, gy + 77, 20, 4); g.fillRect(gx + 6, gy + 164, 12, 4);
      // 垂下的藤蔓
      g.fillStyle = '#3f8f58';
      for (let k = 0; k < 6; k++) {
        const vx = gx + 8 + k * 14, vy = gy + 213 + (k % 3) * 22;
        g.fillRect(vx, vy - 20 - (k % 3) * 10, 3, 35 + (k % 2) * 12);
        g.fillStyle = '#6db36d'; g.fillRect(vx - 5, vy - 12, 7, 4); g.fillRect(vx + 3, vy - 4, 7, 4);
        g.fillStyle = '#3f8f58';
      }
    } else if (T.decor === 'clouds') {
      for (let i = 0; i < 4; i++) {
        const py = 310 + i * 116;
        g.fillStyle = '#8da2ad'; g.fillRect(cx - 22, py, 40, 76);
        g.fillStyle = '#eef5f6'; g.fillRect(cx - 18, py + 4, 32, 68);
        g.fillStyle = '#bfd4dc'; g.fillRect(cx + 6, py + 4, 8, 68);
        g.fillStyle = '#d8e6eb'; g.fillRect(cx - 28, py - 5, 52, 11);
        g.fillStyle = '#f8fcfc'; g.fillRect(cx - 24, py - 3, 44, 4);
      }
      // 彩旗绳
      g.fillStyle = '#7e9dab';
      for (let i = 0; i < 12; i++) g.fillRect(GRID_R + 2 + i * 9, 270 + Math.round(Math.sin(i / 2.2) * 12), 4, 3);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = ['#ffd657', '#ff8d75', '#7ed5ed', '#ffeec2'][i % 4];
        g.fillRect(GRID_R + 36 + i * 13, 280 + (i % 2) * 8, 8, 10);
      }
      fillEllBlocks(g, cx, 728, 32, 22, '#eff8fb', 4);
      fillEllBlocks(g, cx - 10, 722, 22, 16, '#ffffff', 4);
    } else if (T.decor === 'storm') {
      // 城垛、战旗与火把
      g.fillStyle = '#252737'; g.fillRect(GRID_R + 6, GRID_Y + 2, W - GRID_R - 10, 18);
      for (let bx = GRID_R + 10; bx < W - 12; bx += 26) {
        g.fillStyle = '#3e4259'; g.fillRect(bx, GRID_Y - 4, 16, 16);
        g.fillStyle = '#6e7394'; g.fillRect(bx + 2, GRID_Y - 2, 12, 4);
      }
      for (let i = 0; i < 3; i++) {
        const py = 330 + i * 146;
        g.fillStyle = '#1e2030'; g.fillRect(cx + 2, py, 4, 94);
        g.fillStyle = '#672f4f'; g.fillRect(cx - 23, py + 4, 27, 20);
        g.fillStyle = '#c54761'; g.fillRect(cx - 20, py + 6, 21, 15);
        g.fillStyle = '#f398a2'; g.fillRect(cx - 4, py + 8, 8, 3); g.fillRect(cx, py + 11, 4, 8);
        g.fillStyle = '#ffb347'; g.fillRect(cx + 10, py + 58, 6, 9);
        g.fillStyle = '#ffe68a'; g.fillRect(cx + 11, py + 55, 4, 6);
        g.fillStyle = '#9b4a2e'; g.fillRect(cx + 8, py + 66, 10, 10);
      }
    } else {
      // 默认：右侧点缀小花
      for (let i = 0; i < 4; i++) {
        const fx = W - 40 + (i % 2) * 14, fy = 286 + i * 106;
        g.fillStyle = '#3a8a4b'; g.fillRect(fx, fy + 4, 3, 12);
        g.fillStyle = T.flowerA; g.fillRect(fx - 4, fy, 4, 5); g.fillRect(fx + 4, fy, 4, 5); g.fillRect(fx, fy - 4, 4, 4); g.fillRect(fx, fy + 4, 4, 4);
        g.fillStyle = T.flowerCore; g.fillRect(fx, fy, 4, 4);
      }
      for (let r = 0; r < ROWS; r++) {
        const bx = GRID_R + 14 + (r % 2) * 10, by = rowTop(r) + 68;
        g.fillStyle = '#5da450'; g.fillRect(bx, by, 3, 8); g.fillRect(bx + 5, by - 3, 3, 11); g.fillRect(bx + 10, by + 1, 3, 7);
        g.fillStyle = '#81c76a'; g.fillRect(bx + 5, by - 3, 2, 4);
      }
    }
    // 花园小木牌：所有主题共用的右侧地标
    if (T.decor !== 'greenhouse' && T.decor !== 'pond') {
      const sx = GRID_R + 14, sy = GRID_B - 56;
      g.fillStyle = '#4a3420'; g.fillRect(sx + 16, sy + 30, 6, 34);
      g.fillStyle = '#6e4d2b'; g.fillRect(sx, sy, 40, 30);
      g.fillStyle = '#d3a869'; g.fillRect(sx + 3, sy + 3, 34, 22);
      g.fillStyle = '#f1d6a0'; g.fillRect(sx + 3, sy + 3, 34, 3);
      g.fillStyle = '#5e4a2e'; g.fillRect(sx + 10, sy + 11, 20, 3); g.fillRect(sx + 17, sy + 15, 6, 6);
    }
  }

  function buildFront(themeKey) {
    const T = THEMES[themeKey] || THEMES.morning;
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    // 远山与地平线
    fillEllBlocks(g, 40, 330, 350, 116, T.hillA, 4);
    fillEllBlocks(g, 440, 338, 380, 128, T.hillB, 4);
    fillEllBlocks(g, 880, 334, 420, 130, T.hillC, 4);
    fillEllBlocks(g, 1290, 336, 340, 118, T.hillD, 4);
    fillEllBlocks(g, 660, 352, 310, 86, T.hillE, 4);
    g.fillStyle = T.horizon;
    g.fillRect(0, 236, W, 24);

    // 远景树
    drawBgTree(g, 238, 254, 1.0, T);
    drawBgTree(g, 520, 256, 0.82, T);
    drawBgTree(g, 820, 254, 1.05, T);
    drawBgTree(g, 1118, 256, 0.88, T);
    drawBgTree(g, 1372, 252, 0.95, T);

    // 木栅栏
    drawFence(g, T);

    // 右侧走廊
    g.fillStyle = T.pathDirt;
    g.fillRect(GRID_R, GRID_Y - 2, W - GRID_R, H - GRID_Y + 2);
    g.fillStyle = T.rightEdge;
    g.fillRect(GRID_R, GRID_Y, 12, GRID_B - GRID_Y);
    for (let r = 0; r < ROWS; r++) {
      const y = rowTop(r);
      g.fillStyle = r % 2 ? T.rightA : T.rightB;
      g.fillRect(GRID_R + 8, y + 2, W - GRID_R - 8, ROW_H - 4);
      for (let k = 0; k < 2; k++) {
        const sx = GRID_R + 18 + ((r + k) % 2) * 12;
        const sy = y + 13 + k * 38;
        g.fillStyle = T.rightStoneLo; g.fillRect(sx, sy, 38, 25);
        g.fillStyle = T.rightStone; g.fillRect(sx + 2, sy + 2, 34, 21);
        g.fillStyle = T.rightStoneHi; g.fillRect(sx + 2, sy + 2, 24, 3);
        g.fillStyle = T.rightStoneShade; g.fillRect(sx + 25, sy + 13, 9, 2);
      }
    }
    drawRightDecor(g, T);

    // 左侧石板路与小推车停放区
    g.fillStyle = T.pathDirt;
    g.fillRect(68, GRID_Y, GRID_X - 68, H - GRID_Y);
    g.fillStyle = T.laneHi;
    g.fillRect(68, GRID_Y, 5, H - GRID_Y);
    for (let r = 0; r < ROWS; r++) {
      const y = rowTop(r);
      g.fillStyle = r % 2 ? T.pathA : T.pathB;
      g.fillRect(72, y, GRID_X - 72, ROW_H);
      g.fillStyle = T.laneJoint;
      g.fillRect(72, y, GRID_X - 72, 2);
      for (let rr = 0; rr < 3; rr++) {
        for (let cc = 0; cc < 3; cc++) {
          const sx = 77 + cc * 31 + (rr % 2) * 3;
          const sy = y + 6 + rr * 26;
          g.fillStyle = T.stoneOutline; g.fillRect(sx, sy, 28, 21);
          g.fillStyle = ((rr + cc + r) % 2 === 0) ? T.stoneA : T.stoneB;
          g.fillRect(sx + 2, sy + 2, 24, 17);
          g.fillStyle = T.stoneHi; g.fillRect(sx + 2, sy + 2, 17, 2);
          g.fillStyle = T.stoneLo; g.fillRect(sx + 20, sy + 13, 6, 2);
        }
      }
    }
    g.fillStyle = T.pathEdge;
    g.fillRect(67, GRID_Y - 2, 5, H - GRID_Y + 2);
    g.fillStyle = T.pathEdgeHi;
    g.fillRect(72, GRID_Y - 2, 2, H - GRID_Y + 2);

    // 草坪上沿的矮树篱
    for (let i = 0; i <= COLS; i++) {
      const hx = GRID_X + i * COL_W;
      fillEllBlocks(g, hx, GRID_Y + 3, 33, 13, T.hedgeA, 4);
      fillEllBlocks(g, hx - 8, GRID_Y - 3, 23, 10, T.hedgeB, 4);
      fillEllBlocks(g, hx - 10, GRID_Y - 7, 14, 6, T.hedgeC, 4);
      fillEllBlocks(g, hx + 10, GRID_Y, 16, 8, T.hedgeD, 4);
    }
    g.fillStyle = T.hedgeEdge;
    g.fillRect(68, GRID_Y - 10, GRID_X - 68, 10);
    g.fillStyle = T.hedgeHi;
    for (let x = 72; x < GRID_X; x += 16) g.fillRect(x, GRID_Y - 13 + ((x / 16) % 2) * 3, 12, 6);

    // 草坪格子
    for (let r = 0; r < ROWS; r++) {
      for (let cc = 0; cc < COLS; cc++) {
        const x = GRID_X + cc * COL_W;
        const y = rowTop(r);
        const light = (r + cc) % 2 === 0;
        g.fillStyle = light ? T.lawnA : T.lawnB;
        g.fillRect(x, y, COL_W, ROW_H);
        g.fillStyle = light ? T.lawnHiA : T.lawnHiB;
        g.fillRect(x, y, COL_W, 3);
        g.fillStyle = 'rgba(15,78,32,.11)';
        g.fillRect(x, y + ROW_H - 4, COL_W, 4);
        for (let k = 0; k < 3; k++) {
          const tx = x + 7 + Math.floor(hashL(cc, r, k * 3 + 1) * (COL_W - 22));
          const ty = y + 11 + Math.floor(hashL(cc, r, k * 3 + 2) * (ROW_H - 26));
          const style = hashL(cc, r, k * 3 + 3);
          if (style > 0.5) {
            g.fillStyle = T.grassLo; g.fillRect(tx, ty + 2, 2, 5); g.fillRect(tx + 4, ty, 2, 7);
            g.fillStyle = T.grassHi; g.fillRect(tx + 1, ty, 2, 3); g.fillRect(tx + 4, ty, 1, 2);
          } else {
            g.fillStyle = T.tuftLo; g.fillRect(tx, ty, 5, 2);
            g.fillStyle = T.tuftHi; g.fillRect(tx + 2, ty - 2, 2, 2);
          }
        }
        if (hashL(cc, r, 19) < T.flowerChance) {
          const fx = x + 14 + Math.floor(hashL(cc, r, 21) * (COL_W - 34));
          const fy = y + ROW_H - 20;
          g.fillStyle = T.grassLo; g.fillRect(fx + 3, fy + 4, 2, 6);
          const fc = hashL(cc, r, 23) > 0.76 ? T.flowerAlt : T.flowerA;
          g.fillStyle = fc; g.fillRect(fx, fy, 3, 3); g.fillRect(fx + 5, fy, 3, 3); g.fillRect(fx + 3, fy - 2, 2, 2); g.fillRect(fx + 3, fy + 2, 2, 2);
          g.fillStyle = T.flowerCore; g.fillRect(fx + 3, fy, 2, 2);
        }
      }
    }
    // 网格分隔线
    for (let cc = 0; cc <= COLS; cc++) {
      g.fillStyle = 'rgba(14,74,33,.16)';
      g.fillRect(GRID_X + cc * COL_W - 1, GRID_Y, 2, GRID_B - GRID_Y);
    }
    for (let r = 0; r <= ROWS; r++) {
      g.fillStyle = 'rgba(14,74,33,.19)';
      g.fillRect(GRID_X, GRID_Y + r * ROW_H - 1, GRID_R - GRID_X, 2);
      if (r < ROWS) {
        g.fillStyle = 'rgba(255,255,255,.07)';
        g.fillRect(GRID_X, GRID_Y + r * ROW_H + 2, GRID_R - GRID_X, 1);
      }
    }
    // 草坪外框
    g.fillStyle = '#1e5630';
    g.fillRect(GRID_X - 5, GRID_Y - 4, 5, GRID_B - GRID_Y + 8);
    g.fillRect(GRID_R, GRID_Y - 4, 5, GRID_B - GRID_Y + 8);
    g.fillRect(GRID_X - 5, GRID_B, GRID_R - GRID_X + 10, 4);
    g.fillStyle = '#4c9a4e';
    g.fillRect(GRID_X, GRID_Y - 2, GRID_R - GRID_X, 2);
    g.fillStyle = '#143f27';
    g.fillRect(GRID_X - 5, GRID_Y - 4, GRID_R - GRID_X + 10, 2);

    // 左侧小屋最后绘制，盖住小路左缘
    drawHouse(g, T);
    return c;
  }

  // 共享天空与云朵缓存；8 个主题的静态前景按需生成
  const skyCanvas = buildSky();
  const cloudCanvas = [buildCloud(0), buildCloud(1), buildCloud(2)];
  const frontCache = new Map();
  function getFront(themeKey) {
    const key = THEMES[themeKey] ? themeKey : 'morning';
    if (!frontCache.has(key)) frontCache.set(key, buildFront(key));
    return frontCache.get(key);
  }

  function drawClouds() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, 252);
    ctx.clip();
    for (let i = 0; i < CLOUDS.length; i++) {
      const cl = CLOUDS[i];
      const span = W + 380;
      let x = (cl.x + view.globalTime * cl.speed) % span;
      if (x < 0) x += span;
      x -= 190;
      const c = cloudCanvas[cl.v];
      ctx.drawImage(c, Math.round(x), cl.y, c.width * cl.block, c.height * cl.block);
    }
    ctx.restore();
  }

  function drawBaseScene(themeKey) {
    ctx.drawImage(skyCanvas, 0, 0);
    drawClouds();
    ctx.drawImage(getFront(themeKey || 'morning'), 0, 0);
  }

  // ===========================================================================
  // 流程控制
  // ===========================================================================
  function getDiff() { return DIFFS[state.difficulty] || DIFFS.standard; }

  function setBanner(title, sub, color, duration, wide) {
    state.banner = {
      title: title, sub: sub || '', color: color || '#ffe36b',
      t: 0, dur: duration || 2.5, wide: !!wide
    };
  }

  function showToast(text, color, dur, dedupe) {
    const d = dur || 1.8;
    if (dedupe !== false && state.toasts.length) {
      const last = state.toasts[state.toasts.length - 1];
      if (last.text === text && last.t < 0.55) { last.t = 0; last.dur = d; last.color = color || last.color; return; }
    }
    state.toasts.push({ text: text, color: color || '#fff2c8', t: 0, dur: d });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function clearedCount(difficulty) {
    let n = 0;
    const lc = prefs.levelCleared[difficulty] || {};
    for (let i = 0; i < LEVELS.length; i++) if (lc[String(LEVELS[i].id)]) n++;
    return n;
  }

  function totalBestTime(difficulty) {
    let sum = 0;
    const lb = prefs.levelBest[difficulty] || {};
    for (let i = 0; i < LEVELS.length; i++) sum += lb[String(LEVELS[i].id)] || 0;
    return sum;
  }

  function startLevel(levelIndex, difficulty) {
    const d = DIFFS[difficulty] ? difficulty : state.difficulty;
    const idx = clamp(Number(levelIndex) || 0, 0, LEVELS.length - 1);
    SFX.unlock();
    state = createState(d, 'playing', idx);
    prefs.difficulty = d;
    savePrefs();
    ui.hoverId = null;
    ui.pressedId = null;
    const level = state.level;
    setBanner('第 ' + level.id + ' 关 · ' + level.name, level.subtitle + ' · 第一波僵尸将在 ' + PREP_TIME + ' 秒后抵达', '#ffe36b', 2.8, true);
    showToast('点击卡片种植物 · 阳光自动吸取 · 共 ' + state.waves.length + ' 波', '#fff2c8', 2.6, true);
    announce('第' + level.id + '关，' + level.name + '。点击顶部卡片选择植物，再点击草坪种植。');
  }

  // 保留旧名字：调试接口 / 旧脚本里 startGame(difficulty) 等价于开始第 1 关
  function startGame(difficulty) { startLevel(0, difficulty); }

  function openLevelSelect() {
    SFX.unlock();
    state = createState(state.difficulty, 'levels', clamp(state.levelIndex, 0, LEVELS.length - 1));
    ui.hoverId = null;
    ui.pressedId = null;
    SFX.click();
    announce('关卡选择已打开。');
  }

  function quitToMenu() {
    state = createState(prefs.difficulty, 'menu', 0);
    ui.hoverId = null;
    ui.pressedId = null;
    announce('已返回主菜单。');
  }

  function finishWin(persist) {
    if (state.screen !== 'playing') return;
    const key = state.difficulty;
    const t = Math.max(1, state.time);
    const lid = String(state.level.id);
    const prev = (prefs.levelBest[key] && prefs.levelBest[key][lid]) || 0;
    const isNew = !prev || t < prev;
    state.newRecord = isNew;
    const saveRecord = persist === undefined ? !DEBUG : !!persist;
    if (saveRecord) {
      if (!prefs.levelBest[key]) prefs.levelBest[key] = {};
      if (!prefs.levelCleared[key]) prefs.levelCleared[key] = {};
      if (isNew) prefs.levelBest[key][lid] = t;
      prefs.levelCleared[key][lid] = true;
      if (!prefs.best[key] || t < prefs.best[key]) prefs.best[key] = t;
      prefs.wins[key] = (prefs.wins[key] || 0) + 1;
      state.bestShown = prefs.levelBest[key][lid] || t;
      savePrefs();
    } else {
      // 调试胜利只用于截图和测试，不写入本地最佳纪录 / 通关次数
      state.bestShown = isNew ? t : prev;
    }
    state.screen = 'won';
    state.overlayT = 0;
    state.helpOpen = false;
    state.selected = null;
    state.shovelMode = false;
    state.banner = null;
    state.toasts = [];
    state.confetti = [];
    state.confettiAcc = 0;
    state.flash = 0;
    ui.hoverId = null;
    ui.pressedId = null;
    SFX.win();
    announce('胜利！第' + state.level.id + '关' + state.level.name + '守住了。用时 ' + fmtTime(t) + '，击败僵尸 ' + state.stats.kills + ' 只。');
  }

  function finishLose() {
    if (state.screen !== 'playing') return;
    state.screen = 'lost';
    state.overlayT = 0;
    state.helpOpen = false;
    state.selected = null;
    state.shovelMode = false;
    state.banner = null;
    state.toasts = [];
    ui.hoverId = null;
    ui.pressedId = null;
    SFX.lose();
    announce('第' + state.level.id + '关防线被突破。别灰心，再试一次吧。');
  }

  function togglePause(force) {
    if (state.helpOpen) return;
    if (state.screen === 'playing' && force !== false) {
      state.screen = 'paused';
      ui.hoverId = null;
      ui.pressedId = null;
      SFX.pause();
      announce('游戏已暂停。');
    } else if (state.screen === 'paused' && force !== true) {
      state.screen = 'playing';
      ui.hoverId = null;
      ui.pressedId = null;
      SFX.resume();
      announce('继续游戏。');
    }
  }

  function toggleMute() {
    SFX.unlock();
    prefs.muted = !prefs.muted;
    SFX.setMuted(prefs.muted);
    savePrefs();
    if (!prefs.muted) SFX.click();
    announce(prefs.muted ? '音效已关闭。' : '音效已开启。');
  }

  function openHelp() {
    state.helpOpen = true;
    ui.hoverId = null;
    ui.pressedId = null;
    SFX.click();
    announce('玩法说明已打开。');
  }

  function closeHelp() {
    state.helpOpen = false;
    ui.hoverId = null;
    ui.pressedId = null;
    SFX.click();
    announce('玩法说明已关闭。');
  }

  function changeDifficulty(d) {
    if ((state.screen !== 'menu' && state.screen !== 'levels') || !DIFFS[d]) return;
    state.difficulty = d;
    state.sun = DIFFS[d].sunStart;
    prefs.difficulty = d;
    savePrefs();
    SFX.click();
    announce('已选择' + DIFFS[d].label + '难度。');
  }

  function toggleFullscreen() {
    SFX.click();
    try {
      if (document.fullscreenElement) {
        const p = document.exitFullscreen();
        if (p && p.catch) p.catch(function () {});
      } else if (shell.requestFullscreen) {
        const p = shell.requestFullscreen();
        if (p && p.catch) p.catch(function () {
          if (state.screen === 'playing') showToast('当前浏览器不允许全屏', '#ffb28a', 1.6);
        });
      } else if (state.screen === 'playing') {
        showToast('当前浏览器不支持全屏', '#ffb28a', 1.6);
      }
    } catch (err) {
      if (state.screen === 'playing') showToast('当前浏览器不允许全屏', '#ffb28a', 1.6);
    }
  }

  // ===========================================================================
  // 选卡 / 种植 / 铲除
  // ===========================================================================
  function selectCard(i) {
    if (state.screen !== 'playing' || state.helpOpen) return;
    const def = PLANT_DEFS[i];
    if (!def) return;
    if (state.selected === i) {
      state.selected = null;
      SFX.deselect();
      return;
    }
    if (state.cooldowns[i] > 0.001) {
      showToast('这株植物还在冷却中', '#ffd38b');
      SFX.deny();
      return;
    }
    if (state.sun < def.cost) {
      showToast('阳光不足，再收集一些阳光吧！', '#ffd86b');
      SFX.deny();
      return;
    }
    state.selected = i;
    state.shovelMode = false;
    SFX.select();
  }

  function toggleShovel() {
    if (state.screen !== 'playing' || state.helpOpen) return;
    state.shovelMode = !state.shovelMode;
    state.selected = null;
    if (state.shovelMode) SFX.select(); else SFX.deselect();
  }

  function cancelSelection() {
    if (state.selected !== null || state.shovelMode) {
      state.selected = null;
      state.shovelMode = false;
      SFX.deselect();
    }
  }

  function makePlant(typeIdx, row, col) {
    const def = PLANT_DEFS[typeIdx];
    const top = rowTop(row);
    return {
      type: typeIdx, key: def.key, row: row, col: col,
      x: cellX(col), hp: def.hp, maxHp: def.hp,
      age: 0, phase: rand(0, TAU), hitFlash: 0, anim: 0,
      dead: false,
      shotCd: rand(0.45, 0.7),
      produceCd: rand(4.6, 5.2),
      pending: [],
      fuse: def.key === 'jalapeno' ? 0.85 : 0.95,
      armCd: 5.0,
      volley: 0,
      magnetCd: 2.5,
      spikeCd: 0.2
    };
  }

  function tryPlantAt(i, row, col) {
    if (state.screen !== 'playing' || state.helpOpen) return false;
    const def = PLANT_DEFS[i];
    if (!def || row < 0 || row >= ROWS || col < 0 || col >= COLS) return false;
    const at = idxOf(row, col);
    if (state.grid[at]) {
      showToast('这块草坪已经种了植物');
      SFX.deny();
      return false;
    }
    if (state.cooldowns[i] > 0.001) {
      showToast('这株植物还在冷却中', '#ffd38b');
      SFX.deny();
      return false;
    }
    if (state.sun < def.cost) {
      showToast('阳光不足，再收集一些阳光吧！', '#ffd86b');
      SFX.deny();
      return false;
    }
    const p = makePlant(i, row, col);
    state.plants.push(p);
    state.grid[at] = p;
    state.sun -= def.cost;
    state.cooldowns[i] = def.cd;
    state.stats.planted++;
    state.selected = null;
    state.sunPulse = 0.25;
    const top = rowTop(row);
    burst(p.x, top + 80, ['#c89a59', '#ae8148', '#e3bd7e', '#8d6c3f'], 8, {
      minSpeed: 30, maxSpeed: 95, minSize: 3, maxSize: 5, minLife: 0.25, maxLife: 0.5, gravity: 180
    });
    addShockwave(p.x, top + 80, 8, 38, 'rgba(255,241,186,.75)', 0.25, 5);
    SFX.plant();
    if (state.stats.planted === 1) {
      showToast('干得漂亮！僵尸靠近时射手会自动开火', '#fff2c8', 2.2);
    }
    announce('种下了' + def.name + '。');
    return true;
  }

  function handleShovel(cell) {
    if (!cell) return;
    const at = idxOf(cell.row, cell.col);
    const p = state.grid[at];
    if (!p) {
      showToast('这里没有植物可以铲除');
      SFX.deny();
      return;
    }
    const top = rowTop(cell.row);
    removePlant(p, 'shovel');
    state.plants = state.plants.filter(function (x) { return !x.dead; });
    burst(p.x, top + 60, plantColors(p.key), 9, {
      minSpeed: 35, maxSpeed: 120, minSize: 3, maxSize: 6, minLife: 0.3, maxLife: 0.55, gravity: 190, rotate: true
    });
    burst(p.x, top + 80, ['#c89a59', '#ae8148', '#e3bd7e'], 5, {
      minSpeed: 20, maxSpeed: 70, minSize: 3, maxSize: 5, minLife: 0.25, maxLife: 0.45, gravity: 160
    });
    state.shovelMode = false;
    SFX.shovel();
    showToast('已铲除' + PLANT_DEFS[p.type].name, '#ffe9bd', 1.2);
    announce('已铲除' + PLANT_DEFS[p.type].name + '。');
  }

  // ===========================================================================
  // 粒子与特效
  // ===========================================================================
  function addParticle(p) {
    if (state.particles.length >= 560) return;
    const life = p.life === undefined ? 0.6 : p.life;
    const part = Object.assign({
      life: life, maxLife: life, vx: 0, vy: 0, g: 0, size: 4,
      color: '#ffffff', rot: 0, vr: 0
    }, p);
    part.life = life;
    part.maxLife = life;
    state.particles.push(part);
  }

  function burst(x, y, colors, count, o) {
    const opts = o || {};
    for (let i = 0; i < count; i++) {
      const angle = opts.angle === undefined
        ? rand(0, TAU)
        : opts.angle + rand(-(opts.spread === undefined ? 0.7 : opts.spread), (opts.spread === undefined ? 0.7 : opts.spread));
      const speed = rand(opts.minSpeed === undefined ? 40 : opts.minSpeed, opts.maxSpeed === undefined ? 120 : opts.maxSpeed);
      const life = rand(opts.minLife === undefined ? 0.32 : opts.minLife, opts.maxLife === undefined ? 0.72 : opts.maxLife);
      addParticle({
        x: x + rand(-4, 4), y: y + rand(-4, 4),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        g: opts.gravity === undefined ? 120 : opts.gravity,
        size: randInt(opts.minSize || 3, opts.maxSize || 7),
        color: pick(colors), life: life,
        vr: opts.rotate ? rand(-9, 9) : 0
      });
    }
  }

  function addShockwave(x, y, r0, r1, color, life, size) {
    state.shockwaves.push({
      x: x, y: y, r0: r0, r1: r1, r: r0, color: color,
      life: life, maxLife: life, size: size || 6
    });
  }

  function addFloater(text, x, y, color) {
    state.floaters.push({ text: text, x: x, y: y, vy: -42, life: 0.95, maxLife: 0.95, color: color || '#ffe36b' });
  }

  function plantColors(key) {
    if (key === 'sunflower') return ['#ffe067', '#f5b52d', '#4fb34a', '#8bda63'];
    if (key === 'snowpea') return ['#8fe9f4', '#d5fbff', '#3da7b5', '#67c9a2'];
    if (key === 'wallnut') return ['#bd8348', '#e1ae70', '#8c592f', '#4c8e43'];
    if (key === 'cherry') return ['#e64d4d', '#ff8a78', '#6fba50', '#7c1e29'];
    if (key === 'repeater') return ['#67c34b', '#9de36b', '#3a8c3b', '#c4ee86'];
    return ['#5fbd48', '#9ae36a', '#338b38', '#c4ee86'];
  }

  function updateEffects(dt) {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    state.particles = state.particles.filter(function (p) { return p.life > 0 && p.y < H + 70; });

    for (let i = 0; i < state.shockwaves.length; i++) {
      const s = state.shockwaves[i];
      s.life -= dt;
      const t = 1 - clamp(s.life / s.maxLife, 0, 1);
      s.r = lerp(s.r0, s.r1, easeOutCubic(t));
    }
    state.shockwaves = state.shockwaves.filter(function (s) { return s.life > 0; });

    for (let i = 0; i < state.floaters.length; i++) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy += 22 * dt;
    }
    state.floaters = state.floaters.filter(function (f) { return f.life > 0; });

    for (let i = 0; i < state.scorches.length; i++) state.scorches[i].life -= dt;
    state.scorches = state.scorches.filter(function (s) { return s.life > 0; });

    state.flash = Math.max(0, state.flash - dt * 2.2);
    state.shake = Math.max(0, state.shake - dt * 34);
  }

  // ===========================================================================
  // 阳光
  // ===========================================================================
  function makeSun(sx, sy, tx, ty, speed, stateName, life) {
    return {
      sx: sx, sy: sy, tx: tx, ty: ty, x: sx, y: sy,
      value: 25, speed: speed, state: stateName || 'fall', age: 0,
      life: life || 0, phase: rand(0, TAU), ct: 0,
      autoCd: 0, fromX: sx, fromY: sy, dead: false
    };
  }

  function spawnSkySun() {
    const sx = rand(GRID_X + 45, GRID_R - 45);
    const sy = 122 + rand(0, 14);
    const tx = clamp(sx + rand(-70, 70), GRID_X + 42, GRID_R - 42);
    const ty = rand(320, GRID_B - 66);
    const s = makeSun(sx, sy, tx, ty, rand(88, 118), 'fall', 0);
    state.suns.push(s);
    return s;
  }

  function spawnSunFromPlant(p) {
    const top = rowTop(p.row);
    const s = makeSun(
      p.x + rand(-8, 8), top + rand(28, 32),
      clamp(p.x + rand(-28, 28), GRID_X + 34, GRID_R - 34), top + rand(60, 72),
      rand(96, 122), 'fall', 0
    );
    state.suns.push(s);
    return s;
  }

  function collectSun(s) {
    if (!s || s.dead || s.state === 'collect') return false;
    s.state = 'collect';
    s.ct = 0;
    s.fromX = s.x;
    s.fromY = s.y;
    state.sun += s.value;
    state.stats.sun += s.value;
    state.sunPulse = 0.25;
    addFloater('+' + s.value, s.x, s.y - 34, '#ffe46a');
    for (let i = 0; i < 6; i++) {
      addParticle({
        x: s.x + rand(-14, 14), y: s.y + rand(-14, 14),
        vx: rand(-45, 45), vy: rand(-80, -20), g: 100,
        life: rand(0.25, 0.45), size: randInt(3, 6),
        color: pick(['#fff3a4', '#ffd447', '#ffefc0'])
      });
    }
    SFX.sunCollect();
    return true;
  }

  function updateSkySunTimer(dt) {
    state.skySunTimer -= dt;
    if (state.skySunTimer <= 0) {
      spawnSkySun();
      const d = getDiff();
      state.skySunTimer = rand(d.sunMin, d.sunMax);
    }
  }

  function updateSuns(dt) {
    for (let i = 0; i < state.suns.length; i++) {
      const s = state.suns[i];
      if (s.dead) continue;
      s.age += dt;
      if (s.state === 'fall') {
        s.y += s.speed * dt;
        const dist = Math.max(1, s.ty - s.sy);
        const t = clamp((s.y - s.sy) / dist, 0, 1);
        s.x = lerp(s.sx, s.tx, t);
        if (t >= 1) {
          // 落地后只停留一小会儿，随后自动“吸取”飞入左上角银行
          s.x = s.tx; s.y = s.ty; s.state = 'idle'; s.life = 10.5; s.age = 0; s.autoCd = 0.25;
        }
      } else if (s.state === 'idle') {
        s.life -= dt;
        s.autoCd -= dt;
        if (s.autoCd <= 0) {
          collectSun(s);
        } else if (s.life <= 0) {
          s.dead = true;
        }
      } else if (s.state === 'collect') {
        s.ct += dt / 0.42;
        const t = easeInOutQuad(clamp(s.ct, 0, 1));
        s.x = lerp(s.fromX, SUN_FLY_X, t);
        s.y = lerp(s.fromY, SUN_FLY_Y, t) - Math.sin(t * Math.PI) * 38;
        if (t >= 1) s.dead = true;
      }
    }
    state.suns = state.suns.filter(function (s) { return !s.dead; });
  }

  // ===========================================================================
  // 植物
  // ===========================================================================
  function rowHasZombie(row, minX) {
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (!z.dead && z.row === row && z.x > minX && z.x < W + 90) return true;
    }
    return false;
  }

  function firePea(p, kind, isSecond) {
    const y = rowTop(p.row) + 35;
    state.projectiles.push({
      x: p.x + 32, y: y, row: p.row, kind: kind,
      vx: 440, damage: 20, age: 0
    });
    p.anim = 0.17;
    const col = kind === 'snow' ? ['#d9fbff', '#8ce8f4', '#ffffff'] : ['#b8ef85', '#7bda4e', '#e8ffc4'];
    for (let i = 0; i < 2; i++) {
      addParticle({
        x: p.x + 38 + rand(0, 6), y: y + rand(-7, 7),
        vx: rand(40, 110), vy: rand(-26, 26), g: 0,
        life: rand(0.1, 0.2), size: randInt(2, 4), color: pick(col)
      });
    }
    SFX.shoot(kind);
  }

  function nearestZombieAhead(row, minX) {
    let best = null;
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (z.dead || z.row !== row) continue;
      if (z.x > minX && z.x < W + 110 && (!best || z.x < best.x)) best = z;
    }
    return best;
  }

  function fireLob(p, target, butter) {
    const sx = p.x + 12;
    const sy = rowTop(p.row) + 30;
    state.projectiles.push({
      kind: 'lob', variant: butter ? 'butter' : 'kernel',
      row: p.row, x: sx, y: sy, startX: sx, startY: sy,
      target: target, tx: target.x, t: 0, dur: 0.62,
      damage: butter ? 40 : 25, spin: rand(0, TAU), dead: false
    });
    p.anim = 0.24;
    SFX.lob(butter);
  }

  function explodePotato(p, target) {
    if (p.dead) return;
    const top = rowTop(p.row);
    removePlant(p, 'used');
    burst(p.x, top + 58, ['#fff7b6', '#ffe153', '#ffb22d', '#ff7d2d', '#8c5d35', '#d7a35e'], 24, {
      minSpeed: 55, maxSpeed: 230, minSize: 4, maxSize: 10, minLife: 0.3, maxLife: 0.65, gravity: 220, rotate: true
    });
    addShockwave(p.x, top + 60, 14, 98, '#ffe174', 0.36, 7);
    state.scorches.push({ x: p.x, row: p.row, life: 1.8, maxLife: 1.8 });
    state.shake = Math.max(state.shake, 9);
    if (target && !target.dead) damageZombie(target, 1800, 'potato');
    SFX.explosion();
  }

  function explodeJalapeno(p) {
    if (p.dead) return;
    const top = rowTop(p.row);
    const cy = top + 44;
    removePlant(p, 'used');
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (!z.dead && z.row === p.row) damageZombie(z, 1600, 'jalapeno');
    }
    for (let c = 0; c < COLS; c++) {
      const cx = cellX(c);
      burst(cx, cy, ['#fff7b6', '#ffe153', '#ffb22d', '#ff7d2d', '#e5492f'], 8, {
        minSpeed: 40, maxSpeed: 170, minSize: 4, maxSize: 9, minLife: 0.3, maxLife: 0.65, gravity: 80, rotate: true
      });
      state.scorches.push({ x: cx, row: p.row, life: 2.4, maxLife: 2.4 });
    }
    addShockwave(p.x, cy, 26, 420, '#ffe16d', 0.55, 9);
    addShockwave(p.x, cy, 16, 300, '#ff8b35', 0.42, 8);
    state.shake = Math.max(state.shake, 17);
    state.flash = 0.5;
    SFX.explosion();
  }

  function magnetTry(p) {
    let target = null;
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (z.dead || z.type !== 'bucket' || z.armorLost) continue;
      if (Math.abs(z.row - p.row) > 1) continue;
      if (z.x < p.x - 36 || z.x > p.x + COL_W * 3.7) continue;
      if (!target || z.x < target.x) target = z;
    }
    if (!target) { p.magnetCd = 0.22; return false; }
    target.armorLost = true;
    armorBurst(target);
    addShockwave(p.x, rowTop(p.row) + 42, 10, 64, '#d8bfff', 0.42, 6);
    for (let k = 0; k < 8; k++) {
      addParticle({
        x: lerp(p.x, target.x, k / 8), y: lerp(rowTop(p.row) + 34, rowTop(target.row) + 18, k / 8) + Math.sin(k) * 10,
        vx: rand(-15, 15), vy: rand(-12, 12), g: 0,
        life: rand(0.22, 0.42), size: randInt(3, 5), color: pick(['#e0cbff', '#b799ff', '#ffffff'])
      });
    }
    addFloater('磁力吸取!', p.x, rowTop(p.row) + 14, '#e4ccff');
    p.anim = 0.45;
    p.magnetCd = 8.0;
    SFX.armorPop();
    return true;
  }

  function updatePlants(dt) {
    for (let i = 0; i < state.plants.length; i++) {
      const p = state.plants[i];
      if (p.dead) continue;
      p.age += dt;
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.anim > 0) p.anim = Math.max(0, p.anim - dt);

      if (p.key === 'sunflower') {
        p.produceCd -= dt;
        if (p.produceCd <= 0) {
          p.produceCd = 7.5;
          spawnSunFromPlant(p);
          for (let k = 0; k < 4; k++) {
            addParticle({
              x: p.x + rand(-12, 12), y: rowTop(p.row) + 26 + rand(-14, 6),
              vx: rand(-24, 24), vy: rand(-42, -12), g: 25,
              life: rand(0.35, 0.6), size: randInt(3, 5), color: pick(['#ffe36a', '#fff2a0', '#ffd04b'])
            });
          }
        }
      } else if (p.key === 'peashooter' || p.key === 'snowpea' || p.key === 'repeater') {
        p.shotCd -= dt;
        if (p.shotCd <= 0 && rowHasZombie(p.row, p.x + 8)) {
          if (p.key === 'peashooter') {
            p.shotCd = 1.35;
            firePea(p, 'normal');
          } else if (p.key === 'snowpea') {
            p.shotCd = 1.4;
            firePea(p, 'snow');
          } else {
            p.shotCd = 1.45;
            firePea(p, 'normal');
            p.pending.push({ delay: 0.17, kind: 'normal' });
          }
        }
        if (p.pending.length) {
          for (let k = p.pending.length - 1; k >= 0; k--) {
            p.pending[k].delay -= dt;
            if (p.pending[k].delay <= 0) {
              const kind = p.pending[k].kind;
              p.pending.splice(k, 1);
              firePea(p, kind, true);
            }
          }
        }
      } else if (p.key === 'cherry') {
        p.fuse -= dt;
        if (p.fuse <= 0) explodeCherry(p);
      } else if (p.key === 'potatomine') {
        if (!p.armed) {
          p.armCd -= dt;
          if (p.armCd <= 0) {
            p.armed = true;
            p.anim = 0.35;
            addShockwave(p.x, rowTop(p.row) + 70, 6, 34, '#ffe38a', 0.28, 4);
            addFloater('就绪!', p.x, rowTop(p.row) + 20, '#ffe36a');
            SFX.armorPop();
          }
        } else {
          let trig = null;
          for (let k = 0; k < state.zombies.length; k++) {
            const z = state.zombies[k];
            if (z.dead || z.row !== p.row) continue;
            if (z.x >= p.x - 26 && z.x <= p.x + 78) {
              if (!trig || z.x < trig.x) trig = z;
            }
          }
          if (trig) explodePotato(p, trig);
        }
      } else if (p.key === 'kernelpult') {
        p.shotCd -= dt;
        if (p.shotCd <= 0) {
          const target = nearestZombieAhead(p.row, p.x + 10);
          if (target) {
            p.volley++;
            const butter = p.volley % 4 === 0;
            fireLob(p, target, butter);
            p.shotCd = 2.2;
          }
        }
      } else if (p.key === 'jalapeno') {
        p.fuse -= dt;
        if (p.fuse <= 0) explodeJalapeno(p);
      } else if (p.key === 'spikeweed') {
        p.spikeCd -= dt;
        if (p.spikeCd <= 0) {
          let hitAny = false;
          for (let k = 0; k < state.zombies.length; k++) {
            const z = state.zombies[k];
            if (z.dead || z.row !== p.row) continue;
            if (Math.abs(z.x - p.x) <= COL_W * 0.56) {
              damageZombie(z, 24, 'spike');
              hitAny = true;
            }
          }
          if (hitAny) {
            p.anim = 0.18;
            p.spikeCd = 0.55;
            SFX.spike();
            for (let k = 0; k < 4; k++) {
              addParticle({ x: p.x + rand(-40, 40), y: rowTop(p.row) + 66, vx: rand(-25, 25), vy: rand(-70, -20), g: 140, life: rand(0.16, 0.3), size: randInt(3, 5), color: pick(['#d2e6b1', '#91bd6d', '#f4e6bc']) });
            }
          } else {
            p.spikeCd = 0.12;
          }
        }
      } else if (p.key === 'magnetshroom') {
        p.magnetCd -= dt;
        if (p.magnetCd <= 0) magnetTry(p);
      }
    }
  }

  function explodeCherry(p) {
    if (p.dead) return;
    const cy = rowTop(p.row) + 46;
    removePlant(p, 'used');
    state.stats.cherries++;
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (z.dead) continue;
      if (Math.abs(z.row - p.row) <= 1 && Math.abs(z.x - (p.x + 10)) <= COL_W * 1.5 + 6) {
        damageZombie(z, 1600, 'explode');
      }
    }
    state.shake = Math.max(state.shake, 15);
    state.flash = 0.42;
    addShockwave(p.x, cy + 8, 22, 178, '#ffe16d', 0.52, 8);
    addShockwave(p.x, cy + 8, 12, 140, '#ff8b35', 0.4, 7);
    burst(p.x, cy, ['#fff7b6', '#ffe153', '#ffb22d', '#ff7d2d', '#e5492f'], 36, {
      minSpeed: 70, maxSpeed: 300, minSize: 5, maxSize: 12, minLife: 0.35, maxLife: 0.8, gravity: 160
    });
    burst(p.x, cy - 10, ['#4b3c33', '#6c5747', '#8b6b4e'], 12, {
      minSpeed: 20, maxSpeed: 100, minSize: 6, maxSize: 11, minLife: 0.55, maxLife: 1.0, gravity: -35, angle: -Math.PI / 2, spread: 1.1
    });
    state.scorches.push({ x: p.x, row: p.row, life: 2.8, maxLife: 2.8 });
    SFX.explosion();
  }

  // ===========================================================================
  // 僵尸
  // ===========================================================================
  function spawnZombie(type, row, x, entry) {
    const def = ZOMBIE_DEFS[type] || ZOMBIE_DEFS.basic;
    const d = getDiff();
    const t = ZOMBIE_DEFS[type] ? type : 'basic';
    const isBoss = t === 'boss';
    const bc = isBoss ? (state.level.boss || { name: '僵王博士', hp: def.hp, minion: 'basic', minionCount: 2, summonEvery: 12, rageEvery: 8, firstSummon: 6, rageSpeed: 1.3, rageAt: 0.5 }) : null;
    const hp = Math.round((entry && entry.hp ? entry.hp : (isBoss ? (bc.hp || def.hp) : def.hp)) * d.hp);
    const z = {
      type: t, row: clamp(row === undefined ? 2 : row, 0, ROWS - 1),
      x: x === undefined ? rand(W + 10, W + 52) : x,
      hp: hp, maxHp: hp,
      speed: def.speed * d.speed * rand(0.95, 1.05),
      atk: def.atk * d.atk, atkCd: def.atkCd,
      age: rand(0, 2), phase: rand(0, 3),
      slowTimer: 0, hitFlash: 0, biteCd: 0.25, biteAnim: 0,
      stunTimer: 0, armorLost: false, dead: false, blocked: false
    };
    if (isBoss) {
      z.bossName = bc.name || def.name;
      z.bossHp = hp;
      z.minion = bc.minion || 'basic';
      z.minionCount = bc.minionCount || 2;
      z.summonEvery = bc.summonEvery || 12;
      z.rageEvery = bc.rageEvery || 8;
      z.summonCd = bc.firstSummon || 5.5;
      z.rageSpeed = bc.rageSpeed || 1.3;
      z.rageAt = bc.rageAt || 0.5;
      z.raged = false;
    }
    state.zombies.push(z);
    return z;
  }

  function armorBurst(z) {
    const top = rowTop(z.row);
    const cols = z.type === 'bucket'
      ? ['#a8bbc0', '#d5e0dd', '#708992', '#59696d']
      : ['#f3a12e', '#ffd15c', '#d2771e', '#8b4616'];
    burst(z.x - 2, top + 16, cols, 10, {
      minSpeed: 45, maxSpeed: 150, minSize: 4, maxSize: 8, minLife: 0.35, maxLife: 0.7, gravity: 260, rotate: true
    });
  }

  function killZombie(z, kind) {
    if (z.dead) return;
    z.dead = true;
    z.hp = 0;
    state.stats.kills++;
    const top = rowTop(z.row);
    const cols = ['#6a4f89', '#4c3869', '#a7c77e', '#7f9f62', '#333d4d', '#9c6c4a'];
    if (!z.armorLost && z.type === 'cone') cols.push('#f09a2a', '#ffd15c');
    if (!z.armorLost && z.type === 'bucket') cols.push('#a6b8bc', '#d5e0dc');
    if (z.type === 'flag') cols.push('#d8453f', '#ffe16a');
    if (z.type === 'boss') {
      state.stats.bossKills++;
      cols.push('#ffd45e', '#7b5a9a', '#c5d3d4', '#ffe7a0');
      burst(z.x, top + 38, cols, 34, {
        minSpeed: 70, maxSpeed: 290, minSize: 5, maxSize: 12, minLife: 0.5, maxLife: 1.05, gravity: 220, rotate: true
      });
      addShockwave(z.x, top + 55, 30, 260, '#ffe36c', 0.65, 11);
      state.shake = Math.max(state.shake, 18);
      state.flash = Math.max(state.flash, 0.32);
      addFloater('BOSS 击破!', z.x - 12, top + 8, '#ffe36a');
      showToast((z.bossName || '僵王') + ' 被击败了！清理剩余僵尸！', '#ffe36a', 2.6, false);
      SFX.bossDown();
    }
    burst(z.x, top + 48, cols, 12, {
      minSpeed: 50, maxSpeed: 180, minSize: 4, maxSize: 8, minLife: 0.4, maxLife: 0.8, gravity: 260, rotate: true
    });
    burst(z.x, top + 64, ['#d9d3b8', '#bdb79f'], 5, {
      minSpeed: 15, maxSpeed: 60, minSize: 4, maxSize: 7, minLife: 0.35, maxLife: 0.6, gravity: 30
    });
    SFX.zombieDie();
  }

  function damageZombie(z, dmg, kind) {
    if (z.dead) return;
    z.hp -= dmg;
    z.hitFlash = 0.09;
    if (kind === 'snow') z.slowTimer = 2.8;
    if (kind === 'butter' && z.type !== 'boss') z.stunTimer = Math.max(z.stunTimer || 0, 1.6);
    if (z.type === 'boss' && z.hp > 0 && !z.raged && z.hp <= z.maxHp * (z.rageAt || 0.5)) {
      z.raged = true;
      z.summonCd = Math.min(z.summonCd, 2.0);
      addShockwave(z.x, rowTop(z.row) + 56, 24, 190, '#ff8762', 0.6, 10);
      state.shake = Math.max(state.shake, 10);
      showToast((z.bossName || '僵王') + ' 进入狂暴状态！', '#ffb07a', 2.4, false);
      announce((z.bossName || '僵王') + ' 进入狂暴状态！');
      SFX.boss();
    }
    if (z.hp > 0 && !z.armorLost && (z.type === 'cone' || z.type === 'bucket')) {
      const threshold = z.type === 'cone' ? 0.42 : 0.38;
      if (z.hp <= z.maxHp * threshold) {
        z.armorLost = true;
        armorBurst(z);
        SFX.armorPop();
      }
    }
    if (z.hp <= 0) killZombie(z, kind);
  }

  function removePlant(p, cause) {
    if (!p || p.dead) return;
    p.dead = true;
    const at = idxOf(p.row, p.col);
    if (state.grid[at] === p) state.grid[at] = null;
    if (cause === 'eaten') {
      state.stats.plantsLost++;
      const top = rowTop(p.row);
      burst(p.x, top + 42, plantColors(p.key), 11, {
        minSpeed: 40, maxSpeed: 140, minSize: 3, maxSize: 7, minLife: 0.3, maxLife: 0.65, gravity: 200, rotate: true
      });
      addShockwave(p.x, top + 48, 6, 46, 'rgba(255,244,196,.7)', 0.26, 5);
      SFX.plantDie();
    }
  }

  function damagePlant(p, dmg) {
    if (!p || p.dead) return;
    p.hp -= dmg;
    p.hitFlash = 0.13;
    if (p.key === 'wallnut') {
      addParticle({
        x: p.x + rand(-18, 18), y: rowTop(p.row) + rand(30, 58),
        vx: rand(-35, 35), vy: rand(-70, -20), g: 170,
        life: 0.4, size: randInt(3, 5), color: pick(['#bb8247', '#ddb073', '#8f5f36'])
      });
    }
    if (p.hp <= 0) removePlant(p, 'eaten');
  }

  function triggerMower(row) {
    const m = state.mowers[row];
    if (!m || m.status !== 'ready') return;
    m.status = 'running';
    m.x = MOWER_X;
    m.anim = 0;
    m.dust = 0;
    state.stats.mowers++;
    state.shake = Math.max(state.shake, 5);
    SFX.mower();
    announce('小推车出动！');
  }

  function bossSummon(z) {
    const top = rowTop(z.row);
    const count = (z.minionCount || 2) + (z.raged ? 1 : 0);
    const rows = [];
    let guard = 0;
    while (rows.length < count && guard++ < 30) {
      const r = randInt(0, ROWS - 1);
      if (rows.indexOf(r) < 0) rows.push(r);
    }
    for (let i = 0; i < rows.length; i++) {
      spawnZombie(z.minion || 'basic', rows[i], W + rand(16, 86));
      addShockwave(W - 28, rowTop(rows[i]) + 48, 8, 70, '#ffb07a', 0.35, 6);
    }
    showToast((z.bossName || '僵王') + ' 召唤了增援！', '#ffb689', 1.8, false);
    addShockwave(z.x, top + 48, 20, 134, '#ffb07a', 0.42, 8);
    state.shake = Math.max(state.shake, 6);
    SFX.boss();
  }

  function updateZombies(dt) {
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (z.dead) continue;
      z.age += dt;
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.biteAnim > 0) z.biteAnim = Math.max(0, z.biteAnim - dt);
      if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);
      if (z.biteCd > 0) z.biteCd -= dt;
      if (z.stunTimer > 0) z.stunTimer = Math.max(0, z.stunTimer - dt);

      if (z.type === 'boss') {
        z.summonCd -= dt;
        if (z.summonCd <= 0) {
          bossSummon(z);
          z.summonCd = z.raged ? z.rageEvery : z.summonEvery;
        }
      }

      if (z.stunTimer > 0) {
        z.blocked = true;
        continue;
      }

      let target = null;
      const reach = z.type === 'boss' ? 74 : 56;
      for (let k = 0; k < state.plants.length; k++) {
        const p = state.plants[k];
        if (p.dead || p.row !== z.row) continue;
        if (p.key === 'spikeweed') continue;
        if (p.x <= z.x + reach && p.x >= z.x - 22) {
          if (!target || p.x > target.x) target = p;
        }
      }

      if (target) {
        z.blocked = true;
        if (z.biteCd <= 0) {
          damagePlant(target, z.atk);
          z.biteCd = z.atkCd;
          z.biteAnim = z.type === 'boss' ? 0.34 : 0.28;
          if (z.type === 'boss') {
            // BOSS 重击：主目标承受 220 伤害，同一行相邻植物受到 30% 溅射
            addShockwave(target.x, rowTop(z.row) + 62, 12, 110, '#ffd36a', 0.38, 8);
            burst(target.x, rowTop(z.row) + 46, ['#fff0a8', '#ffc94c', '#c69440', '#8b5d3d'], 13, {
              minSpeed: 45, maxSpeed: 160, minSize: 4, maxSize: 8, minLife: 0.3, maxLife: 0.6, gravity: 220, rotate: true
            });
            for (let k = 0; k < state.plants.length; k++) {
              const p2 = state.plants[k];
              if (p2.dead || p2 === target || p2.row !== z.row) continue;
              if (Math.abs(p2.x - target.x) <= COL_W * 1.05) damagePlant(p2, Math.round(z.atk * 0.3));
            }
            state.shake = Math.max(state.shake, 8);
            SFX.bossSmash();
          } else {
            SFX.chomp();
          }
        }
      } else {
        z.blocked = false;
        const slowFactor = z.type === 'boss' ? 0.72 : 0.5;
        let speed = z.speed * (z.slowTimer > 0 ? slowFactor : 1);
        if (z.type === 'boss' && z.raged) speed *= (z.rageSpeed || 1.3);
        z.x -= speed * dt;
        z.biteCd = Math.min(z.biteCd, 0.3);
      }

      const m = state.mowers[z.row];
      if (z.x < MOWER_TRIGGER && m.status === 'ready') {
        triggerMower(z.row);
      } else if (z.x < LOSS_X && m.status === 'gone') {
        finishLose();
        return;
      } else if (z.x < -120) {
        finishLose();
        return;
      }
    }
  }

  function updateMowers(dt) {
    for (let r = 0; r < ROWS; r++) {
      const m = state.mowers[r];
      if (m.status !== 'running') continue;
      m.anim += dt;
      m.x += 580 * dt;
      m.dust -= dt;
      if (m.dust <= 0) {
        m.dust = 0.045;
        addParticle({
          x: m.x - 28 + rand(-5, 5), y: rowTop(r) + 82 + rand(-4, 2),
          vx: rand(-70, -25), vy: rand(-36, -10), g: 40,
          life: rand(0.3, 0.55), size: randInt(5, 8),
          color: pick(['#d9d4ba', '#c8c2aa', '#ede6ca'])
        });
      }
      for (let i = 0; i < state.zombies.length; i++) {
        const z = state.zombies[i];
        if (z.dead || z.row !== r) continue;
        if (z.x >= m.x - 100 && z.x <= m.x + 58) {
          damageZombie(z, 9999, 'mower');
        }
      }
      if (m.x > W + 110) m.status = 'gone';
    }
  }

  function updateProjectiles(dt) {
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      p.age += dt;
      if (p.kind === 'lob') {
        p.t += dt / p.dur;
        const t = clamp(p.t, 0, 1);
        const tx = (p.target && !p.target.dead) ? p.target.x : p.tx;
        const endY = rowTop(p.row) + 44;
        const peak = 56 + Math.min(74, Math.abs(tx - p.startX) * 0.055);
        p.x = lerp(p.startX, tx, t);
        p.y = lerp(p.startY, endY, t) - Math.sin(Math.PI * t) * peak;
        p.spin += dt * 10;
        if (t >= 1) {
          let hit = null;
          if (p.target && !p.target.dead && p.target.row === p.row) {
            hit = p.target;
          } else {
            let bestD = 86;
            for (let k = 0; k < state.zombies.length; k++) {
              const z = state.zombies[k];
              if (z.dead || z.row !== p.row) continue;
              const d = Math.abs(z.x - tx);
              if (d < bestD) { bestD = d; hit = z; }
            }
          }
          if (hit) {
            const butter = p.variant === 'butter';
            burst(p.x, p.y, butter ? ['#fff7c4', '#ffe36b', '#ffd13a', '#ffffff'] : ['#fff2a0', '#ffd04d', '#f0a52d', '#ffffff'], 7, {
              minSpeed: 25, maxSpeed: 100, minSize: 3, maxSize: 6, minLife: 0.2, maxLife: 0.4, gravity: 100, angle: 0, spread: 1.1
            });
            damageZombie(hit, p.damage, butter ? 'butter' : 'kernel');
            SFX.hit();
          }
          p.dead = true;
        }
        continue;
      }
      p.x += p.vx * dt;
      let hit = null;
      for (let k = 0; k < state.zombies.length; k++) {
        const z = state.zombies[k];
        if (z.dead || z.row !== p.row) continue;
        if (p.x >= z.x - 28 && p.x <= z.x + 30) {
          if (!hit || z.x < hit.x) hit = z;
        }
      }
      if (hit) {
        const cols = p.kind === 'snow'
          ? ['#e5fcff', '#9beaf4', '#5ec6db', '#ffffff']
          : ['#b7ef84', '#7bda4e', '#e4ffc2', '#4aac3e'];
        burst(p.x + 6, p.y, cols, 5, {
          minSpeed: 25, maxSpeed: 90, minSize: 3, maxSize: 5, minLife: 0.18, maxLife: 0.32, gravity: 80, angle: 0, spread: 0.9
        });
        damageZombie(hit, p.damage, p.kind);
        SFX.hit();
        p.dead = true;
      } else if (p.x > W + 42) {
        p.dead = true;
      }
    }
    state.projectiles = state.projectiles.filter(function (p) { return !p.dead; });
  }

  // ===========================================================================
  // 波次与主更新循环
  // ===========================================================================
  function announceWaveStart() {
    state.waveAnnounced = true;
    const w = state.waves[state.wave];
    const num = state.wave + 1;
    const last = state.wave === state.waves.length - 1;
    if (last) {
      setBanner('最终波 · ' + w.name, '守住草坪，击退最后的僵尸！', '#ffb066', 2.6, true);
    } else {
      setBanner('第 ' + num + ' 波', '「' + w.name + '」', '#ffe36b', 2.1, false);
    }
    SFX.wave();
    if (state.wave >= 3) state.shake = Math.max(state.shake, 2.5);
    announce('第' + num + '波：' + w.name + '。');
  }

  function onBossSpawn(z) {
    setBanner('BOSS 来袭！', '「' + z.bossName + '」 · 重击植物并召唤增援', '#ff9064', 3.0, true);
    state.shake = Math.max(state.shake, 11);
    addShockwave(W - 60, rowTop(z.row) + 50, 30, 320, '#ffb36a', 0.62, 10);
    showToast('BOSS：' + z.bossName + ' · 黄油无法定身，磁力菇无法吸甲', '#ffd0a0', 3.0, false);
    SFX.boss();
    announce('BOSS ' + z.bossName + ' 出现！');
  }

  function spawnWaveEntry(s) {
    const z = spawnZombie(s.type, s.row, undefined, s);
    if (s.type === 'boss') onBossSpawn(z);
    return z;
  }

  function updateWave(dt) {
    if (state.waveElapsed < 0) {
      state.waveElapsed += dt;
      if (state.waveElapsed < 0) return;
    } else {
      state.waveElapsed += dt;
    }
    if (!state.waveAnnounced) announceWaveStart();

    const waves = state.waves;
    let wave = waves[state.wave];
    while (state.waveSpawnIdx < wave.spawns.length && wave.spawns[state.waveSpawnIdx].t <= state.waveElapsed) {
      const s = wave.spawns[state.waveSpawnIdx];
      state.waveSpawnIdx++;
      spawnWaveEntry(s);
    }

    let guard = 0;
    while (state.wave < waves.length - 1 && state.waveElapsed >= waves[state.wave].duration && guard++ < 10) {
      state.waveElapsed -= waves[state.wave].duration;
      state.wave++;
      state.waveSpawnIdx = 0;
      announceWaveStart();
      wave = waves[state.wave];
      while (state.waveSpawnIdx < wave.spawns.length && wave.spawns[state.waveSpawnIdx].t <= state.waveElapsed) {
        const s = wave.spawns[state.waveSpawnIdx];
        state.waveSpawnIdx++;
        spawnWaveEntry(s);
      }
    }

    if (state.wave === waves.length - 1) {
      const last = waves[state.wave];
      if (state.waveElapsed > last.duration) state.waveElapsed = last.duration;
    }
  }

  function updateBannerToast(dt) {
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t >= state.banner.dur) state.banner = null;
    }
    for (let i = 0; i < state.toasts.length; i++) state.toasts[i].t += dt;
    state.toasts = state.toasts.filter(function (t) { return t.t < t.dur; });
  }

  function checkRewardAndWin() {
    const wave = state.waves[state.wave];
    if (state.waveSpawnIdx < wave.spawns.length) return;
    for (let i = 0; i < state.zombies.length; i++) if (!state.zombies[i].dead) return;
    if (state.wave === state.waves.length - 1) {
      finishWin();
      return;
    }
    if (state.waveAnnounced && state.lastRewardWave < state.wave) {
      state.lastRewardWave = state.wave;
      state.sun += 25;
      state.sunPulse = 0.25;
      showToast('第 ' + (state.wave + 1) + ' 波已击退 · 奖励 25 阳光', '#ffe46a', 2.0);
      SFX.sunCollect();
    }
  }

  function updateGame(dt) {
    state.time += dt;
    for (let i = 0; i < state.cooldowns.length; i++) {
      if (state.cooldowns[i] > 0) state.cooldowns[i] = Math.max(0, state.cooldowns[i] - dt);
    }
    if (state.sunPulse > 0) state.sunPulse = Math.max(0, state.sunPulse - dt);

    updateWave(dt);
    updateSkySunTimer(dt);
    updatePlants(dt);
    updateZombies(dt);
    if (state.screen !== 'playing') {
      updateEffects(dt);
      return;
    }
    updateMowers(dt);
    updateProjectiles(dt);
    updateSuns(dt);
    state.zombies = state.zombies.filter(function (z) { return !z.dead; });
    state.plants = state.plants.filter(function (p) { return !p.dead; });
    updateEffects(dt);
    updateBannerToast(dt);
    checkRewardAndWin();
  }

  // ===========================================================================
  // 场景渲染：植物 / 僵尸 / 阳光 / 粒子
  // ===========================================================================
  function pixelShadow(x, baseY, w) {
    const b = 4;
    const sw = Math.max(16, Math.round(w / 8) * 8);
    ctx.fillStyle = 'rgba(8,36,18,.2)';
    ctx.fillRect(Math.round((x - sw / 2) / b) * b, baseY - 6, sw, 4);
    ctx.fillRect(Math.round((x - sw * 0.32) / b) * b, baseY - 10, Math.round((sw * 0.64) / b) * b, 4);
  }

  function drawBrackets(x, y, w, h, color, thick, len) {
    ctx.fillStyle = color;
    const t = thick || 4;
    const l = len || 18;
    ctx.fillRect(x, y, l, t); ctx.fillRect(x, y, t, l);
    ctx.fillRect(x + w - l, y, l, t); ctx.fillRect(x + w - t, y, t, l);
    ctx.fillRect(x, y + h - t, l, t); ctx.fillRect(x, y + h - l, t, l);
    ctx.fillRect(x + w - l, y + h - t, l, t); ctx.fillRect(x + w - t, y + h - l, t, l);
  }

  function cellAtPoint(x, y) {
    if (x < GRID_X || x >= GRID_R || y < GRID_Y || y >= GRID_B) return null;
    return { row: Math.floor((y - GRID_Y) / ROW_H), col: Math.floor((x - GRID_X) / COL_W) };
  }

  function drawHover() {
    if (!ui.inside || state.helpOpen) return;
    if (state.selected === null && !state.shovelMode) return;
    const cell = cellAtPoint(ui.mouse.x, ui.mouse.y);
    if (!cell) return;
    const px = GRID_X + cell.col * COL_W;
    const py = rowTop(cell.row);
    const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(view.uiTime * 8));
    const cidx = idxOf(cell.row, cell.col);
    if (state.selected !== null) {
      const i = state.selected;
      const def = PLANT_DEFS[i];
      const ok = !state.grid[cidx] && state.cooldowns[i] <= 0 && state.sun >= def.cost;
      ctx.fillStyle = ok ? 'rgba(255,249,202,' + (0.08 + 0.11 * pulse) + ')' : 'rgba(255,88,67,' + (0.08 + 0.14 * pulse) + ')';
      ctx.fillRect(px + 3, py + 3, COL_W - 6, ROW_H - 6);
      drawBrackets(px + 2, py + 2, COL_W - 4, ROW_H - 4,
        ok ? 'rgba(255,238,143,' + pulse + ')' : 'rgba(255,110,86,' + pulse + ')', 5, 22);
      if (ok) {
        SPR.draw(ctx, SPR.plant(def.key, 0), cellX(cell.col), rowBase(cell.row), 3, { alpha: 0.55 });
      } else {
        ctx.fillStyle = 'rgba(255,104,82,.8)';
        for (let k = 0; k < 6; k++) {
          ctx.fillRect(px + 26 + k * 10, py + 16 + k * 9, 7, 7);
          ctx.fillRect(px + COL_W - 34 - k * 10, py + 16 + k * 9, 7, 7);
        }
      }
    } else if (state.shovelMode) {
      const p = state.grid[cidx];
      ctx.fillStyle = p ? 'rgba(255,214,100,' + (0.08 + 0.10 * pulse) + ')' : 'rgba(255,255,255,.05)';
      ctx.fillRect(px + 3, py + 3, COL_W - 6, ROW_H - 6);
      drawBrackets(px + 2, py + 2, COL_W - 4, ROW_H - 4,
        p ? 'rgba(255,214,100,' + pulse + ')' : 'rgba(255,244,214,' + (0.35 + 0.3 * pulse) + ')', 5, 22);
    }
  }

  function drawScorches() {
    for (let i = 0; i < state.scorches.length; i++) {
      const sc = state.scorches[i];
      const a = clamp(sc.life / sc.maxLife, 0, 1);
      fillEllBlocks(ctx, sc.x, rowTop(sc.row) + 50, 52, 27, 'rgba(25,25,16,' + (a * 0.28).toFixed(3) + ')', 8);
    }
  }

  function drawPlant(p) {
    pixelShadow(p.x, rowBase(p.row), 50);
    let frame = 0;
    if (p.key === 'sunflower') frame = Math.floor(p.age * 1.8 + p.phase) & 1;
    else if (p.key === 'wallnut') frame = p.hp < p.maxHp * 0.34 ? 2 : (p.hp < p.maxHp * 0.68 ? 1 : 0);
    else if (p.key === 'cherry') frame = Math.floor(p.age * 16) & 1;
    else if (p.key === 'potatomine') frame = !p.armed ? 0 : ((p.anim > 0 || Math.floor(p.age * 7 + p.phase) % 6 === 0) ? 2 : 1);
    else if (p.key === 'jalapeno') frame = (p.fuse < 0.48 || (p.fuse < 0.78 && Math.floor(p.age * 18) % 2 === 0)) ? 1 : 0;
    else if (p.key === 'spikeweed' || p.key === 'magnetshroom' || p.key === 'kernelpult') frame = p.anim > 0 ? 1 : 0;
    else frame = p.anim > 0 ? 1 : 0;
    const bob = (p.key === 'cherry' || p.key === 'potatomine' || p.key === 'spikeweed') ? 0 : Math.round(Math.sin(p.age * 3.1 + p.phase) * 1.3);
    let xoff = 0;
    if (p.key === 'cherry' || p.key === 'jalapeno') {
      const fuseMax = p.key === 'jalapeno' ? 0.85 : 0.95;
      const urgency = 1 - clamp(p.fuse / fuseMax, 0, 1);
      if (urgency > 0.2) {
        const pulse = 0.5 + 0.5 * Math.sin(p.age * 24);
        fillEllBlocks(ctx, p.x, rowTop(p.row) + 48, (p.key === 'jalapeno' ? 46 : 36) + urgency * 12, 26 + urgency * 4,
          'rgba(255,118,68,' + (0.08 + urgency * 0.13 * pulse).toFixed(3) + ')', 8);
      }
      if (p.fuse < (p.key === 'jalapeno' ? 0.34 : 0.42)) xoff = Math.round(Math.sin(p.age * 52) * 2);
    }
    SPR.draw(ctx, SPR.plant(p.key, frame), p.x + xoff, rowBase(p.row) + bob, 3, { flash: p.hitFlash > 0.045 });
  }

  function drawFrost(z) {
    const top = rowTop(z.row);
    const k = Math.floor(z.age * 5) % 3;
    const pts = [[-30, -74 + (k * 3) % 7], [16, -88 + ((k + 1) * 5) % 8], [-18, -99 + ((k + 2) * 4) % 7]];
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#dcfbff';
    for (let i = 0; i < pts.length; i++) {
      const x = Math.round(z.x + pts[i][0]);
      const y = Math.round(top + 84 + pts[i][1]);
      ctx.fillRect(x - 3, y, 7, 2);
      ctx.fillRect(x, y - 3, 2, 7);
      ctx.fillStyle = '#9feaf5';
      ctx.fillRect(x + 1, y + 1, 2, 2);
      ctx.fillStyle = '#dcfbff';
    }
    ctx.restore();
  }

  function drawZombie(z) {
    const base = rowBase(z.row);
    const isBoss = z.type === 'boss';
    pixelShadow(z.x - 5, base, isBoss ? 94 : 56);
    const type = ((z.type === 'cone' || z.type === 'bucket') && z.armorLost) ? 'basic' : z.type;
    const frame = z.biteAnim > 0 ? 2 : (Math.floor(z.age * (isBoss ? 2.2 : 3.2) + z.phase * 0.4) % 2);
    if (isBoss) {
      const hot = z.raged;
      fillEllBlocks(ctx, z.x, base - 52, hot ? 80 : 66, 70, hot ? 'rgba(255,82,56,.17)' : 'rgba(255,150,70,.11)', 8);
      fillEllBlocks(ctx, z.x, base - 52, hot ? 54 : 44, 54, hot ? 'rgba(255,118,72,.13)' : 'rgba(255,180,90,.09)', 8);
    }
    SPR.draw(ctx, SPR.zombie(type, frame), z.x, base, 3, { flash: z.hitFlash > 0.045 });
    if (z.slowTimer > 0) drawFrost(z);
    if (z.stunTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.95;
      SPR.draw(ctx, SPR.butter(), z.x + 2, base - (isBoss ? 126 : 92), 2);
      ctx.restore();
    }
  }

  function drawMower(m) {
    if (m.status === 'gone') return;
    const base = rowBase(m.row);
    const bob = m.status === 'running' ? (Math.floor(m.anim * 26) % 2) : 0;
    pixelShadow(m.x, base, 46);
    SPR.draw(ctx, SPR.mower(), m.x, base - bob, 3);
  }

  function drawProjectile(p) {
    if (p.kind === 'lob') {
      const sp = p.variant === 'butter' ? SPR.butter() : SPR.kernel();
      SPR.draw(ctx, sp, p.x, p.y + (p.variant === 'butter' ? 14 : 13), 3);
      return;
    }
    const sp = p.kind === 'snow' ? SPR.snowPea() : SPR.pea();
    SPR.draw(ctx, sp, p.x, p.y + 13, 3);
  }

  function drawShockwaves() {
    for (let i = 0; i < state.shockwaves.length; i++) {
      const s = state.shockwaves[i];
      const a = clamp(s.life / s.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      for (let k = 0; k < 30; k++) {
        const ang = (k / 30) * TAU;
        const x = Math.round(s.x + Math.cos(ang) * s.r);
        const y = Math.round(s.y + Math.sin(ang) * s.r * 0.64);
        ctx.fillRect(x - (s.size >> 1), y - (s.size >> 1), s.size, s.size);
      }
      ctx.restore();
    }
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = Math.min(1, a * 1.8);
      ctx.fillStyle = p.color;
      if (p.vr) {
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      } else {
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSuns() {
    for (let i = 0; i < state.suns.length; i++) {
      const s = state.suns[i];
      const bob = (s.state === 'collect') ? 0 : Math.round(Math.sin(view.globalTime * 4.2 + s.phase) * 2);
      const sy = s.y + bob;
      fillEllBlocks(ctx, s.x, sy, 34, 34, 'rgba(255,236,130,.15)', 8);
      fillEllBlocks(ctx, s.x, sy, 24, 24, 'rgba(255,242,166,.16)', 8);
      SPR.draw(ctx, SPR.sun(), s.x, sy + 27, 3);
    }
  }

  function drawFloaters() {
    for (let i = 0; i < state.floaters.length; i++) {
      const f = state.floaters[i];
      const a = clamp(f.life / f.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.7);
      drawPx(f.text, f.x, f.y, 2, f.color, { align: 'center', shadowColor: 'rgba(8,25,20,.85)' });
      ctx.restore();
    }
  }

  function drawWorldEntities() {
    for (let r = 0; r < ROWS; r++) {
      const ps = [];
      for (let i = 0; i < state.plants.length; i++) {
        const p = state.plants[i];
        if (!p.dead && p.row === r) ps.push(p);
      }
      ps.sort(function (a, b) { return a.x - b.x; });
      for (let i = 0; i < ps.length; i++) drawPlant(ps[i]);

      const zs = [];
      for (let i = 0; i < state.zombies.length; i++) {
        const z = state.zombies[i];
        if (!z.dead && z.row === r) zs.push(z);
      }
      zs.sort(function (a, b) { return b.x - a.x; });
      for (let i = 0; i < zs.length; i++) drawZombie(zs[i]);

      drawMower(state.mowers[r]);
    }
    for (let i = 0; i < state.projectiles.length; i++) drawProjectile(state.projectiles[i]);
    drawShockwaves();
    drawParticles();
    drawSuns();
    drawFloaters();
  }

  // ===========================================================================
  // 游戏内 HUD
  // ===========================================================================
  const CARD_X0 = 154;
  const CARD_W = 82;
  const CARD_H = 102;
  const CARD_GAP = 3;
  const CARD_Y = 8;
  const SHOVEL_X = 1092;
  const SHOVEL_W = 56;
  const CARD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'];

  function drawMiniSun(cx, cy) {
    SPR.draw(ctx, SPR.miniSun(), cx, cy + 12, 2);
  }

  function drawSunBank() {
    pixelPanel(8, 8, 134, 104, {
      border: '#3c2b18', fill: '#f2ddab', borderW: 4, cut: 6,
      highlight: '#fff6dc', bottomShade: '#cfb177', shadow: 'rgba(5,20,17,.4)', shadowX: 4, shadowY: 5
    });
    fillEllBlocks(ctx, 37, 47, 29, 29, 'rgba(255,227,112,.20)', 8);
    SPR.draw(ctx, SPR.sun(), 37, 72, 3);
    const pulseT = state.sunPulse > 0 ? 1 - state.sunPulse / 0.25 : 1;
    const bob = state.sunPulse > 0 ? Math.round(Math.sin(pulseT * Math.PI) * 3) : 0;
    const txt = String(Math.min(9999, state.sun));
    drawPx(txt, 104, 33 - bob, 3, '#3a2a15', { align: 'center', shadow: false });
    drawCN('阳光', 104, 86, 17, '#6c522d', { align: 'center', outline: false, weight: 900 });
    ctx.fillStyle = '#d0b177';
    ctx.fillRect(17, 101, 116, 2);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(17, 12, 116, 2);
  }

  function drawSeedCard(i) {
    const def = PLANT_DEFS[i];
    const x = CARD_X0 + i * (CARD_W + CARD_GAP);
    const id = 'card_' + i;
    const selected = state.selected === i;
    const hot = isHot(id);
    const dy = selected ? -4 : (hot ? -2 : (ui.pressedId === id ? 2 : 0));
    const y = CARD_Y + dy;
    const cd = state.cooldowns[i];
    const affordable = state.sun >= def.cost;

    pixelPanel(x, y, CARD_W, CARD_H, {
      border: selected ? '#ffe36b' : (hot ? '#805428' : '#382614'),
      fill: '#f2deb0', borderW: selected ? 4 : 3, cut: 4,
      shadow: selected ? 'rgba(7,22,18,.52)' : 'rgba(7,22,18,.36)',
      shadowX: 3, shadowY: 4, highlight: '#fff3d1', bottomShade: '#c9a870'
    });
    // 顶部费用条
    ctx.fillStyle = '#264633';
    ctx.fillRect(x + 4, y + 4, CARD_W - 8, 24);
    ctx.fillStyle = '#3f6b50';
    ctx.fillRect(x + 4, y + 4, CARD_W - 8, 2);
    drawMiniSun(x + 14, y + 16);
    drawPx(String(def.cost), x + 44, y + 9, 2, affordable ? '#fff9d8' : '#ff9e7c', { align: 'center' });
    if (selected) {
      ctx.fillStyle = 'rgba(255,240,153,.15)';
      ctx.fillRect(x + 4, y + 29, CARD_W - 8, CARD_H - 34);
    }
    // 快捷键角标
    octRect(x + 62, y + 5, 16, 19, 2, '#eec150');
    octRect(x + 64, y + 7, 12, 15, 1, '#203c2f');
    drawPx(CARD_KEYS[i], x + 70, y + 11, 1, '#fff3ca', { align: 'center', shadow: false });

    // 迷你植物
    SPR.draw(ctx, SPR.plant(def.key, 0), x + CARD_W / 2, y + 91, 2, { alpha: !affordable && cd <= 0 ? 0.5 : 1 });
    // 名称丝带
    octRect(x + 4, y + 78, CARD_W - 8, 18, 3, '#365735');
    ctx.fillStyle = '#578164';
    ctx.fillRect(x + 8, y + 80, CARD_W - 16, 1);
    drawCN(def.name, x + CARD_W / 2, y + 88, 12, '#fff4d4', { align: 'center', outline: '#1e3928', outlineWidth: 2, weight: 900 });

    // 冷却 / 阳光不足的遮罩
    if (cd > 0.001) {
      ctx.fillStyle = 'rgba(7,21,18,.63)';
      ctx.fillRect(x + 4, y + 4, CARD_W - 8, CARD_H - 8);
      ctx.fillStyle = 'rgba(2,11,10,.33)';
      ctx.fillRect(x + 4, y + 4, CARD_W - 8, Math.round((CARD_H - 8) * clamp(cd / def.cd, 0, 1)));
      drawPx(String(Math.ceil(cd)), x + CARD_W / 2, y + 36, 3, '#fff4cf', { align: 'center', outline: '#12221d' });
    } else if (!affordable) {
      ctx.fillStyle = 'rgba(14,30,27,.3)';
      ctx.fillRect(x + 4, y + 4, CARD_W - 8, CARD_H - 8);
    }

    if (hot || selected) {
      ctx.fillStyle = selected ? '#ffe36b' : '#f8d18d';
      ctx.fillRect(x + 18, y + CARD_H - 3, CARD_W - 36, 3);
    }
    registerHit(id, x, CARD_Y, CARD_W, CARD_H);
  }

  function drawShovelCard() {
    const id = 'shovel';
    const active = state.shovelMode;
    const hot = isHot(id);
    const dy = active ? -4 : (hot ? -2 : (ui.pressedId === id ? 2 : 0));
    const x = SHOVEL_X;
    const y = CARD_Y + dy;
    const w = SHOVEL_W;
    const h = CARD_H;
    pixelPanel(x, y, w, h, {
      border: active ? '#ffe36b' : (hot ? '#805428' : '#382614'),
      fill: '#f2deb0', borderW: active ? 4 : 3, cut: 4,
      shadow: active ? 'rgba(7,22,18,.52)' : 'rgba(7,22,18,.36)',
      shadowX: 3, shadowY: 4, highlight: '#fff3d1', bottomShade: '#c9a870'
    });
    ctx.fillStyle = '#264633';
    ctx.fillRect(x + 4, y + 4, w - 8, 24);
    ctx.fillStyle = '#3f6b50';
    ctx.fillRect(x + 4, y + 4, w - 8, 2);
    drawPx('Q', x + w / 2, y + 11, 2, '#fff1b7', { align: 'center' });
    if (active) {
      ctx.fillStyle = 'rgba(255,240,153,.15)';
      ctx.fillRect(x + 4, y + 29, w - 8, h - 34);
    }
    SPR.draw(ctx, SPR.shovel(), x + w / 2, y + 79, 2);
    octRect(x + 4, y + 78, w - 8, 18, 3, '#365735');
    ctx.fillStyle = '#578164';
    ctx.fillRect(x + 8, y + 80, w - 16, 1);
    drawCN(active ? '取消' : '铲除', x + w / 2, y + 88, 12, '#fff4d4', { align: 'center', outline: '#1e3928', outlineWidth: 2, weight: 900 });
    if (hot || active) {
      ctx.fillStyle = active ? '#ffe36b' : '#f8d18d';
      ctx.fillRect(x + 12, y + h - 3, w - 24, 3);
    }
    registerHit(id, x, CARD_Y, w, h);
  }

  function drawHUDButtons() {
    const bx = 1164;
    drawButton('hud_mute', bx, 8, 86, 34, prefs.muted ? '音效关' : '音效开', { palette: PALETTES.dark, fontSize: 15, outlineWidth: 3 });
    drawButton('hud_pause', bx + 91, 8, 86, 34, '暂停', { palette: PALETTES.gold, fontSize: 17 });
    drawButton('hud_fs', bx + 182, 8, 86, 34, '全屏', { palette: PALETTES.blue, fontSize: 17, outlineWidth: 3 });
    drawButton('hud_help', bx, 48, 131, 34, '玩法说明', { palette: PALETTES.paper, fontSize: 16 });
    drawButton('hud_quit', bx + 137, 48, 131, 34, '退出', { palette: PALETTES.dark, fontSize: 17, outlineWidth: 3 });
  }

  function drawProgressFlag(x, py, color) {
    ctx.fillStyle = '#10261f';
    ctx.fillRect(x - 1, py - 12, 3, 21);
    ctx.fillStyle = '#f6ecd0';
    ctx.fillRect(x - 1, py - 12, 1, 17);
    ctx.fillStyle = '#6e1e24';
    ctx.fillRect(x + 1, py - 12, 11, 8);
    ctx.fillStyle = color || '#e05048';
    ctx.fillRect(x + 2, py - 11, 9, 6);
    ctx.fillStyle = '#ff8871';
    ctx.fillRect(x + 2, py - 11, 6, 2);
    ctx.fillStyle = color || '#e05048';
    ctx.fillRect(x + 8, py - 5, 2, 2);
  }

  function drawFooter() {
    const barY = 770;
    ctx.fillStyle = 'rgba(8,31,26,.96)';
    ctx.fillRect(0, barY, W, H - barY);
    ctx.fillStyle = '#2f6f53';
    ctx.fillRect(0, barY, W, 2);
    ctx.fillStyle = '#0a251f';
    ctx.fillRect(0, barY + 2, W, 3);
    ctx.fillStyle = '#071c1a';
    ctx.fillRect(0, H - 7, W, 7);
    ctx.fillStyle = '#3d8156';
    for (let x = 10; x < W; x += 54) {
      ctx.fillRect(x, barY - 3, 4, 4);
      if ((x / 54) % 3 === 0) ctx.fillRect(x + 18, barY - 2, 3, 3);
    }

    if (state.waveElapsed < 0) {
      drawCN('第' + state.level.id + '关 · ' + state.level.name + ' · 准备 ' + Math.max(0, Math.ceil(-state.waveElapsed)) + ' 秒',
        16, 791, 17, '#ffe8ae', { weight: 800, outline: false });
    } else {
      drawCN('第' + state.level.id + '关 · ' + state.level.name + ' · 第 ' + (state.wave + 1) + '/' + state.waves.length + ' 波「' + state.waves[state.wave].name + '」',
        16, 791, 17, '#ffe8ae', { weight: 800, outline: false });
    }

    // 波次进度条
    const px = 506;
    const pw = 466;
    const py = 785;
    const ph = 14;
    ctx.fillStyle = '#061b18';
    ctx.fillRect(px - 4, py - 4, pw + 8, ph + 8);
    ctx.fillStyle = '#173b32';
    ctx.fillRect(px, py, pw, ph);
    let elapsed = 0;
    for (let i = 0; i < state.wave; i++) elapsed += state.waves[i].duration;
    elapsed += clamp(state.waveElapsed, 0, state.waves[state.wave].duration);
    const frac = clamp(elapsed / Math.max(1, state.totalWaveTime), 0, 1);
    const fillW = Math.round(pw * frac);
    if (fillW > 0) {
      ctx.fillStyle = '#5bc754';
      ctx.fillRect(px, py, fillW, ph);
      ctx.fillStyle = '#94e86b';
      ctx.fillRect(px, py, fillW, 3);
      ctx.fillStyle = '#3a9848';
      ctx.fillRect(px, py + ph - 3, fillW, 3);
    }
    ctx.fillStyle = 'rgba(5,28,23,.18)';
    for (let hx = px + 18; hx < px + pw; hx += 26) ctx.fillRect(hx, py, 2, ph);
    let acc = 0;
    for (let i = 0; i < state.waves.length; i++) {
      acc += state.waves[i].duration;
      const tx = px + Math.round(pw * acc / Math.max(1, state.totalWaveTime));
      ctx.fillStyle = 'rgba(8,35,28,.5)';
      ctx.fillRect(Math.min(px + pw - 1, tx - 1), py - 2, 2, ph + 4);
      if (i < state.waves.length - 1) drawProgressFlag(Math.min(px + pw, tx), py, i === state.waves.length - 2 ? '#ff7d5c' : '#e05048');
    }
    drawProgressFlag(px + pw, py, state.level.boss ? '#ff9f58' : '#ffd05e');
    const mx = Math.round(px + pw * frac);
    octRect(mx - 6, py - 4, 12, ph + 8, 2, '#0b241e');
    octRect(mx - 4, py - 2, 8, ph + 4, 2, '#ffe06a');
    ctx.fillStyle = '#fff5b9';
    ctx.fillRect(mx - 3, py - 1, 3, 3);

    let hint;
    let hintColor = '#cfe7d8';
    if (state.selected !== null) {
      hint = '已选 ' + PLANT_DEFS[state.selected].name + ' · 点草坪种植 · 右键取消';
      hintColor = '#ffe289';
    } else if (state.shovelMode) {
      hint = '铲子已就绪 · 点击植物铲除 · 右键取消';
      hintColor = '#ffe289';
    } else {
      hint = '1-9 / 0 / - 选植物 · Q 铲子 · 空格暂停';
    }
    drawCN(hint, W - 16, 791, 14.5, hintColor, { align: 'right', weight: 700, outline: false });
  }

  function drawHUD() {
    drawSunBank();
    // 种子槽托盘（11 种植物 + 铲子）
    pixelPanel(148, 4, 1006, 112, {
      border: '#0c2420', fill: '#1b3d31', borderW: 3, cut: 6,
      highlight: 'rgba(255,255,255,.1)', bottomShade: 'rgba(0,0,0,.22)',
      shadow: 'rgba(5,20,17,.45)', shadowX: 4, shadowY: 5
    });
    for (let i = 0; i < PLANT_DEFS.length; i++) drawSeedCard(i);
    drawShovelCard();
    drawHUDButtons();
    drawFooter();
  }

  function getAliveBoss() {
    for (let i = 0; i < state.zombies.length; i++) {
      const z = state.zombies[i];
      if (!z.dead && z.type === 'boss') return z;
    }
    return null;
  }

  function drawBossBar() {
    if (state.screen !== 'playing' || state.helpOpen) return;
    const b = getAliveBoss();
    if (!b) return;
    const w = 540, h = 44;
    const x = Math.round((W - w) / 2), y = 118;
    pixelPanel(x, y, w, h, {
      border: '#19151a', fill: 'rgba(30,21,29,.95)', borderW: 3, cut: 5,
      shadow: 'rgba(4,12,15,.42)', shadowX: 3, shadowY: 4
    });
    drawCN((b.bossName || '僵王') + (b.raged ? ' · 狂暴' : ''), x + 16, y + 15, 18, b.raged ? '#ffad85' : '#ffe7bd', { outline: false, weight: 900 });
    drawCN('BOSS  ' + Math.max(0, Math.ceil(b.hp)) + ' / ' + b.maxHp, x + w - 16, y + 15, 14, '#ffe7bd', { align: 'right', outline: false, weight: 800 });
    const bx = x + 14, by = y + 26, bw = w - 28, bh = 10;
    ctx.fillStyle = '#0c0a0d';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#402331';
    ctx.fillRect(bx, by, bw, bh);
    const pct = clamp(b.hp / b.maxHp, 0, 1);
    const fw = Math.max(0, Math.round(bw * pct));
    if (fw > 0) {
      ctx.fillStyle = b.raged ? '#ff5c45' : '#e8524a';
      ctx.fillRect(bx, by, fw, bh);
      ctx.fillStyle = b.raged ? '#ffc06a' : '#ff9b7e';
      ctx.fillRect(bx, by, fw, 3);
      ctx.fillStyle = b.raged ? '#b52d2e' : '#a02e37';
      ctx.fillRect(bx, by + bh - 3, fw, 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(bx + Math.round(bw * 0.5) - 1, by - 1, 2, bh + 2);
    ctx.fillStyle = '#ffe278';
    for (let k = 0; k < 3; k++) ctx.fillRect(bx + Math.round(bw * 0.5) - 5 + k * 4, by - 5, 3, 4);
  }

  function drawTooltip() {
    if (state.helpOpen || getAliveBoss()) return;
    let text = '';
    let id = ui.hoverId;
    if (id && id.indexOf('card_') === 0) {
      const d = PLANT_DEFS[Number(id.slice(5))];
      if (d) text = d.name + ' · ' + d.cost + ' 阳光 — ' + d.desc;
    } else if (id === 'shovel') {
      text = '铲子 — 铲除已种下的植物，不返还阳光';
    } else if (state.selected !== null) {
      const d = PLANT_DEFS[state.selected];
      text = d.name + ' · ' + d.cost + ' 阳光 — ' + d.desc;
    }
    if (!text) return;
    const fs = 17;
    const w = Math.ceil(measureCN(text, fs, 700)) + 36;
    const x = Math.round((W - w) / 2);
    const y = 120;
    pixelPanel(x, y, w, 34, {
      border: '#0b211b', fill: 'rgba(15,41,34,.95)', borderW: 3, cut: 5,
      shadow: 'rgba(5,20,17,.35)', shadowX: 3, shadowY: 4
    });
    drawCN(text, W / 2, y + 18, fs, '#fff1ca', { align: 'center', outline: false, weight: 700 });
  }

  function drawBanner() {
    if (!state.banner) return;
    const b = state.banner;
    const t = b.t;
    const dur = b.dur;
    let alpha = 1;
    if (t < 0.25) alpha = t / 0.25;
    else if (t > dur - 0.45) alpha = clamp((dur - t) / 0.45, 0, 1);
    if (alpha <= 0) return;
    const w = b.wide ? 810 : 600;
    const x = Math.round((W - w) / 2);
    const y = 170 - Math.round((1 - easeOutCubic(clamp(t / 0.32, 0, 1))) * 16);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    octRect(x + 6, y + 7, w, 100, 8, 'rgba(4,18,15,.36)');
    octRect(x, y, w, 100, 8, '#0b251e');
    octRect(x + 3, y + 3, w - 6, 94, 6, 'rgba(22,56,45,.97)');
    ctx.fillStyle = 'rgba(255,248,208,.08)';
    ctx.fillRect(x + 24, y + 8, w - 48, 2);
    ctx.fillStyle = '#e7bb54';
    ctx.fillRect(x + 28, y + 5, w - 56, 3);
    ctx.fillRect(x + 28, y + 91, w - 56, 3);
    ctx.fillStyle = '#7d602c';
    ctx.fillRect(x + 28, y + 89, w - 56, 2);
    drawCN(b.title, W / 2, y + 36, b.wide ? 42 : 40, b.color, {
      align: 'center', outline: '#0b211b', outlineWidth: 8, shadow: true, shadowDist: 3, weight: 900
    });
    if (b.sub) {
      drawCN(b.sub, W / 2, y + 75, 19, '#fff2c9', {
        align: 'center', outline: '#0b211b', outlineWidth: 5, weight: 700
      });
    }
    ctx.fillStyle = '#ffdf79';
    ctx.fillRect(x + 22, y + 45, 6, 6);
    ctx.fillRect(x + w - 28, y + 45, 6, 6);
    ctx.fillRect(x + 34, y + 53, 4, 4);
    ctx.fillRect(x + w - 38, y + 53, 4, 4);
    ctx.restore();
  }

  function drawToasts() {
    if (!state.toasts.length) return;
    const t = state.toasts[state.toasts.length - 1];
    let alpha = 1;
    if (t.t < 0.16) alpha = t.t / 0.16;
    else if (t.t > t.dur - 0.35) alpha = clamp((t.dur - t.t) / 0.35, 0, 1);
    const fs = 19;
    const w = Math.ceil(measureCN(t.text, fs, 700)) + 44;
    const x = Math.round((W - w) / 2);
    const y = state.banner ? 284 : (getAliveBoss() ? 166 : 160);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    pixelPanel(x, y, w, 36, {
      border: '#0b211b', fill: 'rgba(11,33,27,.95)', borderW: 3, cut: 5,
      shadow: 'rgba(5,20,17,.4)', shadowX: 3, shadowY: 4
    });
    drawCN(t.text, W / 2, y + 19, fs, t.color, { align: 'center', outline: false, weight: 700 });
    ctx.restore();
  }

  function drawGameScreen() {
    const sh = state.shake;
    ctx.save();
    if (sh > 0.25) {
      const m = Math.ceil(sh);
      ctx.translate(randInt(-m, m), randInt(-m, m));
    }
    drawBaseScene(state.themeKey);
    drawScorches();
    drawHover();
    drawWorldEntities();
    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255,246,200,' + clamp(state.flash * 0.8, 0, 0.4).toFixed(3) + ')';
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }
    ctx.restore();
    drawBanner();
    drawHUD();
    drawBossBar();
    drawTooltip();
    drawToasts();
  }

  // ===========================================================================
  // 主菜单
  // ===========================================================================
  function drawMenuScene() {
    const t = view.globalTime;
    const demoPlants = [
      { key: 'sunflower', x: 792, row: 1, phase: 0.2 },
      { key: 'peashooter', x: 902, row: 1, phase: 1.1 },
      { key: 'kernelpult', x: 1040, row: 2, phase: 0.6 },
      { key: 'magnetshroom', x: 806, row: 3, phase: 1.7 },
      { key: 'jalapeno', x: 1098, row: 3, phase: 0.3 },
      { key: 'wallnut', x: 918, row: 4, phase: 0.8 },
      { key: 'repeater', x: 1042, row: 4, phase: 1.8 },
      { key: 'spikeweed', x: 790, row: 5, phase: 0.4 },
      { key: 'potatomine', x: 930, row: 5, phase: 0.9 }
    ];
    const demoZombies = [
      { type: 'basic', x: 1220, row: 1, phase: 0.4 },
      { type: 'cone', x: 1294, row: 2, phase: 1.5 },
      { type: 'bucket', x: 1244, row: 3, phase: 2.6 },
      { type: 'flag', x: 1330, row: 4, phase: 3.1 },
      { type: 'boss', x: 1238, row: 5, phase: 2.2 }
    ];
    for (let r = 0; r < ROWS; r++) {
      for (let i = 0; i < demoPlants.length; i++) {
        const d = demoPlants[i];
        if (d.row !== r) continue;
        const base = rowBase(d.row);
        const bob = (d.key === 'spikeweed' || d.key === 'potatomine') ? 0 : Math.round(Math.sin(t * 2.8 + d.phase) * 2);
        pixelShadow(d.x, base, 50);
        let frame = 0;
        if (d.key === 'sunflower') frame = Math.floor(t * 1.8 + d.phase) & 1;
        else if (d.key === 'potatomine') frame = Math.floor(t * 5 + d.phase) % 4 === 0 ? 2 : 1;
        else if (d.key === 'jalapeno') frame = Math.floor(t * 4 + d.phase) % 5 === 0 ? 1 : 0;
        else if (d.key === 'spikeweed') frame = Math.floor(t * 4 + d.phase) % 3 === 0 ? 1 : 0;
        else if (d.key === 'magnetshroom') frame = Math.floor(t * 2 + d.phase) % 4 === 0 ? 1 : 0;
        else if (d.key === 'peashooter' || d.key === 'repeater' || d.key === 'kernelpult') {
          const cyc = ((t + d.phase) % 2.7 + 2.7) % 2.7;
          frame = cyc > 2.48 ? 1 : 0;
        }
        SPR.draw(ctx, SPR.plant(d.key, frame), d.x, base + bob, 3);
      }
      for (let i = 0; i < demoZombies.length; i++) {
        const z = demoZombies[i];
        if (z.row !== r) continue;
        const sway = Math.round(Math.sin(t * 0.7 + z.phase) * (z.type === 'boss' ? 4 : 7));
        const x = z.x + sway;
        const base = rowBase(z.row);
        const frame = Math.floor(t * (z.type === 'boss' ? 2.0 : 3) + z.phase) % 2;
        pixelShadow(x - 4, base, z.type === 'boss' ? 92 : 56);
        if (z.type === 'boss') fillEllBlocks(ctx, x, base - 48, 62, 62, 'rgba(255,140,70,.11)', 8);
        SPR.draw(ctx, SPR.zombie(z.type, frame), x, base, 3);
      }
    }
    const suns = [
      { x: 1120, y: 318 + Math.round(Math.sin(t * 2.2) * 4) },
      { x: 858, y: 302 + Math.round(Math.sin(t * 2.6 + 1) * 4) }
    ];
    for (let i = 0; i < suns.length; i++) {
      fillEllBlocks(ctx, suns[i].x, suns[i].y, 32, 32, 'rgba(255,236,130,.17)', 8);
      SPR.draw(ctx, SPR.sun(), suns[i].x, suns[i].y + 27, 3);
    }
  }

  function drawPixelArrowRight(x, y, color) {
    ctx.fillStyle = color;
    const s = 4;
    const cells = [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [4, 1], [4, 3], [3, 0], [3, 4]];
    for (let i = 0; i < cells.length; i++) ctx.fillRect(x + cells[i][0] * s, y + cells[i][1] * s, s, s);
  }

  function drawMenuTitle() {
    octRect(88, 30, 292, 31, 5, 'rgba(10,38,31,.9)');
    ctx.fillStyle = '#e7bb54';
    ctx.fillRect(100, 58, 268, 2);
    drawPx('PIXEL GARDEN DEFENSE', 102, 39, 2, '#ffe47b', { shadow: false });
    drawCN('植物大战僵尸', 74, 142, 100, '#ffe35e', {
      align: 'left', outline: '#12392b', outlineWidth: 16, shadow: true,
      shadowColor: 'rgba(7,30,26,.7)', shadowDist: 8, weight: 900
    });
    drawCN('晴空保卫战', 94, 222, 60, '#fff8e0', {
      align: 'left', outline: '#12392b', outlineWidth: 11, shadow: true,
      shadowColor: 'rgba(7,30,26,.6)', shadowDist: 5, weight: 900
    });
    drawCN('8 大主题关卡 · 11 种作物 · 3 场 BOSS 战', 98, 282, 21, '#fff8e5', {
      align: 'left', outline: '#22533b', outlineWidth: 5, weight: 800
    });
  }

  function drawMenuPanel() {
    const x = 84, y = 320, w = 552, h = 414;
    pixelPanel(x, y, w, h, {
      border: '#3c2b18', fill: '#f5e4b7', borderW: 5, cut: 8,
      highlight: '#fff8de', bottomShade: '#d3b981',
      shadow: 'rgba(5,21,18,.48)', shadowX: 7, shadowY: 8
    });
    ctx.fillStyle = '#d9bf8a';
    ctx.fillRect(x + 26, y + 13, w - 52, 2);
    ctx.fillStyle = '#fff5d8';
    ctx.fillRect(x + 26, y + 15, w - 52, 1);

    drawCN('选择难度', 112, 358, 20, '#4b3a23', { outline: false, weight: 900 });
    drawCN('当前：' + DIFFS[state.difficulty].label, 608, 358, 15, '#7d6441', { align: 'right', outline: false, weight: 700 });
    drawButton('diff_easy', 112, 376, 136, 46, '悠闲', {
      palette: state.difficulty === 'easy' ? PALETTES.green : PALETTES.paper, fontSize: 21
    });
    drawButton('diff_standard', 258, 376, 136, 46, '标准', {
      palette: state.difficulty === 'standard' ? PALETTES.green : PALETTES.paper, fontSize: 21
    });
    drawCN(state.difficulty === 'easy' ? '更多阳光 · 僵尸更慢' : '经典节奏 · 原汁原味',
      410, 400, 14, '#866c46', { outline: false, weight: 700 });

    const hotStart = drawButton('menu_start', 112, 438, 496, 72, '', { palette: PALETTES.green, fontSize: 32 });
    const sdy = hotStart ? -2 : ((ui.pressedId === 'menu_start') ? 2 : 0);
    const sy = 438 + sdy;
    drawCN('开始冒险', 340, sy + 37, 32, '#fffbe8', {
      align: 'center', outline: '#153b25', outlineWidth: 5, weight: 900
    });
    drawPixelArrowRight(426, sy + 25, '#fff4bd');
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    ctx.fillRect(126, sy + 12, 6, 6);
    ctx.fillRect(588, sy + 12, 6, 6);

    drawButton('menu_help', 112, 528, 240, 54, '玩法说明', { palette: PALETTES.paper, fontSize: 21 });
    drawButton('menu_fs', 368, 528, 240, 54, '全屏游玩', { palette: PALETTES.blue, fontSize: 21 });

    pixelPanel(112, 600, 496, 40, {
      border: '#b89a67', fill: '#ead4a1', borderW: 2, cut: 4, shadow: false
    });
    const cleared = clearedCount(state.difficulty);
    let recordText = '还没有通关纪录，等你来创造！';
    if (cleared > 0) recordText = '已通关 ' + cleared + ' / ' + LEVELS.length + ' 关 · 最佳累计 ' + fmtTime(totalBestTime(state.difficulty));
    drawCN(recordText, 360, 621, 17, '#624b2d', { align: 'center', outline: false, weight: 800 });
    drawCN('8 大关卡 · 11 种植物 · 3 场 BOSS 战', 360, 666, 16, '#6e5635', { align: 'center', outline: false, weight: 800 });
    drawCN('鼠标 / 触屏游玩 · 支持键盘快捷键', 360, 696, 14.5, '#836b47', { align: 'center', outline: false, weight: 700 });
  }

  function drawMenuFooter() {
    ctx.fillStyle = 'rgba(8,29,25,.94)';
    ctx.fillRect(0, 770, W, 40);
    ctx.fillStyle = '#326f55';
    ctx.fillRect(0, 770, W, 2);
    ctx.fillStyle = '#071b18';
    ctx.fillRect(0, H - 7, W, 7);
    drawPx('SUNNY GARDEN DEFENSE  V2.0', 74, 781, 2, '#ffe4a2');
    drawCN('ENTER 开始冒险 · H 玩法说明 · F 全屏', W - 72, 791, 16, '#cfe7d8', { align: 'right', outline: false, weight: 700 });
  }

  function drawMenu() {
    drawBaseScene('morning');
    drawMenuScene();
    drawMenuTitle();
    drawMenuPanel();
    drawButton('menu_mute', 1314, 20, 88, 40, prefs.muted ? '音效关' : '音效开', {
      palette: PALETTES.dark, fontSize: 16, shadow: 'rgba(5,20,17,.4)', shadowX: 3, shadowY: 4
    });
    drawMenuFooter();
  }

  // ===========================================================================
  // 关卡选择
  // ===========================================================================
  function drawLevelThumb(level, x, y, w, h) {
    const T = THEMES[level.theme] || THEMES.morning;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#69bde9';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#97d9f4';
    ctx.fillRect(x, y + 30, w, 24);
    // 云朵与远山
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 26, y + 12, 32, 8);
    ctx.fillRect(x + 36, y + 6, 18, 8);
    ctx.fillRect(x + w - 94, y + 26, 26, 6);
    ctx.fillRect(x + w - 84, y + 21, 20, 7);
    fillEllBlocks(ctx, x + 70, y + 78, 62, 28, T.hillB, 4);
    fillEllBlocks(ctx, x + 190, y + 82, 76, 28, T.hillC, 4);
    fillEllBlocks(ctx, x + 274, y + 80, 56, 26, T.hillA, 4);
    // 草坪条带
    ctx.fillStyle = T.lawnA;
    ctx.fillRect(x, y + 48, w, h - 48);
    ctx.fillStyle = T.lawnB;
    ctx.fillRect(x, y + 62, w, 9);
    ctx.fillStyle = '#f0ddb2';
    for (let px = x + 10; px < x + w; px += 22) ctx.fillRect(px, y + 39, 7, 11);
    ctx.fillStyle = '#876e4e';
    ctx.fillRect(x, y + 48, w, 2);
    // 左下方的房屋剪影
    ctx.fillStyle = T.roof[1];
    ctx.fillRect(x + 10, y + 45, 34, 14);
    ctx.fillStyle = T.wall;
    ctx.fillRect(x + 13, y + 57, 28, 22);
    ctx.fillStyle = T.windowGlass;
    ctx.fillRect(x + 20, y + 63, 10, 11);
    // 中心大号关卡数字
    drawPx(String(level.id).padStart(2, '0'), x + w / 2, y + 25, 3, '#ffffff', { align: 'center', shadowColor: 'rgba(14,56,68,.55)' });
    ctx.restore();
    // 边框与 BOSS 徽标
    ctx.strokeStyle = '#2a4b42';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    if (level.boss) {
      octRect(x + w - 92, y + 8, 64, 22, 3, '#561b30');
      ctx.fillStyle = '#e94b62';
      ctx.fillRect(x + w - 89, y + 11, 58, 16);
      drawPx('BOSS', x + w - 60, y + 14, 2, '#fff1c4', { align: 'center', shadowColor: 'rgba(70,10,26,.7)' });
    }
  }

  function drawLevelCard(i, x, y, w, h) {
    const level = LEVELS[i];
    const id = 'level_' + i;
    const hot = isHot(id);
    const dy = hot ? -3 : ((ui.pressedId === id) ? 2 : 0);
    const cy = y + dy;
    pixelPanel(x, cy, w, h, {
      border: hot ? '#ffe36b' : '#3a2c19', fill: '#f7ebc9', borderW: 4, cut: 6,
      shadow: hot ? 'rgba(5,20,17,.55)' : 'rgba(5,20,17,.4)', shadowX: 5, shadowY: 6,
      highlight: '#fff9e4', bottomShade: '#d5bc87'
    });
    drawLevelThumb(level, x + 6, cy + 6, w - 12, 76);
    drawCN(level.name, x + 18, cy + 106, 25, '#3a2b18', { outline: false, weight: 900 });
    drawCN(level.tag, x + w - 18, cy + 104, 14, level.tagColor, { align: 'right', outline: false, weight: 900 });
    drawCN(level.subtitle, x + 18, cy + 132, 14, '#7f6845', { outline: false, weight: 700 });
    ctx.fillStyle = '#d6bd89';
    ctx.fillRect(x + 18, cy + 147, w - 36, 2);
    drawCN(level.waves.length + ' 波 · ' + level.totalZombies + ' 只僵尸', x + 18, cy + 164, 15, '#5d482c', { outline: false, weight: 800 });
    if (level.boss) drawCN('BOSS · ' + level.boss.name, x + w - 18, cy + 164, 14, '#a64148', { align: 'right', outline: false, weight: 900 });
    else drawCN('无 BOSS', x + w - 18, cy + 164, 14, '#7b6a52', { align: 'right', outline: false, weight: 700 });
    const lid = String(level.id);
    const cleared = !!(prefs.levelCleared[state.difficulty] && prefs.levelCleared[state.difficulty][lid]);
    const best = (prefs.levelBest[state.difficulty] && prefs.levelBest[state.difficulty][lid]) || 0;
    if (cleared) {
      octRect(x + 18, cy + 182, 20, 20, 3, '#295c39');
      octRect(x + 21, cy + 185, 14, 14, 2, '#f0bd4b');
      drawPx('*', x + 28, cy + 188, 1, '#fff4bb', { align: 'center', shadow: false });
      drawCN('已通关 · 最佳 ' + fmtTime(best), x + 46, cy + 193, 16, '#3c7045', { outline: false, weight: 900 });
    } else {
      drawCN('尚未通关 · 等待你的草坪', x + 18, cy + 193, 15, '#836c4c', { outline: false, weight: 700 });
    }
    // 底部挑战条
    ctx.fillStyle = hot ? '#d8b15b' : '#c8a977';
    ctx.fillRect(x + 18, cy + 220, w - 36, 34);
    ctx.fillStyle = hot ? '#f4cd73' : '#e0c391';
    ctx.fillRect(x + 18, cy + 220, w - 36, 2);
    drawCN(hot ? '点击进入关卡  →' : '点击挑战', x + w / 2, cy + 238, 18, '#3e2e19', { align: 'center', outline: false, weight: 900 });
    registerHit(id, x, y, w, h);
  }

  function drawLevelSelect() {
    drawBaseScene('morning');
    ctx.fillStyle = 'rgba(5,22,22,.44)';
    ctx.fillRect(0, 0, W, H);
    const x = 56, y = 26, w = 1328, h = 760;
    pixelPanel(x, y, w, h, {
      border: '#2d2719', fill: '#f4e5ba', borderW: 6, cut: 10,
      highlight: '#fff8df', bottomShade: '#d4ba83',
      shadow: 'rgba(3,14,14,.5)', shadowX: 8, shadowY: 10
    });
    drawSectionTitle('选择关卡', 92, 74);
    drawCN('8 大主题关卡 · 独立波次 · 3 场 BOSS 战', 248, 76, 17, '#7b6340', { outline: false, weight: 700 });
    drawCN('难度', 950, 78, 15, '#806847', { align: 'right', outline: false, weight: 700 });
    drawButton('diff_easy', 960, 58, 86, 38, '悠闲', {
      palette: state.difficulty === 'easy' ? PALETTES.green : PALETTES.paper, fontSize: 17, outlineWidth: 3
    });
    drawButton('diff_standard', 1052, 58, 86, 38, '标准', {
      palette: state.difficulty === 'standard' ? PALETTES.green : PALETTES.paper, fontSize: 17, outlineWidth: 3
    });
    drawButton('levels_back', 1228, 56, 124, 40, '返回主菜单', { palette: PALETTES.dark, fontSize: 15, outlineWidth: 3 });
    ctx.fillStyle = '#c6ac79';
    ctx.fillRect(86, 100, 1268, 3);
    ctx.fillStyle = '#fff7dd';
    ctx.fillRect(86, 103, 1268, 1);

    const cardW = 300, cardH = 270, gapX = 18, gapY = 16;
    const x0 = 93, y0 = 122;
    for (let i = 0; i < LEVELS.length; i++) {
      const cx = x0 + (i % 4) * (cardW + gapX);
      const cy = y0 + Math.floor(i / 4) * (cardH + gapY);
      drawLevelCard(i, cx, cy, cardW, cardH);
    }
    drawCN('点击任意关卡开始 · 数字键 1–8 可直接进入 · Esc 返回主菜单', W / 2, 738, 16, '#755d3c', {
      align: 'center', outline: false, weight: 800
    });
  }

  // ===========================================================================
  // 暂停 / 帮助 / 胜利 / 失败
  // ===========================================================================
  function drawPauseOverlay() {
    ctx.fillStyle = 'rgba(5,18,22,.62)';
    ctx.fillRect(0, 0, W, H);
    const x = 460, y = 172, w = 520, h = 420;
    pixelPanel(x, y, w, h, {
      border: '#3b2c19', fill: '#f5e3b6', borderW: 6, cut: 10,
      highlight: '#fff8df', bottomShade: '#d3b983',
      shadow: 'rgba(3,14,14,.5)', shadowX: 8, shadowY: 10
    });
    drawPx('PAUSED', W / 2, y + 22, 2, '#a2814b', { align: 'center', shadow: false, alpha: 0.9 });
    drawCN('游戏暂停', W / 2, y + 72, 42, '#294d37', {
      align: 'center', outline: '#fff3d4', outlineWidth: 2, shadow: true,
      shadowColor: 'rgba(86,61,28,.25)', shadowDist: 3, weight: 900
    });
    drawCN('第' + state.level.id + '关 · ' + state.level.name + ' · 喝口水再回来', W / 2, y + 108, 18, '#6c5737', { align: 'center', outline: false, weight: 700 });
    drawButton('pause_resume', x + 38, y + 134, 444, 60, '继续游戏', { palette: PALETTES.green, fontSize: 27 });
    drawButton('pause_restart', x + 38, y + 206, 216, 52, '重新开始', { palette: PALETTES.paper, fontSize: 20 });
    drawButton('pause_help', x + 266, y + 206, 216, 52, '玩法说明', { palette: PALETTES.blue, fontSize: 20 });
    drawButton('pause_levels', x + 38, y + 268, 216, 52, '关卡列表', { palette: PALETTES.paper, fontSize: 20 });
    drawButton('pause_menu', x + 266, y + 268, 216, 52, '主菜单', { palette: PALETTES.dark, fontSize: 20 });
    drawCN('空格 / Enter 继续 · R 重开 · H 玩法 · Esc 继续', W / 2, y + 362, 14.5, '#89704b', { align: 'center', outline: false, weight: 700 });
  }

  function drawSectionTitle(text, x, y) {
    ctx.fillStyle = '#213f2e';
    ctx.fillRect(x - 4, y - 10, 20, 20);
    ctx.fillStyle = '#e8b94f';
    ctx.fillRect(x, y - 6, 12, 12);
    ctx.fillStyle = '#fff0a2';
    ctx.fillRect(x + 2, y - 4, 4, 4);
    drawCN(text, x + 28, y - 1, 24, '#284d38', { outline: false, weight: 900 });
  }

  function drawHelpOverlay() {
    ctx.fillStyle = 'rgba(5,20,19,.72)';
    ctx.fillRect(0, 0, W, H);
    const x = 50, y = 24, w = 1340, h = 762;
    pixelPanel(x, y, w, h, {
      border: '#2d2719', fill: '#f6e7bb', borderW: 6, cut: 10,
      highlight: '#fff8df', bottomShade: '#d4ba83',
      shadow: 'rgba(3,14,14,.52)', shadowX: 8, shadowY: 10
    });
    drawSectionTitle('园丁手册', 86, 68);
    drawCN('三分钟学会守护草坪 · 11 种植物 & BOSS 指南', 250, 70, 18, '#7b6340', { outline: false, weight: 700 });
    drawButton('help_close', 1268, 48, 94, 40, '关闭', { palette: PALETTES.paper, fontSize: 17 });
    ctx.fillStyle = '#c6ac79';
    ctx.fillRect(80, 98, 1280, 3);
    ctx.fillStyle = '#fff7dd';
    ctx.fillRect(80, 101, 1280, 1);

    // ---------------- 左列：三步上手 ----------------
    const lx = 86;
    drawSectionTitle('三步上手', lx, 126);
    const steps = [
      { title: '阳光自动吸取', desc: '阳光会自动飞入左上角；\n优先种向日葵，让阳光滚起来。', y: 146, h: 80 },
      { title: '选卡种植', desc: '点顶部卡片，再点草坪空格；\n右键或 Esc 取消。', y: 232, h: 82 },
      { title: '守住小屋', desc: '射手输出，坚果挡路。\n每行小推车只能救场一次，别让僵尸突破！', y: 320, h: 88 }
    ];
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      pixelPanel(lx, st.y, 382, st.h, {
        border: '#d4bc8c', fill: '#fff3d5', borderW: 2, cut: 5, shadow: false
      });
      octRect(lx + 12, st.y + 11, 28, 28, 4, '#49351b');
      octRect(lx + 15, st.y + 14, 22, 22, 3, '#e9b94e');
      drawPx(String(i + 1), lx + 26, st.y + 19, 2, '#3f2d13', { align: 'center', shadow: false });
      drawCN(st.title, lx + 50, st.y + 22, 19, '#3d2e1b', { outline: false, weight: 900 });
      wrapCN(st.desc, lx + 50, st.y + 46, 318, 14, 18.5, '#664f33', { outline: false, weight: 700 });
    }

    drawSectionTitle('快捷操作', lx, 434);
    const keyRows = [
      [{ k: '1-9/0/-', t: '选择植物' }, { k: 'Q', t: '铲子' }],
      [{ k: 'SPACE', t: '暂停 / 继续' }, { k: 'H', t: '玩法说明' }],
      [{ k: 'M', t: '音效开关' }, { k: 'F', t: '全屏' }],
      [{ k: 'R', t: '重新开始' }, { k: 'ESC', t: '取消 / 返回' }]
    ];
    const keyCols = [lx + 2, lx + 224];
    for (let r = 0; r < keyRows.length; r++) {
      for (let c = 0; c < 2; c++) {
        const item = keyRows[r][c];
        const kx = keyCols[c];
        const ky = 452 + r * 26;
        const kw = drawHotkey(kx, ky, item.k, 2, '#203c30', '#fff2ca');
        drawCN(item.t, kx + kw + 7, ky + 12, 14.5, '#5f4a2e', { outline: false, weight: 700 });
      }
    }

    drawSectionTitle('BOSS 指南', lx, 576);
    pixelPanel(lx, 592, 382, 104, {
      border: '#c8aa71', fill: '#fff0d2', borderW: 2, cut: 5, shadow: false
    });
    wrapCN('3 场 BOSS 战：池塘巨王、温室暴君、终极僵王。\nBOSS 会重击植物并召唤增援，半血后进入狂暴。\n黄油无法定身、磁力菇无法吸甲；用坚果墙 +\n寒冰射手拖住它，再集中樱桃 / 辣椒 / 土豆输出。',
      lx + 12, 610, 354, 13.5, 18.5, '#6e5137', { outline: false, weight: 700 });

    // ---------------- 右列：11 种植物图鉴 ----------------
    const rx = 482;
    drawSectionTitle('植物图鉴', rx, 126);
    drawCN('11 种植物 · 升级你的花园战术', 1362, 128, 15, '#7d6642', { align: 'right', outline: false, weight: 700 });
    const cardW = 288, cardH = 128;
    const descs = [
      '每 7.5 秒生产 25 阳光，\n越早种下越划算。',
      '每 1.35 秒发射一颗豌豆，\n每颗造成 20 点伤害。',
      '1600 点生命，\n是可靠的前排肉盾。',
      '伤害 20，并让僵尸减速 50%，\n持续约 3 秒。',
      '每轮连发两颗豌豆，\n每颗造成 20 点伤害。',
      '0.9 秒后爆炸，\n清理周围 3×3 的僵尸。',
      '约 5 秒后待发；踩中爆炸\n造成 1800 点伤害。',
      '玉米伤害 25；每第 4 发\n黄油伤害 40 并定身 1.6 秒。',
      '约 0.85 秒后引爆，\n烧尽一整行僵尸（1600）。',
      '僵尸直接踩过、不会啃食；\n每 0.55 秒造成 24 点伤害。',
      '约每 8 秒吸走附近 3 行内\n一只铁桶僵尸的铁桶。'
    ];
    for (let i = 0; i < PLANT_DEFS.length; i++) {
      const def = PLANT_DEFS[i];
      const cx = rx + (i % 3) * (cardW + 10);
      const cy = 144 + Math.floor(i / 3) * (cardH + 6);
      pixelPanel(cx, cy, cardW, cardH, {
        border: '#c8aa71', fill: '#fff4d7', borderW: 2, cut: 5, shadow: false
      });
      const iconBase = cy + (def.key === 'spikeweed' ? 102 : 94);
      SPR.draw(ctx, SPR.plant(def.key, 0), cx + 38, iconBase, 2);
      drawCN(def.name, cx + 72, cy + 22, 18, '#3d2e1b', { outline: false, weight: 900 });
      drawMiniSun(cx + 80, cy + 44);
      drawPx(String(def.cost), cx + 94, cy + 36, 2, '#46321b', { shadow: false });
      drawCN('阳光', cx + 94 + pxTextWidth(String(def.cost), 2) + 7, cy + 44, 12, '#7f6544', { outline: false, weight: 700 });
      wrapCN(descs[i], cx + 72, cy + 68, 204, 12.5, 17, '#665033', { outline: false, weight: 700 });
    }
    // 第 12 格：BOSS 机制提示
    const bx = rx + 2 * (cardW + 10), by = 144 + 3 * (cardH + 6);
    pixelPanel(bx, by, cardW, cardH, {
      border: '#b68b70', fill: '#f4dcc7', borderW: 2, cut: 5, shadow: false
    });
    drawCN('BOSS 战小贴士', bx + 16, by + 24, 17, '#8c3e43', { outline: false, weight: 900 });
    wrapCN('WAVE 中的橙红进度旗代表 BOSS 波。\nBOSS 血条出现在画面上方。\n把它拖在坚果墙前，集中全行火力！',
      bx + 16, by + 52, cardW - 32, 13, 19, '#744f4f', { outline: false, weight: 700 });

    drawButton('help_close', 540, 728, 360, 40, '知道了，去种花！', {
      palette: PALETTES.green, fontSize: 21, shadow: 'rgba(5,20,17,.35)', shadowX: 3, shadowY: 3
    });
  }

  function drawStatBox(x, y, w, h, label, value, usePx) {
    pixelPanel(x, y, w, h, {
      border: '#b89a67', fill: '#fbefd0', borderW: 2, cut: 4, shadow: false
    });
    drawCN(label, x + 14, y + h / 2, 15, '#816744', { outline: false, weight: 700 });
    if (usePx) {
      drawPx(String(value), x + w - 14, y + Math.round((h - 21) / 2), 3, '#3d2c17', { align: 'right', shadow: false });
    } else {
      drawCN(String(value), x + w - 14, y + h / 2 + 1, 24, '#3d2c17', { align: 'right', outline: false, weight: 900 });
    }
  }

  function drawConfetti() {
    for (let i = 0; i < state.confetti.length; i++) {
      const c = state.confetti[i];
      ctx.save();
      ctx.globalAlpha = clamp(c.life / c.maxLife, 0, 1);
      ctx.translate(Math.round(c.x), Math.round(c.y));
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 3, c.size, Math.max(2, Math.round(c.size * 0.62)));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawWinOverlay() {
    ctx.fillStyle = 'rgba(5,23,24,.60)';
    ctx.fillRect(0, 0, W, H);
    fillEllBlocks(ctx, W / 2, 360, 420, 350, 'rgba(255,236,150,.09)', 16);
    const w = 720, h = 640, x = W / 2 - w / 2, y = 80;
    pixelPanel(x, y, w, h, {
      border: '#3a2c19', fill: '#f5e4b8', borderW: 6, cut: 10,
      highlight: '#fff9e3', bottomShade: '#d1b57e',
      shadow: 'rgba(3,14,14,.52)', shadowX: 8, shadowY: 10
    });
    drawPx(state.level.id === 8 ? 'ALL CLEAR' : 'LEVEL CLEAR', W / 2, y + 22, 2, '#a17e47', { align: 'center', shadow: false });
    drawCN('第 ' + state.level.id + ' 关 · ' + state.level.name, W / 2, y + 76, 46, '#2c6339', {
      align: 'center', outline: '#fff4d6', outlineWidth: 2, shadow: true,
      shadowColor: 'rgba(84,57,25,.28)', shadowDist: 4, weight: 900
    });
    drawCN(state.level.id === 8 ? '终极僵王倒下了，八关冒险全部通关！' : '僵尸被全部击退，蓝天又恢复了宁静。', W / 2, y + 116, 19, '#6c5637', {
      align: 'center', outline: false, weight: 700
    });
    fillEllBlocks(ctx, W / 2, y + 192, 94, 78, 'rgba(255,215,90,.22)', 8);
    fillEllBlocks(ctx, W / 2, y + 192, 66, 58, 'rgba(255,225,100,.18)', 8);
    const bob = Math.round(Math.sin(view.uiTime * 2.5) * 3);
    SPR.draw(ctx, SPR.plant('sunflower', Math.floor(view.uiTime * 2) & 1), W / 2, y + 254 + bob, 3);
    const t = state.time;
    const boxes = [
      { x: 408, y: y + 278, label: '用时', value: fmtTime(t) },
      { x: 732, y: y + 278, label: '击败僵尸', value: state.stats.kills },
      { x: 408, y: y + 352, label: '获得阳光', value: state.stats.sun },
      { x: 732, y: y + 352, label: '种植植物', value: state.stats.planted }
    ];
    for (let i = 0; i < boxes.length; i++) drawStatBox(boxes[i].x, boxes[i].y, 300, 66, boxes[i].label, boxes[i].value, true);
    pixelPanel(408, y + 428, 624, 34, {
      border: '#b69866', fill: '#ecd6a4', borderW: 2, cut: 4, shadow: false
    });
    const recText = state.newRecord
      ? '新纪录！本关最佳 ' + fmtTime(state.bestShown)
      : '本关最佳 ' + fmtTime(state.bestShown) + '  ·  ' + DIFFS[state.difficulty].label + '难度';
    drawCN(recText, W / 2, y + 446, 18, '#614a2c', { align: 'center', outline: false, weight: 900 });
    const hasNext = state.levelIndex < LEVELS.length - 1;
    drawButton(hasNext ? 'win_next' : 'win_levels', 408, y + 476, 300, 60, hasNext ? '下一关' : '返回关卡列表', {
      palette: PALETTES.green, fontSize: hasNext ? 26 : 22
    });
    drawButton('win_retry', 732, y + 476, 300, 60, '重玩本关', { palette: PALETTES.paper, fontSize: 24 });
    drawButton('win_levels', 952, y + 14, 104, 36, '关卡列表', { palette: PALETTES.blue, fontSize: 14, outlineWidth: 3 });
    drawCN(hasNext ? 'Enter 下一关 · R 重玩本关 · Esc 关卡列表' : 'Enter 返回关卡列表 · R 重玩本关 · Esc 关卡列表', W / 2, y + 568, 14.5, '#89704b', {
      align: 'center', outline: false, weight: 700
    });
    drawConfetti();
  }

  function drawLoseOverlay() {
    ctx.fillStyle = 'rgba(21,8,12,.68)';
    ctx.fillRect(0, 0, W, H);
    const w = 600, h = 536, x = W / 2 - w / 2, y = 132;
    pixelPanel(x, y, w, h, {
      border: '#3b2a1b', fill: '#f4e2b6', borderW: 6, cut: 10,
      highlight: '#fff7dd', bottomShade: '#d2b680',
      shadow: 'rgba(3,12,12,.55)', shadowX: 8, shadowY: 10
    });
    drawPx('GAME OVER', W / 2, y + 20, 2, '#9d7650', { align: 'center', shadow: false });
    drawCN('僵尸吃掉了你的脑子！', W / 2, y + 66, 42, '#d44c3d', {
      align: 'center', outline: '#fff3d6', outlineWidth: 2, shadow: true,
      shadowColor: 'rgba(84,47,28,.28)', shadowDist: 4, weight: 900
    });
    drawCN('第 ' + state.level.id + ' 关 · ' + state.level.name + ' · 调整阵型再战一次！', W / 2, y + 104, 18, '#725637', { align: 'center', outline: false, weight: 700 });
    pixelShadow(W / 2 - 4, y + 266, 70);
    const bob = Math.round(Math.sin(view.uiTime * 3.1) * 2);
    SPR.draw(ctx, SPR.zombie('basic', 2), W / 2, y + 262 + bob, 3);
    const statsY = y + 278;
    const boxes = [
      { x: 450, label: '坚持到', value: '第 ' + (state.wave + 1) + ' 波' },
      { x: 636, label: '击败僵尸', value: String(state.stats.kills) },
      { x: 822, label: '获得阳光', value: String(state.stats.sun) }
    ];
    for (let i = 0; i < boxes.length; i++) {
      pixelPanel(boxes[i].x, statsY, 168, 62, {
        border: '#b89a67', fill: '#fbefd0', borderW: 2, cut: 4, shadow: false
      });
      drawCN(boxes[i].label, boxes[i].x + 84, statsY + 17, 14, '#816744', { align: 'center', outline: false, weight: 700 });
      drawCN(boxes[i].value, boxes[i].x + 84, statsY + 42, 23, '#3d2c17', { align: 'center', outline: false, weight: 900 });
    }
    drawCN('小提示：多给向日葵留位置，用坚果墙与寒冰射手拖住 BOSS。', W / 2, statsY + 82, 15, '#7e6542', {
      align: 'center', outline: false, weight: 700
    });
    drawButton('lose_again', 448, statsY + 104, 250, 58, '再试一次', { palette: PALETTES.green, fontSize: 24 });
    drawButton('lose_levels', 742, statsY + 104, 250, 58, '关卡列表', { palette: PALETTES.paper, fontSize: 23 });
    drawCN('Enter 再试一次 · Esc 返回关卡列表', W / 2, statsY + 184, 14.5, '#89704b', { align: 'center', outline: false, weight: 700 });
  }

  // ===========================================================================
  // 总绘制调度
  // ===========================================================================
  function draw() {
    ui.hits.length = 0;
    ctx.imageSmoothingEnabled = false;
    if (state.screen === 'menu') drawMenu();
    else if (state.screen === 'levels') drawLevelSelect();
    else if (state.screen === 'playing') drawGameScreen();
    else if (state.screen === 'paused') {
      drawBaseScene(state.themeKey);
      drawGameWorldFrozen();
      drawHUD();
      ui.hits.length = 0;
      drawPauseOverlay();
    } else if (state.screen === 'won') {
      drawBaseScene(state.themeKey);
      drawWorldFrozen();
      ui.hits.length = 0;
      drawWinOverlay();
    } else if (state.screen === 'lost') {
      drawBaseScene(state.themeKey);
      drawWorldFrozen();
      ui.hits.length = 0;
      drawLoseOverlay();
    }
    if (state.helpOpen) {
      ui.hits.length = 0;
      drawHelpOverlay();
    }
  }

  function drawWorldFrozen() {
    // 暂停 / 结算时保持场景可见，但不绘制交互提示与波次横幅
    drawScorches();
    drawWorldEntities();
  }
  function drawGameWorldFrozen() {
    // 与 drawGameScreen 的世界部分相同，但用于暂停时的暗化背景
    drawScorches();
    drawHover();
    drawWorldEntities();
  }

  // ===========================================================================
  // 输入
  // ===========================================================================
  function eventPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / Math.max(1, r.width) * W,
      y: (e.clientY - r.top) / Math.max(1, r.height) * H
    };
  }

  function handleUi(id, hit) {
    if (state.helpOpen) {
      if (id === 'help_close') closeHelp();
      return;
    }
    switch (id) {
      case 'menu_start':
        SFX.click();
        openLevelSelect();
        break;
      case 'levels_back':
        SFX.click();
        quitToMenu();
        break;
      case 'menu_help':
        openHelp();
        break;
      case 'menu_mute':
      case 'hud_mute':
        toggleMute();
        break;
      case 'menu_fs':
      case 'hud_fs':
        toggleFullscreen();
        break;
      case 'diff_easy':
        changeDifficulty('easy');
        break;
      case 'diff_standard':
        changeDifficulty('standard');
        break;
      case 'hud_pause':
        if (state.screen === 'playing') { SFX.click(); togglePause(); }
        break;
      case 'hud_help':
        openHelp();
        break;
      case 'hud_quit':
        SFX.click();
        quitToMenu();
        break;
      case 'shovel':
        toggleShovel();
        break;
      case 'help_close':
        closeHelp();
        break;
      case 'pause_resume':
        togglePause();
        break;
      case 'pause_restart':
        SFX.click();
        startLevel(state.levelIndex, state.difficulty);
        break;
      case 'pause_help':
        openHelp();
        break;
      case 'pause_levels':
        openLevelSelect();
        break;
      case 'pause_menu':
        SFX.click();
        quitToMenu();
        break;
      case 'win_next':
        SFX.click();
        startLevel(state.levelIndex + 1, state.difficulty);
        break;
      case 'win_retry':
      case 'lose_again':
        SFX.click();
        startLevel(state.levelIndex, state.difficulty);
        break;
      case 'win_levels':
      case 'lose_levels':
        openLevelSelect();
        break;
      case 'win_menu':
      case 'lose_menu':
        SFX.click();
        quitToMenu();
        break;
      default:
        if (id && id.indexOf('card_') === 0 && state.screen === 'playing') {
          selectCard(Number(id.slice(5)));
        } else if (id && id.indexOf('level_') === 0 && state.screen === 'levels') {
          const li = Number(id.slice(6));
          if (Number.isFinite(li) && LEVELS[li]) startLevel(li, state.difficulty);
        }
    }
  }

  function tryPointerAction(p) {
    if (state.screen !== 'playing' || state.helpOpen) return;
    const cell = cellAtPoint(p.x, p.y);
    if (state.shovelMode) {
      if (cell) handleShovel(cell);
      return;
    }
    if (state.selected !== null) {
      if (cell) tryPlantAt(state.selected, cell.row, cell.col);
      return;
    }
    if (cell && state.stats.planted === 0) {
      showToast('先在顶部选一张植物卡片，再点击草坪种植', '#fff2c8', 1.9);
    }
  }

  function onPointerDown(e) {
    SFX.unlock();
    if (e.pointerType === 'mouse' && e.button === 2) {
      if (!state.helpOpen && state.screen === 'playing') cancelSelection();
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType !== 'mouse') return;
    e.preventDefault();
    try { canvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    const p = eventPos(e);
    ui.mouse.x = p.x; ui.mouse.y = p.y;
    ui.inside = true;
    const hit = hitAt(p.x, p.y);
    if (hit) {
      ui.pressedId = hit.id;
      handleUi(hit.id, hit);
      return;
    }
    tryPointerAction(p);
  }

  function onPointerMove(e) {
    const p = eventPos(e);
    ui.mouse.x = p.x; ui.mouse.y = p.y;
    if (e.pointerType !== 'touch' || e.buttons > 0 || e.pressure > 0) ui.inside = true;
  }

  function onPointerUp(e) {
    ui.pressedId = null;
    if (e.pointerType === 'touch') {
      ui.inside = false;
      ui.hoverId = null;
    }
  }

  function onContextMenu(e) {
    e.preventDefault();
    if (state.helpOpen) return;
    if (state.screen === 'playing') cancelSelection();
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const low = typeof k === 'string' ? k.toLowerCase() : '';
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') {
      e.preventDefault();
    }
    if (e.repeat) return;
    SFX.unlock();

    if (low === 'm') {
      e.preventDefault();
      toggleMute();
      return;
    }
    if (low === 'f') {
      e.preventDefault();
      toggleFullscreen();
      return;
    }

    if (state.helpOpen) {
      if (k === 'Escape' || low === 'h' || k === ' ' || k === 'Enter') {
        e.preventDefault();
        closeHelp();
      }
      return;
    }

    if (state.screen === 'menu') {
      if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        SFX.click();
        openLevelSelect();
      } else if (low === 'h') {
        e.preventDefault();
        openHelp();
      } else if (k === '1') {
        changeDifficulty('easy');
      } else if (k === '2') {
        changeDifficulty('standard');
      }
      return;
    }

    if (state.screen === 'levels') {
      if (k >= '1' && k <= '8') {
        e.preventDefault();
        startLevel(Number(k) - 1, state.difficulty);
      } else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        startLevel(state.levelIndex, state.difficulty);
      } else if (k === 'Escape') {
        e.preventDefault();
        SFX.click();
        quitToMenu();
      } else if (low === 'h') {
        e.preventDefault();
        openHelp();
      }
      return;
    }

    if (state.screen === 'playing') {
      if (k >= '1' && k <= '9') {
        e.preventDefault();
        selectCard(Number(k) - 1);
      } else if (k === '0') {
        e.preventDefault();
        selectCard(9);
      } else if (k === '-') {
        e.preventDefault();
        selectCard(10);
      } else if (low === 'q') {
        e.preventDefault();
        toggleShovel();
      } else if (k === ' ' || low === 'p') {
        e.preventDefault();
        togglePause();
      } else if (k === 'Escape') {
        e.preventDefault();
        if (state.selected !== null || state.shovelMode) cancelSelection();
        else togglePause();
      } else if (low === 'h') {
        e.preventDefault();
        openHelp();
      }
      return;
    }

    if (state.screen === 'paused') {
      if (k === ' ' || k === 'Enter' || low === 'p' || k === 'Escape') {
        e.preventDefault();
        togglePause();
      } else if (low === 'r') {
        SFX.click();
        startLevel(state.levelIndex, state.difficulty);
      } else if (low === 'h') {
        e.preventDefault();
        openHelp();
      }
      return;
    }

    if (state.screen === 'won' || state.screen === 'lost') {
      if (low === 'r') {
        e.preventDefault();
        SFX.click();
        startLevel(state.levelIndex, state.difficulty);
      } else if (k === 'Enter') {
        e.preventDefault();
        if (state.screen === 'won' && state.levelIndex < LEVELS.length - 1) {
          SFX.click();
          startLevel(state.levelIndex + 1, state.difficulty);
        } else if (state.screen === 'won') {
          openLevelSelect();
        } else {
          SFX.click();
          startLevel(state.levelIndex, state.difficulty);
        }
      } else if (k === 'Escape') {
        e.preventDefault();
        openLevelSelect();
      }
    }
  }

  function attachEvents() {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', function () {
      ui.inside = false;
      ui.mouse.x = -999; ui.mouse.y = -999;
    });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('blur', function () {
      ui.pressedId = null;
      ui.inside = false;
    });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', function () {
      // 切到别的标签页时自动暂停，回来不会发现草坪已经被突破
      if (document.hidden && state.screen === 'playing' && !state.helpOpen) togglePause(true);
    });
  }

  function syncHoverAndCursor() {
    const hit = ui.inside ? hitAt(ui.mouse.x, ui.mouse.y) : null;
    ui.hoverId = hit ? hit.id : null;
    let cursor = 'default';
    if (ui.hoverId) cursor = 'pointer';
    else if (ui.inside && state.screen === 'playing' && !state.helpOpen) {
      if (cellAtPoint(ui.mouse.x, ui.mouse.y) && (state.selected !== null || state.shovelMode)) {
        cursor = state.shovelMode ? 'pointer' : 'crosshair';
      }
    }
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  }

  // ===========================================================================
  // 结算动画与主循环
  // ===========================================================================
  function updateOverlay(dt) {
    state.overlayT += dt;
    updateEffects(dt);
    if (state.screen === 'won') {
      const rate = state.overlayT < 4.5 ? 26 : 8;
      state.confettiAcc += rate * dt;
      let guard = 0;
      while (state.confettiAcc >= 1 && guard++ < 6) {
        state.confettiAcc -= 1;
        const life = rand(3.6, 5.8);
        state.confetti.push({
          x: rand(-10, W + 10), y: rand(-80, -12),
          vx: rand(-55, 55), vy: rand(95, 190),
          rot: rand(0, TAU), vr: rand(-6, 6),
          size: randInt(6, 11), life: life, maxLife: life,
          color: pick(['#ffd447', '#f46b5a', '#7ee081', '#6bd4f0', '#fff1b8', '#f39ad9'])
        });
      }
      for (let i = 0; i < state.confetti.length; i++) {
        const c = state.confetti[i];
        c.life -= dt;
        c.vy += 20 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vr * dt;
      }
      state.confetti = state.confetti.filter(function (c) { return c.life > 0 && c.y < H + 40; });
    }
  }

  function frame(now) {
    if (!view.last) view.last = now;
    let dt = (now - view.last) / 1000;
    view.last = now;
    if (!isFinite(dt) || dt < 0) dt = 0;
    if (dt > 0.05) dt = 0.05;
    view.globalTime += dt;
    view.uiTime += dt;

    if (state.screen === 'playing' && !state.helpOpen) {
      updateGame(dt);
    } else if (state.screen === 'won' || state.screen === 'lost') {
      updateOverlay(dt);
    }

    draw();
    syncHoverAndCursor();
    requestAnimationFrame(frame);
  }

  // ===========================================================================
  // 调试与自动化接口（仅在 URL 带 ?debug=1 时开放写操作）
  // ===========================================================================
  function snapshot() {
    const boss = getAliveBoss();
    return {
      screen: state.screen,
      helpOpen: state.helpOpen,
      difficulty: state.difficulty,
      level: state.level.id,
      levelName: state.level.name,
      levelIndex: state.levelIndex,
      theme: state.themeKey,
      levelCount: LEVELS.length,
      bossAlive: !!boss,
      boss: boss ? {
        name: boss.bossName, hp: Math.round(boss.hp), maxHp: boss.maxHp,
        row: boss.row, x: Math.round(boss.x), raged: !!boss.raged, summonCd: Number((boss.summonCd || 0).toFixed(2))
      } : null,
      time: Number(state.time.toFixed(2)),
      sun: state.sun,
      wave: state.wave + 1,
      waveElapsed: Number(state.waveElapsed.toFixed(2)),
      waveSpawnIdx: state.waveSpawnIdx,
      prepLeft: (state.screen === 'playing' && state.waveElapsed < 0) ? Math.ceil(-state.waveElapsed) : 0,
      cooldowns: state.cooldowns.map(function (c) { return Number(c.toFixed(2)); }),
      selected: state.selected,
      shovel: state.shovelMode,
      plants: state.plants.filter(function (p) { return !p.dead; }).map(function (p) {
        return {
          type: p.key, row: p.row, col: p.col, hp: Math.round(p.hp), maxHp: p.maxHp,
          armed: !!p.armed, volley: p.volley || 0, fuse: Number((p.fuse || 0).toFixed(2)),
          hitFlash: Number((p.hitFlash || 0).toFixed(3))
        };
      }),
      zombies: state.zombies.filter(function (z) { return !z.dead; }).map(function (z) {
        return {
          type: z.type, row: z.row, x: Math.round(z.x), hp: Math.round(z.hp), maxHp: z.maxHp,
          slow: Number((z.slowTimer || 0).toFixed(2)), armorLost: z.armorLost,
          hitFlash: Number((z.hitFlash || 0).toFixed(3)),
          stun: Number((z.stunTimer || 0).toFixed(2)), raged: !!z.raged,
          bossName: z.type === 'boss' ? z.bossName : null
        };
      }),
      projectiles: state.projectiles.length,
      suns: state.suns.map(function (s) {
        return { x: Math.round(s.x), y: Math.round(s.y), state: s.state, value: s.value, life: Number(s.life.toFixed(2)) };
      }),
      mowers: state.mowers.map(function (m) { return m.status; }),
      stats: {
        kills: state.stats.kills, planted: state.stats.planted, sun: state.stats.sun,
        plantsLost: state.stats.plantsLost, cherries: state.stats.cherries, mowers: state.stats.mowers,
        bossKills: state.stats.bossKills
      },
      banner: state.banner ? state.banner.title : null,
      toast: state.toasts.length ? state.toasts[state.toasts.length - 1].text : null,
      totalWaves: state.waves.length,
      totalZombies: state.totalZombies,
      totalWaveTime: state.totalWaveTime,
      best: prefs.best[state.difficulty] || 0,
      wins: prefs.wins[state.difficulty] || 0,
      clearedLevels: clearedCount(state.difficulty),
      levelBest: (prefs.levelBest[state.difficulty] && prefs.levelBest[state.difficulty][String(state.level.id)]) || 0,
      levelCleared: !!(prefs.levelCleared[state.difficulty] && prefs.levelCleared[state.difficulty][String(state.level.id)]),
      muted: !!prefs.muted,
      newRecord: state.newRecord
    };
  }

  const PUBLIC_CONSTANTS = {
    W: W, H: H, ROWS: ROWS, COLS: COLS, GRID_R: GRID_R, GRID_B: GRID_B,
    GRID_X: GRID_X, GRID_Y: GRID_Y, COL_W: COL_W, ROW_H: ROW_H,
    MOWER_X: MOWER_X, MOWER_TRIGGER: MOWER_TRIGGER, LOSS_X: LOSS_X,
    CARD_X0: CARD_X0, CARD_Y: CARD_Y, CARD_W: CARD_W, CARD_H: CARD_H, CARD_GAP: CARD_GAP,
    CARD_KEYS: CARD_KEYS.slice(),
    SHOVEL_X: SHOVEL_X, SHOVEL_W: SHOVEL_W,
    PREP_TIME: PREP_TIME,
    plants: PLANT_DEFS.map(function (d) { return { key: d.key, name: d.name, cost: d.cost, cd: d.cd, hp: d.hp }; }),
    zombies: Object.keys(ZOMBIE_DEFS).map(function (k) {
      const z = ZOMBIE_DEFS[k];
      return { key: k, name: z.name, hp: z.hp, speed: z.speed, atk: z.atk, atkCd: z.atkCd, boss: !!z.boss };
    }),
    diffs: Object.keys(DIFFS),
    themes: Object.keys(THEMES),
    levelCount: LEVELS.length,
    levels: LEVELS.map(function (l) {
      return {
        id: l.id, key: l.key, name: l.name, subtitle: l.subtitle, theme: l.theme, tag: l.tag,
        boss: l.boss ? { name: l.boss.name, hp: l.boss.hp, minion: l.boss.minion, minionCount: l.boss.minionCount } : null,
        totalTime: l.totalWaveTime, totalZombies: l.totalZombies,
        waves: l.waves.map(function (w) { return { name: w.name, duration: w.duration, count: w.spawns.length }; })
      };
    })
  };

  let debugApi = null;
  if (DEBUG) {
    debugApi = {
      snapshot: snapshot,
      start: function (d) { startGame(d || state.difficulty); return snapshot(); },
      startLevel: function (n, d) {
        const idx = clamp((Number(n) || 1) - 1, 0, LEVELS.length - 1);
        startLevel(idx, d || state.difficulty);
        return snapshot();
      },
      openLevels: function () { openLevelSelect(); return snapshot(); },
      advance: function (seconds) {
        let remain = Math.max(0, Number(seconds) || 0);
        let guard = 0;
        while (remain > 1e-5 && guard++ < 240000 && state.screen === 'playing') {
          const dt = Math.min(1 / 60, remain);
          updateGame(dt);
          remain -= dt;
        }
        return snapshot();
      },
      collectSuns: function () {
        const list = state.suns.slice();
        for (let i = 0; i < list.length; i++) {
          if (!list[i].dead && list[i].state !== 'collect') collectSun(list[i]);
        }
        return snapshot();
      },
      giveSun: function (n) { state.sun += Math.max(0, Number(n) || 0); state.sunPulse = 0.25; return snapshot(); },
      plant: function (row, col, type) {
        const i = typeof type === 'string'
          ? PLANT_DEFS.findIndex(function (d) { return d.key === type; })
          : Number(type);
        if (i < 0 || !PLANT_DEFS[i]) return false;
        return tryPlantAt(i, row, col);
      },
      clearCooldowns: function () { state.cooldowns.fill(0); return snapshot(); },
      spawn: function (type, row, x) { spawnZombie(type || 'basic', row === undefined ? 2 : row, x); return snapshot(); },
      killAll: function () {
        const list = state.zombies.slice();
        for (let i = 0; i < list.length; i++) if (!list[i].dead) killZombie(list[i], 'debug');
        state.zombies = state.zombies.filter(function (z) { return !z.dead; });
        return snapshot();
      },
      skipPrep: function () { if (state.waveElapsed < 0) state.waveElapsed = 0; return snapshot(); },
      skipToWave: function (n) {
        if (state.screen !== 'playing' || state.helpOpen) return snapshot();
        const target = clamp((Number(n) || 1) - 1, 0, state.waves.length - 1);
        state.wave = target;
        state.waveElapsed = 0;
        state.waveSpawnIdx = 0;
        state.waveAnnounced = false;
        state.lastRewardWave = target - 1;
        state.banner = null;
        state.toasts = [];
        state.zombies = [];
        state.projectiles = [];
        updateWave(0.001);
        return snapshot();
      },
      winNow: function (saveRecord) {
        for (let i = 0; i < state.zombies.length; i++) if (!state.zombies[i].dead) killZombie(state.zombies[i], 'debug');
        state.wave = state.waves.length - 1;
        state.waveSpawnIdx = state.waves[state.wave].spawns.length;
        state.zombies = [];
        finishWin(!!saveRecord);
        return snapshot();
      },
      loseNow: function () { finishLose(); return snapshot(); },
      pause: function () { togglePause(true); return snapshot(); },
      resume: function () { togglePause(false); return snapshot(); },
      clearMessages: function () { state.banner = null; state.toasts = []; return snapshot(); },
      render: function () { draw(); syncHoverAndCursor(); return snapshot(); }
    };
  }

  window.PVZ = {
    version: '2.0.0',
    snapshot: snapshot,
    constants: PUBLIC_CONSTANTS,
    debug: debugApi
  };

  // ===========================================================================
  // 启动
  // ===========================================================================
  attachEvents();
  view.last = 0;
  requestAnimationFrame(frame);
  window.__PVZ_READY__ = true;

})();
