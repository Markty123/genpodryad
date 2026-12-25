// Salted PBKDF2 SHA-256 and pure-JS fallback hashes (no plaintext password stored).
const PS = '75e7c9b880cc67ec7836602f51cc7c51';
const PH = 'ffd71effde820d2da079aeb0857b4b65c4e03063923d3c49b017d24c006769dc';
const PH2 = 'dcd8fbe8d733e7aced80abd8c01fe15e33a360eb3fb4cd112b15b8b4c94fdad5';

const toHex = (buf: ArrayBuffer): string =>
  [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');

function sha256(str: string): string {
  const rr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const utf8 = unescape(encodeURIComponent(str));
  const l = utf8.length;
  const w: number[] = [];
  for (let i = 0; i < l; i++) w[i >> 2] |= (utf8.charCodeAt(i) & 255) << (24 - (i % 4) * 8);
  w[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
  w[((l + 8) >> 6) * 16 + 15] = l * 8;
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const W = new Array<number>(64);
  for (let i = 0; i < w.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      if (j < 16) W[j] = w[i + j] | 0;
      else {
        const s0 = rr(7, W[j - 15]) ^ rr(18, W[j - 15]) ^ (W[j - 15] >>> 3);
        const s1 = rr(17, W[j - 2]) ^ rr(19, W[j - 2]) ^ (W[j - 2] >>> 10);
        W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0;
      }
      const S1 = rr(6, e) ^ rr(11, e) ^ rr(25, e);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[j] + W[j]) | 0;
      const S0 = rr(2, a) ^ rr(13, a) ^ rr(22, a);
      const mj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + mj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    H = [
      (H[0] + a) | 0,
      (H[1] + b) | 0,
      (H[2] + c) | 0,
      (H[3] + d) | 0,
      (H[4] + e) | 0,
      (H[5] + f) | 0,
      (H[6] + g) | 0,
      (H[7] + h) | 0,
    ];
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

function verifyPasswordFallback(password: string): boolean {
  let h = sha256(`${PS}:${password}`);
  for (let i = 0; i < 2000; i++) h = sha256(`${h}:${PS}`);
  return h === PH2;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const key = await window.crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const salt = Uint8Array.from(PS.match(/../g)!.map((hx) => parseInt(hx, 16)));
      const bits = await window.crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
        key,
        256
      );
      return toHex(bits) === PH;
    } catch {
      // fall through to pure-JS fallback
    }
  }
  return verifyPasswordFallback(password);
}
