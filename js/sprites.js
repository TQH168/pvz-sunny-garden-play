/* 植物大战僵尸 · 晴空保卫战 — 程序化像素精灵
 * 所有角色都在小尺寸离屏画布上逐像素绘制，再以整数倍最近邻放大。
 * 不依赖任何图片资源，保证离线可运行、风格统一。
 */
(function (global) {
  'use strict';

  const SCALE = 3;
  const cache = new Map();
  const whiteCache = new Map();

  // ---------------------------------------------------------------------------
  // 低分辨率像素绘制工具（坐标单位 = 1 个美术像素）
  // ---------------------------------------------------------------------------
  function rect(g, x, y, w, h, color) {
    if (w <= 0 || h <= 0) return;
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function ell(g, cx, cy, rx, ry, color) {
    if (rx <= 0 || ry <= 0) return;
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

  function ellO(g, cx, cy, rx, ry, outline, fill, border) {
    const b = border === undefined ? 1 : border;
    ell(g, cx, cy, rx + b, ry + b, outline);
    ell(g, cx, cy, rx, ry, fill);
  }

  function line(g, x0, y0, x1, y1, color, thick) {
    const t = thick || 1;
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let guard = 0;
    while (guard++ < 200) {
      rect(g, x0, y0, t, t, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  function art(w, h, draw, anchorX) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    draw(g, w, h);
    return { canvas, w, h, anchorX: anchorX === undefined ? w / 2 : anchorX };
  }

  function cached(key, maker) {
    if (!cache.has(key)) cache.set(key, maker());
    return cache.get(key);
  }

  // ---------------------------------------------------------------------------
  // 植物
  // ---------------------------------------------------------------------------
  function petals(g, cx, cy, count, offset, rx, ry, rOuter, rInner, outline, c1, c2, hi) {
    for (let i = 0; i < count; i++) {
      const a = offset + (i * Math.PI * 2) / count;
      const x = Math.round(cx + Math.cos(a) * rOuter);
      const y = Math.round(cy + Math.sin(a) * rOuter);
      ell(g, x, y, rx + 0.8, ry + 0.8, outline);
      ell(g, x, y, rx, ry, c1);
      if (hi) rect(g, x - 1, y - 1, 2, 1, hi);
    }
    for (let i = 0; i < count; i++) {
      const a = offset + Math.PI / count + (i * Math.PI * 2) / count;
      const x = Math.round(cx + Math.cos(a) * rInner);
      const y = Math.round(cy + Math.sin(a) * rInner);
      ell(g, x, y, rx - 0.6, ry - 0.6, c2);
    }
  }

  function drawSunflower(g, frame) {
    const OUT = '#1f4b29';
    // 茎与叶
    rect(g, 13, 17, 3, 14, OUT);
    rect(g, 14, 18, 2, 12, '#349545');
    rect(g, 14, 19, 1, 9, '#6acb50');
    const sw = frame ? 1 : 0;
    ell(g, 9, 24 + sw, 4.8, 2.8, OUT);
    ell(g, 9, 24 + sw, 4.0, 2.0, '#4caf44');
    rect(g, 6, 23 + sw, 5, 1, '#8ada62');
    ell(g, 20, 23 - sw, 5.0, 2.7, OUT);
    ell(g, 20, 23 - sw, 4.2, 1.9, '#3d9d3e');
    rect(g, 19, 22 - sw, 4, 1, '#75cf58');
    rect(g, 22, 21 - sw, 2, 1, OUT);
    rect(g, 6, 22 + sw, 2, 1, OUT);

    // 花瓣：两层，两帧相位不同，形成轻轻摇曳的感觉
    const offset = frame ? Math.PI / 12 : 0;
    petals(g, 14, 12, 12, offset, 2.0, 2.1, 8.0, 6.8, '#92500f', '#ffc93f', '#ffb02b', '#ffe88a');
    // 花盘
    ellO(g, 14, 12, 6.2, 5.8, '#5e3213', '#9d5b25', 1);
    ell(g, 12.4, 10.5, 3.3, 3.0, '#b87235');
    ell(g, 15.5, 14.3, 3.4, 2.4, '#884a1c');
    // 眼睛与表情
    rect(g, 10, 10, 2, 3, '#29190d');
    rect(g, 17, 10, 2, 3, '#29190d');
    rect(g, 10, 10, 1, 1, '#fff7d8');
    rect(g, 17, 10, 1, 1, '#fff7d8');
    rect(g, 8, 13, 2, 1, '#e9834e');
    rect(g, 19, 13, 2, 1, '#e9834e');
    rect(g, 12, 15, 4, 1, '#46240e');
    rect(g, 11, 14, 1, 1, '#46240e');
    rect(g, 16, 14, 1, 1, '#46240e');
    rect(g, 13, 13, 2, 1, '#e7a351');
  }

  function drawSnout(g, cx, cy, rx, ry, P) {
    ell(g, cx, cy, rx + 1, ry + 1, P.out);
    ell(g, cx, cy, rx, ry, P.base);
    ell(g, cx - 1.0, cy - ry + 1.4, rx - 1.9, Math.max(1, ry - 2.2), P.light);
    // 喇叭口
    ell(g, cx + rx - 1.15, cy, 1.95, ry - 0.7, P.out);
    ell(g, cx + rx - 1.15, cy, 1.0, ry - 1.6, P.hole || '#173c2d');
    rect(g, cx + rx - 0.9, cy - ry + 1.6, 1, 1, P.lip || '#6fd46a');
  }

  function shooterPalette(variant) {
    if (variant === 'snow') {
      return {
        out: '#144756', base: '#58bdd1', light: '#a6edf1', shade: '#368da8',
        stem: '#2f977e', stemHi: '#6ad9b2', leaf: '#41a77d', leafHi: '#82dfb2',
        hole: '#103c4a', lip: '#e0fbff'
      };
    }
    if (variant === 'repeater') {
      return {
        out: '#153a23', base: '#4cae3b', light: '#9ae365', shade: '#317c2e',
        stem: '#2f8c3f', stemHi: '#6acb52', leaf: '#3a9b3e', leafHi: '#7ad45b',
        hole: '#173a24', lip: '#8ee26c'
      };
    }
    return {
      out: '#173f28', base: '#55bb3d', light: '#98e463', shade: '#389333',
      stem: '#3c9c42', stemHi: '#78d157', leaf: '#45a643', leafHi: '#84da62',
      hole: '#183f2d', lip: '#8ee26c'
    };
  }

  function drawShooter(g, frame, variant) {
    const P = shooterPalette(variant);
    const rec = frame === 1 ? -2 : 0;
    const hx = 11 + rec;
    const hy = 12;

    // 茎与叶
    rect(g, 13 + Math.min(0, rec), 18, 3, 13, P.out);
    rect(g, 14 + Math.min(0, rec), 19, 2, 11, P.stem);
    rect(g, 14 + Math.min(0, rec), 20, 1, 8, P.stemHi);
    ell(g, 8, 25, 5.0, 2.9, P.out);
    ell(g, 8, 25, 4.2, 2.0, P.leaf);
    rect(g, 5, 24, 5, 1, P.leafHi);
    ell(g, 20, 24, 5.0, 2.7, P.out);
    ell(g, 20, 24, 4.2, 1.9, P.leaf);
    rect(g, 19, 23, 4, 1, P.leafHi);
    rect(g, 22, 22, 2, 1, P.out);

    // 后脑的小叶子
    ell(g, hx - 5, hy - 5, 3.4, 2.2, P.out);
    ell(g, hx - 5, hy - 5, 2.6, 1.4, P.leaf);
    rect(g, hx - 6, hy - 6, 2, 1, P.leafHi);
    if (variant === 'repeater') {
      ell(g, hx - 3, hy - 7, 3.0, 1.8, P.out);
      ell(g, hx - 3, hy - 7, 2.2, 1.1, P.leaf);
      rect(g, hx - 4, hy - 8, 2, 1, P.leafHi);
    }

    // 头
    ell(g, hx, hy, 9.1, 8.2, P.out);
    ell(g, hx, hy, 8.1, 7.2, P.base);
    ell(g, hx - 2.3, hy + 2.7, 5.3, 3.5, P.shade);
    ell(g, hx - 3.0, hy - 3.0, 3.7, 2.4, P.light);
    rect(g, hx - 6, hy + 4, 4, 1, P.shade);

    // 炮口
    if (variant === 'repeater') {
      drawSnout(g, hx + 8.7, hy - 3.0, 5.0, 3.1, P);
      drawSnout(g, hx + 8.7, hy + 3.0, 5.0, 3.1, P);
    } else {
      drawSnout(g, hx + 8.7, hy, 5.6, 4.4, P);
    }

    // 眼睛
    rect(g, hx - 4, hy - 4, 5, 5, P.out);
    rect(g, hx - 3, hy - 3, 3, 3, '#fffbe3');
    rect(g, hx - 1, hy - 2, 2, 2, '#172a21');
    rect(g, hx - 3, hy - 3, 1, 1, '#ffffff');
    // 眉毛
    rect(g, hx - 6, hy - 6, 5, 1, P.out);
    rect(g, hx - 5, hy - 5, 2, 1, P.out);
    if (variant === 'repeater') {
      rect(g, hx - 6, hy - 5, 4, 1, P.out);
      rect(g, hx - 5, hy - 7, 3, 1, P.out);
      rect(g, hx - 2, hy + 5, 3, 1, '#2d6f2c');
    }
    if (variant === 'snow') {
      // 额头上的小雪花
      rect(g, hx - 5, hy - 2, 3, 1, '#eaffff');
      rect(g, hx - 4, hy - 3, 1, 3, '#eaffff');
    }
  }

  function drawWallnut(g, frame) {
    const OUT = '#472a16';
    ellO(g, 14, 17, 8.3, 12.0, OUT, '#b97b3f', 1.1);
    // 底部阴影与左上高光
    ell(g, 16.1, 21.5, 5.3, 6.0, '#965d30');
    ell(g, 11.8, 12.0, 3.8, 5.0, '#d39a56');
    ell(g, 10.4, 9.6, 1.8, 2.2, '#e5b572');
    rect(g, 7, 17, 2, 5, '#a36a37');
    // 小芽
    rect(g, 13, 3, 2, 3, OUT);
    rect(g, 14, 3, 2, 2, '#4ea640');
    rect(g, 16, 2, 3, 2, OUT);
    rect(g, 16, 2, 2, 1, '#86d160');

    // 表情：越虚弱越担心
    if (frame === 2) {
      rect(g, 9, 14, 4, 4, '#fff8dc');
      rect(g, 17, 14, 4, 4, '#fff8dc');
      rect(g, 11, 16, 2, 2, '#2b1b10');
      rect(g, 18, 16, 2, 2, '#2b1b10');
      rect(g, 8, 13, 5, 1, '#472a16');
      rect(g, 17, 13, 5, 1, '#472a16');
      rect(g, 10, 12, 3, 1, '#472a16');
      rect(g, 17, 12, 3, 1, '#472a16');
      // 张开的嘴
      rect(g, 12, 21, 5, 3, '#472a16');
      rect(g, 13, 22, 3, 1, '#30180d');
    } else {
      rect(g, 10, 15, 4, 4, '#fff8dc');
      rect(g, 17, 15, 4, 4, '#fff8dc');
      rect(g, 12, 16, 2, 2, '#2b1b10');
      rect(g, 18, 16, 2, 2, '#2b1b10');
      rect(g, 10, 14, 4, 1, '#472a16');
      rect(g, 17, 14, 4, 1, '#472a16');
      if (frame === 1) {
        rect(g, 9, 13, 3, 1, '#472a16');
        rect(g, 18, 13, 3, 1, '#472a16');
        rect(g, 13, 21, 3, 1, '#472a16');
        rect(g, 12, 22, 2, 1, '#472a16');
        rect(g, 15, 22, 2, 1, '#472a16');
      } else {
        rect(g, 13, 22, 3, 1, '#472a16');
        rect(g, 12, 21, 2, 1, '#472a16');
        rect(g, 15, 21, 2, 1, '#472a16');
      }
    }

    // 裂缝
    if (frame >= 1) {
      line(g, 21, 9, 19, 13, '#5e391f', 1);
      line(g, 19, 13, 21, 16, '#5e391f', 1);
      rect(g, 20, 10, 1, 1, '#7f502d');
    }
    if (frame === 2) {
      line(g, 7, 12, 9, 16, '#5e391f', 1);
      line(g, 9, 16, 7, 19, '#5e391f', 1);
      line(g, 9, 16, 11, 18, '#5e391f', 1);
      rect(g, 14, 6, 2, 2, '#5e391f');
      rect(g, 16, 8, 1, 2, '#5e391f');
      rect(g, 18, 25, 3, 1, '#6a421f');
    }
  }

  function drawCherry(g, frame) {
    const OUT = '#4c1320';
    // 梗
    line(g, 10, 17, 14, 7, '#234a25', 1);
    line(g, 11, 17, 14, 7, '#5b9e3d', 1);
    line(g, 19, 13, 15, 7, '#234a25', 1);
    line(g, 19, 13, 15, 7, '#5b9e3d', 1);
    // 叶子
    ell(g, 17, 6, 3.4, 1.8, OUT);
    ell(g, 17, 6, 2.6, 1.1, '#5ab948');
    rect(g, 16, 5, 3, 1, '#93df68');
    // 右樱桃
    ellO(g, 18.5, 14.5, 5.8, 6.0, OUT, '#dd3c42', 1.1);
    ell(g, 19.9, 17.2, 3.6, 3.3, '#a1222d');
    rect(g, 16, 10, 2, 2, '#ff8376');
    rect(g, 15, 12, 1, 2, '#ff8376');
    // 左樱桃
    ellO(g, 9.5, 21.0, 6.4, 6.6, OUT, '#e04545', 1.1);
    ell(g, 11.1, 24.0, 4.0, 3.5, '#a82331');
    rect(g, 6, 16, 2, 2, '#ff8a7e');
    rect(g, 5, 18, 1, 2, '#ff8a7e');

    // 生气的眼睛
    rect(g, 7, 19, 4, 4, '#ffeace');
    rect(g, 16, 12, 4, 4, '#ffeace');
    rect(g, 9, 21, 2, 2, '#2b1417');
    rect(g, 18, 14, 2, 2, '#2b1417');
    line(g, 6, 18, 10, 19, OUT, 1);
    line(g, 15, 11, 19, 12, OUT, 1);
    // 咬牙的嘴
    rect(g, 8, 24, 4, 2, '#51141d');
    rect(g, 9, 24, 1, 1, '#ffeace');
    rect(g, 11, 24, 1, 1, '#ffeace');
    rect(g, 17, 17, 4, 2, '#51141d');
    rect(g, 18, 17, 1, 1, '#ffeace');
    rect(g, 20, 17, 1, 1, '#ffeace');

    // 引线的火星
    if (frame === 0) {
      rect(g, 22, 2, 2, 2, '#ffd449');
      rect(g, 24, 1, 1, 1, '#fff6b0');
      rect(g, 23, 0, 1, 1, '#ff9b2d');
    } else {
      rect(g, 23, 1, 2, 2, '#fff1a0');
      rect(g, 25, 3, 1, 1, '#ff9b2d');
      rect(g, 21, 0, 1, 1, '#ffd449');
    }
  }

  // ---------------------------------------------------------------------------
  // 二期植物：土豆地雷 / 玉米投手 / 火爆辣椒 / 地刺 / 磁力菇
  // ---------------------------------------------------------------------------
  function drawPotatoMine(g, frame) {
    const OUT = '#452a17';
    ell(g, 14, 29.6, 11, 3.4, OUT);
    ell(g, 14, 29.1, 10, 2.6, '#8b5c36');
    rect(g, 6, 28, 5, 1, '#b98952');
    rect(g, 17, 30, 6, 1, '#6b4528');
    if (frame === 0) {
      rect(g, 13, 23, 2, 6, '#2f6f35');
      rect(g, 14, 24, 2, 5, '#5aaa4b');
      ell(g, 10, 22, 3.5, 2, OUT);
      ell(g, 10, 22, 2.7, 1.3, '#6fbd58');
      rect(g, 8, 21, 2, 1, '#a8e47f');
      ell(g, 18, 20, 3.2, 1.8, OUT);
      ell(g, 18, 20, 2.4, 1.2, '#62ad50');
      ellO(g, 14, 25.6, 6, 3.5, OUT, '#c2884b', 0.8);
      rect(g, 11, 25, 2, 1, '#38210e');
      rect(g, 16, 25, 2, 1, '#38210e');
      rect(g, 13, 27, 3, 1, '#7f4b25');
    } else {
      const flash = frame === 2;
      ellO(g, 14, 19.5, 7.8, 9.5, OUT, '#c68a4b', 1.1);
      ell(g, 15.4, 23, 5.6, 5.2, '#9d6938');
      ell(g, 11.2, 14.8, 2.6, 3.2, '#dfad6e');
      rect(g, 8, 18, 2, 1, '#e5b478');
      rect(g, 9, 18, 4, 4, '#fff3d6');
      rect(g, 17, 18, 4, 4, '#fff3d6');
      rect(g, 11, 20, 2, 2, '#34200f');
      rect(g, 18, 20, 2, 2, '#34200f');
      line(g, 8, 17, 12, 18, OUT, 1);
      line(g, 16, 18, 20, 17, OUT, 1);
      rect(g, 12, 23, 5, 2, '#492716');
      rect(g, 13, 23, 1, 1, '#ffe9b3');
      rect(g, 15, 23, 1, 1, '#ffe9b3');
      rect(g, 13, 8, 3, 5, OUT);
      rect(g, 14, 9, 1, 4, '#7c4f2e');
      rect(g, 12, 5, 5, 4, OUT);
      rect(g, 13, 6, 3, 2, flash ? '#fff1a1' : '#b92e36');
      if (flash) {
        rect(g, 10, 3, 9, 1, 'rgba(255,140,90,.65)');
        rect(g, 8, 6, 1, 3, 'rgba(255,140,90,.65)');
        rect(g, 20, 6, 1, 3, 'rgba(255,140,90,.65)');
      }
    }
  }

  function drawKernelPult(g, frame) {
    const OUT = '#214b2d';
    ell(g, 8, 25, 5.5, 2.7, OUT);
    ell(g, 8, 25, 4.5, 1.8, '#52ab43');
    rect(g, 5, 24, 5, 1, '#8ed86a');
    ell(g, 20, 25, 5, 2.6, OUT);
    ell(g, 20, 25, 4.2, 1.8, '#469b3e');
    rect(g, 19, 24, 4, 1, '#7ed05c');
    rect(g, 13, 16, 4, 15, OUT);
    rect(g, 14, 17, 2, 13, '#55ad46');
    rect(g, 14, 18, 1, 10, '#8ad36a');
    rect(g, 16, 15, 6, 3, OUT);
    rect(g, 17, 16, 5, 1, '#6eb857');
    const tilt = frame === 1 ? 1 : 0;
    ellO(g, 11, 13, 7, 4, OUT, '#bd8642', 1);
    ell(g, 11, 14, 5.2, 1.7, '#8e5d2d');
    rect(g, 7, 12, 8, 1, '#e5b76c');
    rect(g, 6, 11, 2, 5, OUT);
    rect(g, 16, 11, 2, 5, OUT);
    const cx = 10 + tilt, cy = 8 - tilt;
    ellO(g, cx, cy, 3.7, 6, OUT, '#f0ba3f', 0.9);
    rect(g, cx - 2, cy - 4, 2, 2, '#ffe474');
    rect(g, cx + 1, cy - 3, 2, 2, '#ffd65d');
    rect(g, cx - 1, cy - 1, 2, 2, '#ffe474');
    rect(g, cx + 1, cy + 1, 2, 2, '#e5a733');
    rect(g, cx - 2, cy + 2, 2, 2, '#ffd65d');
    rect(g, cx - 4, cy + 2, 2, 4, '#4e9c41');
    rect(g, cx + 3, cy + 3, 2, 3, '#397f38');
    rect(g, 14, 10, 3, 2, OUT);
    rect(g, 15, 11, 2, 1, frame === 1 ? '#fff3a4' : '#ffe88a');
    rect(g, 9, 13, 1, 1, '#2c1d0f');
    rect(g, 13, 13, 1, 1, '#2c1d0f');
    rect(g, 10, 14, 2, 1, '#7a4c25');
    if (frame === 1) {
      rect(g, cx + 6, cy - 2, 2, 2, '#ffe58a');
      rect(g, cx + 9, cy + 1, 1, 1, '#ffe58a');
    }
  }

  function drawJalapeno(g, frame) {
    const OUT = '#4b1420';
    const heat = frame === 1;
    line(g, 15, 7, 18, 3, OUT, 3);
    line(g, 15, 7, 18, 3, '#3e873d', 1);
    ell(g, 19, 3, 3.3, 1.6, OUT);
    ell(g, 19, 3, 2.5, 1.0, '#6dbb52');
    ellO(g, 16, 15, 5.8, 9.2, OUT, heat ? '#f14c36' : '#dc3a3a', 1.1);
    ell(g, 14.4, 12.3, 2.3, 4.5, heat ? '#ffb265' : '#ff7a60');
    ell(g, 18.7, 19, 2.8, 4, '#a6232e');
    ellO(g, 11, 23.5, 5.2, 5.1, OUT, heat ? '#ef4a36' : '#d5383b', 1.0);
    ell(g, 8, 26, 3, 2.5, '#b1262e');
    ell(g, 5.5, 27.2, 2.1, 1.6, OUT);
    rect(g, 4, 27, 2, 1, heat ? '#ffb265' : '#e24940');
    rect(g, 12, 16, 4, 4, '#ffeace');
    rect(g, 18, 16, 4, 4, '#ffeace');
    rect(g, 14, 18, 2, 2, '#2a1416');
    rect(g, 19, 18, 2, 2, '#2a1416');
    line(g, 11, 15, 16, 16, OUT, 1);
    line(g, 18, 16, 22, 15, OUT, 1);
    rect(g, 13, 21, 6, 2, '#51141d');
    rect(g, 14, 21, 1, 1, '#ffeace');
    rect(g, 16, 21, 1, 1, '#ffeace');
    rect(g, 18, 21, 1, 1, '#ffeace');
    if (heat) {
      rect(g, 15, 0, 1, 4, '#ffd24a');
      rect(g, 13, 2, 2, 3, '#ff9a2e');
      rect(g, 17, 1, 2, 3, '#ffb336');
      rect(g, 22, 8, 1, 1, '#ffd24a');
      rect(g, 7, 11, 1, 1, '#ffd24a');
    }
  }

  function drawSpikeweed(g, frame) {
    const OUT = '#26451f';
    ell(g, 14, 11.5, 12.5, 2.7, OUT);
    ell(g, 14, 11.3, 11.5, 2.0, '#5b983b');
    rect(g, 6, 10, 8, 1, '#87c15a');
    ell(g, 4, 9, 3.5, 1.8, OUT);
    ell(g, 4, 9, 2.7, 1.1, '#4f923d');
    ell(g, 24, 9, 3.5, 1.8, OUT);
    ell(g, 24, 9, 2.7, 1.1, '#4f923d');
    const xs = [7, 12.5, 18, 22.5];
    for (let i = 0; i < xs.length; i++) {
      const h = frame === 1 ? (i % 2 ? 8 : 9) : (i % 2 ? 4 : 5);
      const x = Math.round(xs[i]);
      for (let r = 0; r < h; r++) {
        const w = r >= h - 1 ? 1 : (r >= h - 3 ? 3 : 5);
        rect(g, x - Math.floor(w / 2), 11 - h + r, w, 1, OUT);
        if (w > 1) rect(g, x - Math.floor(w / 2) + 1, 11 - h + r, w - 2, 1, r % 3 === 0 ? '#f2fae9' : '#c9d7c2');
      }
    }
  }

  function drawMagnetShroom(g, frame) {
    const OUT = '#2d253a';
    ell(g, 14, 24, 4.6, 6.5, OUT);
    ell(g, 14, 24, 3.6, 5.6, '#e5cba2');
    ell(g, 13, 22, 1.5, 2.4, '#f6dfb9');
    rect(g, 12, 23, 1, 2, '#30231a');
    rect(g, 16, 23, 1, 2, '#30231a');
    rect(g, 13, 27, 3, 1, '#7d5a3b');
    rect(g, 10, 26, 2, 1, '#e8a587');
    rect(g, 17, 26, 2, 1, '#e8a587');
    ellO(g, 14, 16, 10, 6.2, OUT, '#8f57c4', 1.1);
    ell(g, 16.5, 18.5, 6.3, 2.8, '#6d3b9d');
    ell(g, 11.4, 14.2, 4, 2.3, '#b682de');
    rect(g, 7, 15, 3, 2, '#e8d8fb');
    rect(g, 18, 14, 2, 2, '#c7d6f6');
    rect(g, 20, 17, 2, 1, '#d9c5f3');
    rect(g, 11, 18, 2, 1, '#cbb1ed');
    rect(g, 9, 3, 3, 10, OUT);
    rect(g, 18, 3, 3, 10, OUT);
    rect(g, 9, 10, 12, 4, OUT);
    rect(g, 10, 4, 1, 6, '#d5dde1');
    rect(g, 19, 4, 1, 6, '#d5dde1');
    rect(g, 11, 11, 8, 1, '#aebbc2');
    rect(g, 11, 12, 8, 1, '#7e8c96');
    rect(g, 9, 2, 3, 2, '#e05757');
    rect(g, 10, 2, 1, 1, '#ff9999');
    rect(g, 18, 2, 3, 2, '#5b9fe6');
    rect(g, 19, 2, 1, 1, '#a4d0ff');
    if (frame === 1) {
      rect(g, 4, 6, 2, 2, '#fff0a0');
      rect(g, 24, 8, 2, 2, '#fff0a0');
      rect(g, 6, 1, 1, 1, '#ffffff');
      rect(g, 24, 1, 1, 1, '#ffffff');
    }
  }

  const plantMakers = {
    sunflower: (frame) => art(28, 32, (g) => drawSunflower(g, frame)),
    peashooter: (frame) => art(28, 32, (g) => drawShooter(g, frame, 'peashooter')),
    wallnut: (frame) => art(28, 32, (g) => drawWallnut(g, frame)),
    snowpea: (frame) => art(28, 32, (g) => drawShooter(g, frame, 'snow')),
    repeater: (frame) => art(28, 32, (g) => drawShooter(g, frame, 'repeater')),
    cherry: (frame) => art(28, 32, (g) => drawCherry(g, frame)),
    potatomine: (frame) => art(28, 32, (g) => drawPotatoMine(g, frame)),
    kernelpult: (frame) => art(28, 32, (g) => drawKernelPult(g, frame)),
    jalapeno: (frame) => art(28, 32, (g) => drawJalapeno(g, frame)),
    spikeweed: (frame) => art(28, 14, (g) => drawSpikeweed(g, frame)),
    magnetshroom: (frame) => art(28, 32, (g) => drawMagnetShroom(g, frame))
  };

  function plant(type, frame) {
    const f = frame || 0;
    return cached('plant:' + type + ':' + f, () => plantMakers[type](f));
  }

  // ---------------------------------------------------------------------------
  // 子弹 / 阳光 / 道具
  // ---------------------------------------------------------------------------
  function drawPea(g, snow) {
    const OUT = snow ? '#15516a' : '#1b5229';
    const BASE = snow ? '#7fe4f3' : '#7ede4b';
    const HI = snow ? '#e4fdff' : '#d9ff9e';
    const LO = snow ? '#3eabc6' : '#42ac3c';
    ell(g, 4.5, 4.7, 4.2, 4.3, OUT);
    ell(g, 4.5, 4.6, 3.4, 3.5, BASE);
    ell(g, 5.4, 5.8, 2.3, 2.0, LO);
    rect(g, 3, 2, 2, 2, HI);
    rect(g, 2, 4, 1, 1, HI);
    if (snow) {
      rect(g, 6, 2, 1, 1, '#ffffff');
      rect(g, 2, 6, 1, 1, '#ffffff');
    }
  }

  function drawKernel(g) {
    const OUT = '#6c4318';
    ell(g, 4.5, 4.8, 4.0, 4.6, OUT);
    ell(g, 4.5, 4.7, 3.2, 3.8, '#ffd24f');
    ell(g, 5.5, 6.0, 2.0, 2.0, '#e5a336');
    rect(g, 3, 2, 2, 2, '#fff2a2');
    rect(g, 2, 4, 1, 1, '#fff2a2');
    rect(g, 6, 2, 1, 1, '#ffffff');
  }

  function drawButter(g) {
    const OUT = '#6b4e1e';
    rect(g, 0, 1, 12, 8, OUT);
    rect(g, 1, 2, 10, 6, '#ffe37d');
    rect(g, 1, 2, 10, 2, '#fff6bd');
    rect(g, 2, 2, 4, 1, '#ffffff');
    rect(g, 8, 5, 3, 3, '#e9b644');
    rect(g, 3, 5, 1, 1, '#e9b644');
    rect(g, 5, 6, 2, 1, '#e9b644');
  }

  function drawSun(g, mini) {
    const cx = mini ? 6 : 9;
    const cy = mini ? 6 : 9;
    const outer = mini ? 4.1 : 6.4;
    const mid = mini ? 3.0 : 4.9;
    const inner = mini ? 1.7 : 2.8;
    const rayLen = mini ? 5.3 : 7.9;
    const raySize = mini ? 1.2 : 1.8;
    const dirs = [
      [0, -1], [0, 1], [-1, 0], [1, 0],
      [-0.707, -0.707], [0.707, -0.707], [-0.707, 0.707], [0.707, 0.707]
    ];
    for (const d of dirs) {
      const x = cx + d[0] * rayLen;
      const y = cy + d[1] * rayLen;
      ell(g, x, y, raySize + 0.55, raySize + 0.55, '#b86b12');
      ell(g, x, y, raySize, raySize, '#ffb52d');
      rect(g, Math.round(x) - 1, Math.round(y) - 1, 1, 1, '#ffe884');
    }
    ell(g, cx, cy, outer + 0.7, outer + 0.7, '#a85b10');
    ell(g, cx, cy, outer, outer, '#ffc42f');
    ell(g, cx - 0.8, cy - 0.8, mid, mid, '#ffe15a');
    ell(g, cx - 1.5, cy - 1.6, inner, inner, '#fff3a4');
    // 腮红与微笑
    rect(g, cx - (mini ? 2 : 3), cy + 1, 1, 1, '#f09a2c');
    rect(g, cx + (mini ? 1 : 3), cy + 1, 1, 1, '#f09a2c');
    rect(g, cx - 1, cy + 2, 2, 1, '#b96c17');
  }

  function drawShovel(g) {
    const OUT = '#2c2a24';
    // 木柄（斜向）
    line(g, 5, 19, 15, 9, OUT, 3);
    line(g, 5, 19, 15, 9, '#b1763c', 2);
    line(g, 6, 19, 15, 10, '#e2ad66', 1);
    // 握把
    rect(g, 2, 19, 5, 4, OUT);
    rect(g, 3, 20, 3, 2, '#c68a4a');
    rect(g, 3, 20, 2, 1, '#eac07d');
    // 铲头
    ell(g, 17, 8, 6.2, 6.5, OUT);
    ell(g, 17, 8, 5.2, 5.5, '#b8c7c7');
    ell(g, 15.7, 6.5, 2.6, 2.7, '#eef5ee');
    rect(g, 19, 10, 3, 1, '#879a9c');
    rect(g, 18, 12, 2, 1, '#879a9c');
    rect(g, 16, 2, 3, 1, '#eef5ee');
    // 金属铆钉
    rect(g, 14, 10, 1, 1, OUT);
    rect(g, 15, 9, 1, 1, OUT);
  }

  function drawMower(g) {
    const OUT = '#222a29';
    // 推把
    line(g, 8, 11, 3, 3, OUT, 2);
    line(g, 8, 11, 3, 3, '#d0c7ac', 1);
    rect(g, 1, 1, 5, 2, OUT);
    rect(g, 2, 2, 3, 1, '#e1b658');
    // 轮子
    ell(g, 7, 17, 4.6, 4.6, OUT);
    ell(g, 7, 17, 3.2, 3.2, '#4c5650');
    rect(g, 6, 16, 2, 2, '#cdbf9c');
    ell(g, 24, 17, 4.6, 4.6, OUT);
    ell(g, 24, 17, 3.2, 3.2, '#4c5650');
    rect(g, 23, 16, 2, 2, '#cdbf9c');
    // 发动机
    rect(g, 11, 5, 10, 8, OUT);
    rect(g, 12, 6, 8, 6, '#8f9c9e');
    rect(g, 13, 6, 5, 1, '#d3ddda');
    rect(g, 17, 8, 2, 2, '#5d6a6d');
    rect(g, 19, 3, 3, 4, OUT);
    rect(g, 20, 4, 1, 2, '#c5cec9');
    // 红色机身
    rect(g, 6, 10, 22, 8, OUT);
    rect(g, 7, 11, 20, 6, '#d5453f');
    rect(g, 8, 11, 17, 2, '#f06a56');
    rect(g, 8, 15, 18, 2, '#a52d33');
    rect(g, 10, 13, 8, 2, '#f6c854');
    // 车灯与格栅
    rect(g, 25, 11, 3, 4, OUT);
    rect(g, 26, 12, 1, 2, '#ffe26a');
    rect(g, 5, 13, 2, 3, '#596763');
  }

  // ---------------------------------------------------------------------------
  // 僵尸
  // ---------------------------------------------------------------------------
  function drawCone(g, frame) {
    const OUT = '#512c14';
    const bob = (frame === 1) ? 1 : 0;
    const top = bob;
    const baseY = 7 + bob;
    for (let y = top; y <= baseY; y++) {
      const t = (y - top) / Math.max(1, baseY - top);
      const half = Math.round(t * 7);
      rect(g, 15 - half - 1, y, half * 2 + 3, 1, OUT);
      if (half >= 1) {
        const w = half * 2 + 1;
        const x = 15 - half;
        rect(g, x, y, w, 1, '#ed8b24');
        rect(g, x, y, Math.max(1, Math.floor(half * 0.62)), 1, '#ffb33f');
        rect(g, x + w - Math.max(1, Math.floor(half * 0.4)), y, Math.max(1, Math.floor(half * 0.4)), 1, '#bb621c');
        if (y === top + 3 || y === top + 4) rect(g, x, y, w, 1, '#ffd766');
      }
    }
    rect(g, 7, baseY, 17, 2, OUT);
    rect(g, 8, baseY, 15, 1, '#f4a12e');
    rect(g, 10, 1, 1, 2, '#ffe39a');
  }

  function drawBucket(g, frame) {
    const OUT = '#252e30';
    const bob = (frame === 1) ? 1 : 0;
    rect(g, 8, 1 + bob, 16, 8, OUT);
    rect(g, 9, 2 + bob, 14, 6, '#91a5ab');
    rect(g, 9, 2 + bob, 3, 6, '#c7d6d3');
    rect(g, 10, 2 + bob, 1, 5, '#eef5eb');
    rect(g, 19, 2 + bob, 4, 6, '#687c85');
    rect(g, 7, 0 + bob, 18, 3, OUT);
    rect(g, 8, 1 + bob, 16, 1, '#d9e5df');
    rect(g, 8, 7 + bob, 16, 2, OUT);
    rect(g, 9, 7 + bob, 14, 1, '#6f878f');
    // 凹痕与提手
    rect(g, 16, 3 + bob, 1, 3, '#627880');
    rect(g, 17, 5 + bob, 2, 1, '#627880');
    rect(g, 7, 5 + bob, 1, 3, '#4f5f62');
    rect(g, 23, 5 + bob, 1, 3, '#4f5f62');
    rect(g, 13, 2 + bob, 2, 1, '#f6ffef');
  }

  function drawZombieBody(g, frame) {
    const OUT = '#1b2927';
    const SKIN = '#a7c77e';
    const SKIN_HI = '#c8e09c';
    const SKIN_LO = '#7f9f62';
    const COAT = '#5e467c';
    const COAT_HI = '#81659b';
    const COAT_LO = '#3e2e57';
    const PANTS = '#2e4f70';
    const PANTS_HI = '#436c92';
    const SHOE = '#242733';
    const SHOE_HI = '#4d4b5b';
    const bob = frame === 1 ? 1 : 0;
    const attack = frame === 2;

    // 后方手臂（远侧）
    if (attack) {
      rect(g, 1, 15, 11, 6, OUT);
      rect(g, 2, 16, 10, 4, COAT_LO);
      rect(g, 1, 15, 4, 5, OUT);
      rect(g, 2, 16, 2, 3, SKIN_LO);
    } else {
      rect(g, 2, 15 + bob, 10, 6, OUT);
      rect(g, 3, 16 + bob, 9, 4, COAT_LO);
      rect(g, 0, 16 + bob, 5, 5, OUT);
      rect(g, 1, 17 + bob, 3, 3, SKIN_LO);
      rect(g, 1, 17 + bob, 2, 1, SKIN);
    }

    // 腿与脚
    if (frame === 1) {
      // 双腿交错经过
      rect(g, 12, 23, 5, 9, OUT);
      rect(g, 13, 24, 3, 7, PANTS);
      rect(g, 13, 24, 1, 5, PANTS_HI);
      rect(g, 9, 30, 8, 3, OUT);
      rect(g, 10, 31, 6, 1, SHOE);
      rect(g, 10, 31, 2, 1, SHOE_HI);
      rect(g, 17, 23, 5, 7, OUT);
      rect(g, 18, 24, 3, 5, PANTS);
      rect(g, 18, 24, 1, 4, PANTS_HI);
      rect(g, 17, 28, 7, 3, OUT);
      rect(g, 18, 29, 5, 1, SHOE);
      rect(g, 18, 29, 2, 1, SHOE_HI);
    } else {
      // 迈步
      rect(g, 10, 23, 5, 8, OUT);
      rect(g, 11, 24, 3, 6, PANTS);
      rect(g, 11, 24, 1, 5, PANTS_HI);
      rect(g, 7, 29, 8, 4, OUT);
      rect(g, 8, 31, 6, 1, SHOE);
      rect(g, 8, 31, 2, 1, SHOE_HI);
      rect(g, 17, 23, 5, 8, OUT);
      rect(g, 18, 24, 3, 6, PANTS);
      rect(g, 18, 24, 1, 5, '#385a7e');
      rect(g, 17, 29, 8, 4, OUT);
      rect(g, 18, 31, 6, 1, SHOE);
      rect(g, 18, 31, 2, 1, SHOE_HI);
    }

    // 外套
    rect(g, 8, 14 + bob, 14, 12, OUT);
    rect(g, 9, 15 + bob, 12, 10, COAT);
    rect(g, 9, 15 + bob, 2, 9, COAT_HI);
    rect(g, 18, 18 + bob, 3, 7, COAT_LO);
    // 衬衫与红领带
    rect(g, 12, 15 + bob, 5, 3, OUT);
    rect(g, 13, 15 + bob, 3, 3, '#e9e0c8');
    rect(g, 14, 16 + bob, 1, 5, '#b83a42');
    rect(g, 14, 16 + bob, 1, 1, '#e26a5a');
    // 下摆的破布
    rect(g, 8, 24 + bob, 3, 3, OUT);
    rect(g, 9, 25 + bob, 2, 2, '#745453');
    rect(g, 14, 24 + bob, 4, 3, OUT);
    rect(g, 15, 25 + bob, 2, 2, '#745453');
    rect(g, 19, 24 + bob, 2, 2, OUT);
    // 口袋与补丁
    rect(g, 17, 20 + bob, 2, 3, OUT);
    rect(g, 17, 21 + bob, 1, 1, COAT_HI);
    rect(g, 11, 21 + bob, 1, 1, COAT_LO);

    // 头
    const hy = 9 + bob;
    // 耳朵
    ell(g, 8, hy + 1, 2.3, 2.8, OUT);
    ell(g, 8, hy + 1, 1.4, 1.9, SKIN_LO);
    // 头形
    ell(g, 15, hy, 7.2, 6.5, OUT);
    ell(g, 15, hy, 6.2, 5.6, SKIN);
    ell(g, 15, hy + 3.0, 4.7, 2.6, SKIN_LO);
    ell(g, 12.1, hy - 3.0, 2.8, 1.8, SKIN_HI);
    // 头发
    rect(g, 17, hy - 6, 4, 2, OUT);
    rect(g, 20, hy - 4, 2, 3, OUT);
    rect(g, 18, hy - 5, 2, 1, '#4e3565');
    rect(g, 16, hy - 6, 2, 1, '#4e3565');
    // 伤疤 / 缝线
    rect(g, 13, hy - 4, 2, 1, SKIN_LO);
    rect(g, 14, hy - 5, 1, 1, SKIN_LO);
    // 眼窝与红瞳
    rect(g, 10, hy - 2, 4, 4, OUT);
    rect(g, 11, hy - 1, 2, 2, '#f7f3d7');
    rect(g, 11, hy - 1, 1, 1, '#a5292d');
    rect(g, 16, hy - 2, 4, 4, OUT);
    rect(g, 17, hy - 1, 2, 2, '#f7f3d7');
    rect(g, 17, hy - 1, 1, 1, '#a5292d');
    rect(g, 11, hy + 2, 3, 1, SKIN_LO);
    rect(g, 17, hy + 2, 3, 1, SKIN_LO);
    // 鼻子
    rect(g, 14, hy + 1, 2, 2, '#6f8e58');
    // 嘴
    if (attack) {
      rect(g, 11, hy + 3, 7, 4, OUT);
      rect(g, 12, hy + 4, 5, 2, '#51262c');
      rect(g, 12, hy + 4, 1, 2, '#f2e8c6');
      rect(g, 15, hy + 4, 1, 2, '#f2e8c6');
      rect(g, 14, hy + 5, 1, 1, '#f2e8c6');
    } else {
      rect(g, 11, hy + 3, 7, 2, OUT);
      rect(g, 12, hy + 3, 5, 1, '#e0e0b9');
      rect(g, 13, hy + 3, 1, 1, '#3d2a27');
      rect(g, 16, hy + 3, 1, 1, '#3d2a27');
    }

    // 前方手臂（近侧）
    if (attack) {
      rect(g, 0, 17, 11, 6, OUT);
      rect(g, 1, 18, 10, 4, COAT);
      rect(g, 1, 18, 7, 1, COAT_HI);
      rect(g, 0, 17, 4, 5, OUT);
      rect(g, 1, 18, 3, 3, SKIN);
      rect(g, 1, 18, 2, 1, SKIN_HI);
    } else {
      const ay = 20 + bob;
      rect(g, 2, ay, 11, 5, OUT);
      rect(g, 3, ay + 1, 10, 3, COAT);
      rect(g, 3, ay + 1, 8, 1, COAT_HI);
      rect(g, 0, ay, 5, 5, OUT);
      rect(g, 1, ay + 1, 3, 3, SKIN);
      rect(g, 1, ay + 1, 2, 1, SKIN_HI);
    }
  }

  function drawFlag(g, frame) {
    const OUT = '#1b2927';
    const px0 = 34;
    const wob = frame === 1 ? 1 : 0;
    // 旗杆
    rect(g, px0, 2, 3, 29, OUT);
    rect(g, px0 + 1, 3, 1, 26, '#b17a45');
    rect(g, px0, 1, 4, 2, '#e4b34c');
    // 旗面（逐行宽度形成燕尾）
    const widths = [9, 10, 11, 11, 10, 8, 5, 2];
    for (let i = 0; i < widths.length; i++) {
      const y = 4 + i + wob;
      const w = widths[i] + (frame ? (i > 3 ? 1 : 0) : 0);
      rect(g, px0 + 2, y, w + 2, 1, OUT);
      rect(g, px0 + 3, y, w, 1, '#d8453f');
      if (i === 0) rect(g, px0 + 3, y, w - 1, 1, '#f5735f');
      if (i >= 4) rect(g, px0 + 3 + w - 2, y, 2, 1, '#a92d38');
    }
    // 黄色小徽记
    rect(g, px0 + 6, 7 + wob, 1, 4, '#ffe16a');
    rect(g, px0 + 5, 8 + wob, 3, 1, '#ffe16a');
    rect(g, px0 + 7, 10 + wob, 1, 1, '#ffe16a');
  }

  function drawBoss(g, frame) {
    const OUT = '#191c29';
    const SKIN = '#9bc27a';
    const SKIN_HI = '#c3df9a';
    const SKIN_LO = '#708f5a';
    const ARMOR = '#4e386f';
    const ARMOR_HI = '#8061a0';
    const ARMOR_LO = '#302346';
    const GOLD = '#e9b744';
    const GOLD_HI = '#ffe780';
    const GOLD_LO = '#9e6e21';
    const STEEL = '#9badb5';
    const STEEL_HI = '#e1eceb';
    const STEEL_LO = '#5c6e77';
    const by = frame === 1 ? 1 : 0;
    const attack = frame === 2;
    const cx = attack ? 8 : 5;

    // 身后斜握的巨型狼牙棒
    line(g, 8, 35, cx, 15, OUT, 4);
    line(g, 8, 35, cx, 15, '#926743', 2);
    line(g, 7, 34, cx - 1, 17, '#c69661', 1);
    ell(g, cx, 10, 4.6, 7, OUT);
    ell(g, cx, 10, 3.5, 5.8, STEEL);
    ell(g, cx - 1, 8.4, 1.5, 2.6, STEEL_HI);
    rect(g, cx - 4, 10, 2, 1, STEEL_LO);
    rect(g, cx + 2, 12, 2, 1, STEEL_LO);
    rect(g, cx - 6, 5, 2, 2, STEEL_HI);
    rect(g, cx + 4, 7, 2, 2, STEEL);
    rect(g, cx - 1, 1, 2, 3, STEEL_HI);
    rect(g, cx - 6, 11, 2, 2, STEEL);
    rect(g, cx + 4, 13, 2, 2, STEEL_LO);

    // 粗壮的双腿和钢靴
    rect(g, 10, 32, 9, 13, OUT);
    rect(g, 11, 32, 7, 10, '#283d5c');
    rect(g, 11, 33, 2, 8, '#3e5d83');
    rect(g, 23, 32, 9, 13, OUT);
    rect(g, 24, 32, 7, 10, '#253854');
    rect(g, 24, 33, 2, 7, '#365479');
    rect(g, 6, 41, 15, 5, OUT);
    rect(g, 8, 41, 11, 2, STEEL);
    rect(g, 8, 41, 7, 1, STEEL_HI);
    rect(g, 21, 41, 15, 5, OUT);
    rect(g, 23, 41, 11, 2, STEEL);
    rect(g, 23, 41, 7, 1, STEEL_HI);

    // 庞大的铠甲躯干
    rect(g, 8, 20 + by, 26, 16, OUT);
    rect(g, 9, 21 + by, 24, 14, ARMOR);
    rect(g, 10, 22 + by, 3, 11, ARMOR_HI);
    rect(g, 29, 27 + by, 4, 8, ARMOR_LO);
    rect(g, 20, 22 + by, 12, 2, ARMOR_HI);
    // 金色胸甲徽记（小王冠）
    rect(g, 18, 23 + by, 6, 8, OUT);
    rect(g, 19, 24 + by, 4, 6, GOLD);
    rect(g, 20, 23 + by, 2, 2, GOLD_HI);
    rect(g, 18, 26 + by, 1, 2, GOLD_HI);
    rect(g, 23, 26 + by, 1, 2, GOLD_HI);
    rect(g, 20, 26 + by, 1, 1, '#6b1d35');
    rect(g, 22, 26 + by, 1, 1, '#6b1d35');
    // 腰带
    rect(g, 8, 33 + by, 26, 4, OUT);
    rect(g, 9, 34 + by, 24, 2, GOLD_LO);
    rect(g, 19, 33 + by, 4, 4, GOLD);
    rect(g, 20, 34 + by, 2, 2, GOLD_HI);

    // 肩甲
    ellO(g, 9, 21 + by, 5.4, 4.2, OUT, ARMOR_HI, 1.0);
    ell(g, 8, 20 + by, 2.3, 1.2, '#a587c3');
    ell(g, 32, 21 + by, 5.4, 4.2, OUT, ARMOR, 1.0);
    ell(g, 31, 20 + by, 2.3, 1.2, ARMOR_HI);
    rect(g, 7, 22 + by, 3, 2, GOLD);
    rect(g, 31, 22 + by, 3, 2, GOLD_LO);

    // 头颅
    const hy = 14 + by;
    ell(g, 21, hy, 9.1, 8.4, OUT);
    ell(g, 21, hy, 8.0, 7.3, SKIN);
    ell(g, 22, hy + 3.8, 6.2, 3.3, SKIN_LO);
    ell(g, 17.5, hy - 3.6, 3.3, 2.2, SKIN_HI);
    // 耳朵与头发
    ellO(g, 12, hy + 1, 1.7, 2.5, OUT, SKIN_LO, 1);
    rect(g, 25, hy - 7, 5, 3, OUT);
    rect(g, 29, hy - 4, 2, 4, OUT);
    rect(g, 26, hy - 6, 3, 1, '#3b3354');
    // 伤痕、红眼
    rect(g, 18, hy - 5, 3, 1, SKIN_LO);
    rect(g, 19, hy - 6, 1, 1, SKIN_LO);
    rect(g, 14, hy - 2, 5, 4, OUT);
    rect(g, 15, hy - 1, 3, 2, '#fff5d9');
    rect(g, 15, hy - 1, 2, 2, '#bd2a2d');
    rect(g, 23, hy - 2, 5, 4, OUT);
    rect(g, 24, hy - 1, 3, 2, '#fff5d9');
    rect(g, 24, hy - 1, 2, 2, '#bd2a2d');
    line(g, 14, hy - 4, 19, hy - 3, OUT, 1);
    line(g, 23, hy - 3, 28, hy - 4, OUT, 1);
    rect(g, 20, hy + 1, 2, 2, '#607b4f');
    // 血盆大口
    rect(g, 15, hy + 4, 12, 4, OUT);
    rect(g, 16, hy + 5, 10, 2, attack ? '#5a1e2b' : '#4a1e26');
    rect(g, 16, hy + 5, 2, 2, '#f5eccb');
    rect(g, 20, hy + 5, 2, 2, '#f5eccb');
    rect(g, 24, hy + 5, 2, 2, '#f5eccb');

    // 金色王冠
    rect(g, 12, 6 + by, 18, 4, OUT);
    rect(g, 13, 7 + by, 16, 2, GOLD);
    rect(g, 13, 4 + by, 4, 4, OUT);
    rect(g, 14, 2 + by, 2, 4, GOLD);
    rect(g, 19, 2 + by, 4, 5, OUT);
    rect(g, 20, 0 + by, 2, 5, GOLD);
    rect(g, 20, 0 + by, 1, 2, GOLD_HI);
    rect(g, 26, 4 + by, 4, 4, OUT);
    rect(g, 27, 3 + by, 2, 4, GOLD);
    rect(g, 14, 6 + by, 14, 1, GOLD_HI);
    rect(g, 12, 8 + by, 3, 2, GOLD_LO);
    rect(g, 27, 8 + by, 3, 2, GOLD_LO);
    rect(g, 21, 8 + by, 2, 1, '#e45367');

    // 近侧手臂：普通帧垂在身侧，攻击帧抡起
    if (attack) {
      rect(g, 1, 23 + by, 14, 8, OUT);
      rect(g, 2, 24 + by, 13, 6, ARMOR);
      rect(g, 2, 24 + by, 11, 2, ARMOR_HI);
      rect(g, 0, 23 + by, 6, 8, OUT);
      rect(g, 1, 24 + by, 4, 6, SKIN);
      rect(g, 1, 24 + by, 3, 2, SKIN_HI);
    } else {
      rect(g, 2, 28 + by, 12, 7, OUT);
      rect(g, 3, 29 + by, 11, 5, ARMOR);
      rect(g, 3, 29 + by, 9, 1, ARMOR_HI);
      rect(g, 0, 29 + by, 5, 6, OUT);
      rect(g, 1, 30 + by, 3, 4, SKIN);
      rect(g, 1, 30 + by, 2, 1, SKIN_HI);
    }
  }

  function zombie(type, frame) {
    const f = frame || 0;
    const isFlag = type === 'flag';
    return cached('zombie:' + type + ':' + f, () => {
      if (type === 'boss') {
        return art(40, 46, (g) => drawBoss(g, f));
      }
      if (!isFlag) {
        return art(28, 34, (g) => {
          drawZombieBody(g, f);
          if (type === 'cone') drawCone(g, f);
          if (type === 'bucket') drawBucket(g, f);
        });
      }
      return art(50, 34, (g) => {
        drawFlag(g, f);
        g.save();
        g.translate(10, 0);
        drawZombieBody(g, f);
        g.restore();
      }, 25);
    });
  }

  // ---------------------------------------------------------------------------
  // 公共接口
  // ---------------------------------------------------------------------------
  function whiteOf(sp) {
    if (whiteCache.has(sp)) return whiteCache.get(sp);
    const c = document.createElement('canvas');
    c.width = sp.w;
    c.height = sp.h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(sp.canvas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fffbe7';
    g.fillRect(0, 0, sp.w, sp.h);
    const out = { canvas: c, w: sp.w, h: sp.h, anchorX: sp.anchorX };
    whiteCache.set(sp, out);
    return out;
  }

  /**
   * 把精灵的底部中心对齐到 (x, baselineY)。
   * @param {CanvasRenderingContext2D} ctx
   * @param {{canvas:HTMLCanvasElement,w:number,h:number,anchorX:number}} sp
   * @param {number} x
   * @param {number} baselineY
   * @param {number} [scale=3]
   * @param {{alpha?:number, flash?:boolean, flip?:boolean}} [opts]
   */
  function draw(ctx, sp, x, baselineY, scale, opts) {
    const sc = scale || SCALE;
    const o = opts || {};
    const src = o.flash ? whiteOf(sp) : sp;
    const w = sp.w * sc;
    const h = sp.h * sc;
    const dx = Math.round(x - sp.anchorX * sc);
    const dy = Math.round(baselineY - h);
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    if (o.flip) {
      ctx.translate(dx + w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src.canvas, 0, dy, w, h);
    } else {
      ctx.drawImage(src.canvas, dx, dy, w, h);
    }
    ctx.restore();
  }

  global.PVZSprites = {
    SCALE,
    plant,
    zombie,
    pea: () => cached('pea', () => art(9, 9, (g) => drawPea(g, false))),
    snowPea: () => cached('snowPea', () => art(9, 9, (g) => drawPea(g, true))),
    kernel: () => cached('kernel', () => art(9, 9, drawKernel)),
    butter: () => cached('butter', () => art(12, 8, drawButter)),
    sun: () => cached('sun', () => art(18, 18, (g) => drawSun(g, false))),
    miniSun: () => cached('miniSun', () => art(12, 12, (g) => drawSun(g, true))),
    shovel: () => cached('shovel', () => art(24, 24, drawShovel)),
    mower: () => cached('mower', () => art(30, 22, drawMower)),
    draw,
    whiteOf
  };
})(window);
