/**
 * 二维码编码器
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initQrenc() 里，由 main.js 按原顺序调用）
 */

/* ===== 二维码编码器：字节模式(UTF-8)、版本 1–40、纠错 L/M/Q/H ===== */
export let QRE;
export function initQrenc() {
  QRE = function () {
    const EPB = ["7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30", "10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28", "13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30", "17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30"].map(function (s) {
      return s.split(",").map(Number);
    });
    const NB = ["1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25", "1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49", "1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68", "1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81"].map(function (s) {
      return s.split(",").map(Number);
    });
    const FMT = [1, 0, 3, 2];
    function mul(x, y) {
      let z = 0;
      for (let i = 7; i >= 0; i--) {
        z = z << 1 ^ (z >>> 7) * 0x11D;
        z ^= (y >>> i & 1) * x;
      }
      return z;
    }
    function rsDiv(n) {
      const r = [];
      let i;
      let j;
      let root = 1;
      for (i = 0; i < n; i++) r.push(0);
      r[n - 1] = 1;
      for (i = 0; i < n; i++) {
        for (j = 0; j < n; j++) {
          r[j] = mul(r[j], root);
          if (j + 1 < n) r[j] ^= r[j + 1];
        }
        root = mul(root, 2);
      }
      return r;
    }
    function rsRem(data, div) {
      const r = div.map(function () {
        return 0;
      });
      data.forEach(function (b) {
        const f = b ^ r.shift();
        r.push(0);
        div.forEach(function (c, i) {
          r[i] ^= mul(c, f);
        });
      });
      return r;
    }
    function rawMods(v) {
      let r = (16 * v + 128) * v + 64;
      if (v >= 2) {
        const a = Math.floor(v / 7) + 2;
        r -= (25 * a - 10) * a - 55;
        if (v >= 7) r -= 36;
      }
      return r;
    }
    function dataCw(v, e) {
      return Math.floor(rawMods(v) / 8) - EPB[e][v - 1] * NB[e][v - 1];
    }
    function penalty(m, n) {
      let p = 0;
      let i;
      let j;
      let d;
      let run;
      let prev;
      let c;
      let dark = 0;
      for (i = 0; i < n; i++) for (d = 0; d < 2; d++) {
        run = 1;
        prev = d ? m[0][i] : m[i][0];
        for (j = 1; j < n; j++) {
          c = d ? m[j][i] : m[i][j];
          if (c === prev) run++;else {
            if (run >= 5) p += run - 2;
            run = 1;
            prev = c;
          }
        }
        if (run >= 5) p += run - 2;
      }
      for (i = 0; i < n - 1; i++) for (j = 0; j < n - 1; j++) {
        c = m[i][j];
        if (c === m[i][j + 1] && c === m[i + 1][j] && c === m[i + 1][j + 1]) p += 3;
      }
      const A = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      const B = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function hit(get) {
        let a = true;
        let b = true;
        for (let k = 0; k < 11; k++) {
          const x = get(k);
          if (x !== A[k]) a = false;
          if (x !== B[k]) b = false;
        }
        return a || b ? 1 : 0;
      }
      for (i = 0; i < n; i++) for (j = 0; j <= n - 11; j++) {
        if (hit(function (k) {
          return m[i][j + k];
        })) p += 40;
        if (hit(function (k) {
          return m[j + k][i];
        })) p += 40;
      }
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) dark += m[i][j];
      p += 10 * Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5);
      return p;
    }
    return function (text, ecl) {
      const bytes = Array.from(new TextEncoder().encode(text));
      let v;
      let cap;
      let used;
      for (v = 1;; v++) {
        if (v > 40) throw new Error("too long");
        cap = dataCw(v, ecl) * 8;
        used = 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
        if (used <= cap) break;
      }
      const bits = [];
      function put(val, len) {
        for (let i = len - 1; i >= 0; i--) bits.push(val >>> i & 1);
      }
      put(4, 4);
      put(bytes.length, v <= 9 ? 8 : 16);
      bytes.forEach(function (b) {
        put(b, 8);
      });
      put(0, Math.min(4, cap - bits.length));
      put(0, (8 - bits.length % 8) % 8);
      for (let pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
      const data = [];
      let i;
      for (i = 0; i < bits.length; i += 8) {
        let by = 0;
        for (let k = 0; k < 8; k++) by = by << 1 | bits[i + k];
        data.push(by);
      }
      const nb = NB[ecl][v - 1];
      const el = EPB[ecl][v - 1];
      const raw = Math.floor(rawMods(v) / 8);
      const ns = nb - raw % nb;
      const sl = Math.floor(raw / nb);
      const div = rsDiv(el);
      const blocks = [];
      let off = 0;
      let j;
      for (i = 0; i < nb; i++) {
        const dat = data.slice(off, off + sl - el + (i < ns ? 0 : 1));
        off += dat.length;
        const ecc = rsRem(dat, div);
        if (i < ns) dat.push(0);
        blocks.push(dat.concat(ecc));
      }
      const cw = [];
      for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (b, jj) {
        if (i !== sl - el || jj >= ns) cw.push(b[i]);
      });
      const n = v * 4 + 17;
      const m = [];
      const f = [];
      for (i = 0; i < n; i++) {
        m.push(new Array(n).fill(0));
        f.push(new Array(n).fill(0));
      }
      function setF(x, y, d) {
        if (x >= 0 && y >= 0 && x < n && y < n) {
          m[y][x] = d ? 1 : 0;
          f[y][x] = 1;
        }
      }
      for (i = 0; i < n; i++) {
        setF(6, i, i % 2 === 0);
        setF(i, 6, i % 2 === 0);
      }
      function finder(cx, cy) {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const ds = Math.max(Math.abs(dx), Math.abs(dy));
          setF(cx + dx, cy + dy, ds !== 2 && ds !== 4);
        }
      }
      finder(3, 3);
      finder(n - 4, 3);
      finder(3, n - 4);
      let ap = [];
      if (v > 1) {
        const na = Math.floor(v / 7) + 2;
        const step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2;
        ap = [6];
        for (let q = n - 7; ap.length < na; q -= step) ap.splice(1, 0, q);
      }
      ap.forEach(function (ax, ai) {
        ap.forEach(function (ay, aj) {
          if (ai === 0 && aj === 0 || ai === 0 && aj === ap.length - 1 || ai === ap.length - 1 && aj === 0) return;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        });
      });
      function fmt(mask) {
        const d = FMT[ecl] << 3 | mask;
        let r = d;
        let i2;
        for (i2 = 0; i2 < 10; i2++) r = r << 1 ^ (r >>> 9) * 0x537;
        const b = (d << 10 | r) ^ 0x5412;
        function g(k) {
          return (b >>> k & 1) !== 0;
        }
        for (i2 = 0; i2 <= 5; i2++) setF(8, i2, g(i2));
        setF(8, 7, g(6));
        setF(8, 8, g(7));
        setF(7, 8, g(8));
        for (i2 = 9; i2 < 15; i2++) setF(14 - i2, 8, g(i2));
        for (i2 = 0; i2 < 8; i2++) setF(n - 1 - i2, 8, g(i2));
        for (i2 = 8; i2 < 15; i2++) setF(8, n - 15 + i2, g(i2));
        setF(8, n - 8, true);
      }
      fmt(0);
      if (v >= 7) {
        let r2 = v;
        let i3;
        for (i3 = 0; i3 < 12; i3++) r2 = r2 << 1 ^ (r2 >>> 11) * 0x1F25;
        const vb = v << 12 | r2;
        for (i3 = 0; i3 < 18; i3++) {
          const bt = (vb >>> i3 & 1) !== 0;
          const a = n - 11 + i3 % 3;
          const b2 = Math.floor(i3 / 3);
          setF(a, b2, bt);
          setF(b2, a, bt);
        }
      }
      let bi = 0;
      for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < n; vert++) for (j = 0; j < 2; j++) {
          const x = right - j;
          const y = (right + 1 & 2) === 0 ? n - 1 - vert : vert;
          if (!f[y][x] && bi < cw.length * 8) {
            m[y][x] = cw[bi >>> 3] >>> 7 - (bi & 7) & 1;
            bi++;
          }
        }
      }
      function mask(k) {
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          let inv;
          switch (k) {
            case 0:
              inv = (x + y) % 2 === 0;
              break;
            case 1:
              inv = y % 2 === 0;
              break;
            case 2:
              inv = x % 3 === 0;
              break;
            case 3:
              inv = (x + y) % 3 === 0;
              break;
            case 4:
              inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
              break;
            case 5:
              inv = x * y % 2 + x * y % 3 === 0;
              break;
            case 6:
              inv = (x * y % 2 + x * y % 3) % 2 === 0;
              break;
            default:
              inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
          }
          if (!f[y][x] && inv) m[y][x] ^= 1;
        }
      }
      let best = 0;
      let bp = Infinity;
      for (let k2 = 0; k2 < 8; k2++) {
        mask(k2);
        fmt(k2);
        const pp = penalty(m, n);
        if (pp < bp) {
          bp = pp;
          best = k2;
        }
        mask(k2);
      }
      mask(best);
      fmt(best);
      return {
        n: n,
        m: m,
        v: v
      };
    };
  }();
}
