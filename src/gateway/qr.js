/**
 * src/gateway/qr.js — 零依赖纯 JS ISO/IEC 18004 QR Code 矩阵与 SVG Path 生成器（Byte 模式，ECC-L，Version 1–10）。
 *
 * 用于在 dsh-muninn「网关」前端内联渲染微信扫码二维码，零外部包、零外部 CDN。
 */

// Version 1–10 (ECC-L): [totalDataBytes, ecBytesPerBlock, numBlocks, alignmentCenters]
const VERSIONS = [
  null,
  [19, 7, 1, []],
  [34, 10, 1, [6, 18]],
  [55, 15, 1, [6, 22]],
  [80, 20, 1, [6, 26]],
  [108, 26, 1, [6, 30]],
  [136, 18, 2, [6, 34]],
  [156, 20, 2, [6, 22, 38]],
  [194, 24, 2, [6, 24, 42]],
  [232, 30, 2, [6, 26, 46]],
  [274, 18, 4, [6, 28, 50]],
];

// ECC-L + Mask 0 ((r + c) % 2 === 0) 标准 15-bit 格式信息 (0x77C4)
const FORMAT_BITS_L_M0 = 0x77c4;

// Version 7–10 标准 18-bit 版本信息
const VERSION_BITS = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j += 1) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

export function encodeQrMatrix(text) {
  const bytes = Buffer.from(String(text ?? ''), 'utf8');
  let ver = 0;
  for (let v = 1; v < VERSIONS.length; v += 1) {
    const countBits = v <= 9 ? 8 : 16;
    const overheadBits = 4 + countBits;
    const maxBytes = Math.floor((VERSIONS[v][0] * 8 - overheadBits) / 8);
    if (bytes.length <= maxBytes) {
      ver = v;
      break;
    }
  }
  if (!ver) return null;

  const [totalDataBytes, ecLen, numBlocks, align] = VERSIONS[ver];
  const countBits = ver <= 9 ? 8 : 16;

  // 1. 组装比特流（Byte mode 0100 + length + data + terminator + pad bytes）
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (const b of bytes) pushBits(b, 8);
  const capBits = totalDataBytes * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < capBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx += 1;
  }

  const dataBytes = new Uint8Array(totalDataBytes);
  for (let i = 0; i < totalDataBytes; i += 1) {
    let val = 0;
    for (let b = 0; b < 8; b += 1) val = (val << 1) | bits[i * 8 + b];
    dataBytes[i] = val;
  }

  // 2. 分块计算 Reed-Solomon 纠错码并交织
  const shortBlockLen = Math.floor(totalDataBytes / numBlocks);
  const longBlocks = totalDataBytes % numBlocks;
  const shortBlocks = numBlocks - longBlocks;
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b += 1) {
    const len = shortBlockLen + (b >= shortBlocks ? 1 : 0);
    const slice = dataBytes.subarray(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, ecLen));
  }

  const codewords = [];
  const maxDataLen = shortBlockLen + (longBlocks > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) codewords.push(blk[i]);
    }
  }
  for (let i = 0; i < ecLen; i += 1) {
    for (const ec of ecBlocks) codewords.push(ec[i]);
  }

  // 3. 绘制功能图案
  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => new Uint8Array(size));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = dark ? 1 : 0;
    reserved[r][c] = 1;
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns（仅跳过三个定位角，不能跳过 Timing Pattern 上的中心点）
  for (const r0 of align) {
    for (const c0 of align) {
      const inFinder =
        (r0 < 9 && c0 < 9) || (r0 < 9 && c0 >= size - 8) || (r0 >= size - 8 && c0 < 9);
      if (inFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(r0 + dr, c0 + dc, dark);
        }
      }
    }
  }

  // Format info (ECC-L + Mask 0) & Dark module
  setFunc(size - 8, 8, true);
  for (let i = 0; i < 15; i += 1) {
    const bit = ((FORMAT_BITS_L_M0 >> i) & 1) === 1;
    // 左上角（跳过第 6 行与第 6 列的 Timing Pattern）
    if (i < 6) setFunc(i, 8, bit);
    else if (i < 8) setFunc(i + 1, 8, bit);
    else if (i === 8) setFunc(8, 7, bit);
    else setFunc(8, 14 - i, bit);
    // 右上 + 左下
    if (i < 8) setFunc(8, size - 1 - i, bit);
    else setFunc(size - 15 + i, 8, bit);
  }

  // Version info (v >= 7)
  if (VERSION_BITS[ver]) {
    const vbits = VERSION_BITS[ver];
    for (let i = 0; i < 18; i += 1) {
      const bit = ((vbits >> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFunc(r, c, bit);
      setFunc(c, r, bit);
    }
  }

  // 4. 蛇形填充数据位 + Mask 0 ((r + c) % 2 === 0)
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    const upward = ((right + 1) & 2) === 0;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (reserved[r][c]) continue;
        let dark = false;
        if (bitIndex < totalBits) {
          const cw = codewords[bitIndex >> 3];
          dark = ((cw >> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex += 1;
        }
        if ((r + c) % 2 === 0) dark = !dark;
        grid[r][c] = dark ? 1 : 0;
      }
    }
  }

  return { size, grid };
}

/** 生成紧凑 SVG `<path d="...">` 字符串与尺寸，前端直接用 token 颜色渲染（标准 4 模块静区）。 */
export function encodeQrSvgPath(text, quietZone = 4) {
  const mat = encodeQrMatrix(text);
  if (!mat) return null;
  const { size, grid } = mat;
  const parts = [];
  for (let r = 0; r < size; r += 1) {
    const y = r + quietZone;
    for (let c = 0; c < size; c += 1) {
      if (grid[r][c]) {
        parts.push(`M${c + quietZone},${y}h1v1h-1z`);
      }
    }
  }
  return { viewSize: size + quietZone * 2, path: parts.join('') };
}
