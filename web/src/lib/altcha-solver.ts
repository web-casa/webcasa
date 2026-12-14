// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Self-hosted ALTCHA v1 Proof-of-Work solver for Web.Casa 2.0 console login.
 *
 * Execution strategy:
 * 1. Runs inside an inline Blob Web Worker so UI rendering never stalls.
 * 2. Inside the worker, uses WebCrypto (`crypto.subtle.digest('SHA-256')`) when
 *    available in secure contexts (HTTPS / localhost), and seamlessly falls back
 *    to a compact pure-JS FIPS 180-4 SHA-256 implementation when accessed over
 *    plain HTTP on a private LAN IP (where browsers disable `crypto.subtle`).
 * 3. If a strict host CSP blocks `blob:` workers, falls back to chunked async
 *    solving on the main thread (yielding every 2,000 iterations).
 */

export interface AltchaChallengeResponse {
  required: boolean
  algorithm?: string
  challenge?: string
  maxnumber?: number
  salt?: string
  signature?: string
  expires_at?: string
}

export interface AltchaChallenge {
  algorithm: string
  challenge: string
  maxnumber: number
  salt: string
  signature: string
  expires_at?: string
}

export interface AltchaSolution {
  payload: string
  number: number
  tookMs: number
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

/**
 * Pure-JS FIPS 180-4 SHA-256 returning lowercase 64-char hex.
 * Works identically in secure HTTPS contexts and plain-HTTP LAN origins.
 */
export function pureSha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message)
  const bitLen = bytes.length * 8
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6)
  const buf = new Uint8Array(paddedLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false)

  let h0 = 0x6a09e667
  let h1 = 0xbb67ae85
  let h2 = 0x3c6ef372
  let h3 = 0xa54ff53a
  let h4 = 0x510e527f
  let h5 = 0x9b05688c
  let h6 = 0x1f83d9ab
  let h7 = 0x5be0cd19

  const w = new Uint32Array(64)

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3)
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }

    let a = h0
    let b = h1
    let c = h2
    let d = h3
    let e = h4
    let f = h5
    let g = h6
    let h = h7

    for (let i = 0; i < 64; i++) {
      const S1 =
        ((e >>> 6) | (e << 26)) ^
        ((e >>> 11) | (e << 21)) ^
        ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0
      const S0 =
        ((a >>> 2) | (a << 30)) ^
        ((a >>> 13) | (a << 19)) ^
        ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0

      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }

    h0 = (h0 + a) >>> 0
    h1 = (h1 + b) >>> 0
    h2 = (h2 + c) >>> 0
    h3 = (h3 + d) >>> 0
    h4 = (h4 + e) >>> 0
    h5 = (h5 + f) >>> 0
    h6 = (h6 + g) >>> 0
    h7 = (h7 + h) >>> 0
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('')
}

function encodeAltchaPayload(
  challenge: AltchaChallenge,
  number: number
): string {
  const json = JSON.stringify({
    algorithm: challenge.algorithm,
    challenge: challenge.challenge,
    number,
    salt: challenge.salt,
    signature: challenge.signature,
  })
  return btoa(json)
}

function buildWorkerScript(): string {
  return `
const K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
]);
const enc = new TextEncoder();
const w = new Uint32Array(64);
function sha256HexSync(msg) {
  const bytes = enc.encode(msg);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i-15]>>>7)|(w[i-15]<<25))^((w[i-15]>>>18)|(w[i-15]<<14))^(w[i-15]>>>3);
      const s1 = ((w[i-2]>>>17)|(w[i-2]<<15))^((w[i-2]>>>19)|(w[i-2]<<13))^(w[i-2]>>>10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
    for (let i = 0; i < 64; i++) {
      const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));
      const ch=(e&f)^(~e&g);
      const t1=(h+S1+ch+K[i]+w[i])>>>0;
      const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));
      const maj=(a&b)^(a&c)^(b&c);
      const t2=(S0+maj)>>>0;
      h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;
    h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+g)>>>0;h7=(h7+h)>>>0;
  }
  return [h0,h1,h2,h3,h4,h5,h6,h7].map(v => v.toString(16).padStart(8,'0')).join('');
}
self.onmessage = async (ev) => {
  const { salt, challenge, maxnumber } = ev.data;
  const target = challenge.toLowerCase();
  const start = Date.now();
  // Pure JS synchronous loop inside a dedicated Worker is significantly faster
  // than awaiting crypto.subtle 80,000 times (no microtask overhead per hash)
  // AND works identically on plain HTTP LAN origins and HTTPS origins.
  for (let n = 0; n <= maxnumber; n++) {
    if (sha256HexSync(salt + n) === target) {
      self.postMessage({ ok: true, number: n, tookMs: Date.now() - start });
      return;
    }
  }
  self.postMessage({ ok: false, error: 'No solution found within maxnumber' });
};
`
}

async function solveOnMainThreadChunked(
  challenge: AltchaChallenge,
  signal?: AbortSignal
): Promise<AltchaSolution> {
  const target = challenge.challenge.toLowerCase()
  const start = Date.now()
  const chunkSize = 2000

  for (let base = 0; base <= challenge.maxnumber; base += chunkSize) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }
    const end = Math.min(base + chunkSize - 1, challenge.maxnumber)
    for (let n = base; n <= end; n++) {
      if (pureSha256Hex(challenge.salt + n) === target) {
        return {
          payload: encodeAltchaPayload(challenge, n),
          number: n,
          tookMs: Date.now() - start,
        }
      }
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }

  throw new Error('No solution found within maxnumber')
}

/**
 * Solve an ALTCHA v1 challenge in a background Worker (with automatic chunked
 * fallback when Blob Workers are unavailable or blocked).
 */
export async function solveAltchaChallenge(
  challenge: AltchaChallenge,
  signal?: AbortSignal
): Promise<AltchaSolution> {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError')
  }

  const canUseBlobWorker =
    typeof Worker !== 'undefined' &&
    typeof Blob !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof (globalThis as { Bun?: unknown }).Bun === 'undefined'

  if (canUseBlobWorker) {
    let worker: Worker | null = null
    let blobUrl: string | null = null
    try {
      const blob = new Blob([buildWorkerScript()], {
        type: 'application/javascript',
      })
      blobUrl = URL.createObjectURL(blob)
      worker = new Worker(blobUrl)
    } catch {
      if (blobUrl) URL.revokeObjectURL(blobUrl)
      return solveOnMainThreadChunked(challenge, signal)
    }

    const activeWorker = worker
    const activeBlobUrl = blobUrl

    return await new Promise<AltchaSolution>((resolve, reject) => {
      const cleanup = () => {
        activeWorker.terminate()
        if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl)
        signal?.removeEventListener('abort', onAbort)
      }

      const onAbort = () => {
        cleanup()
        reject(new DOMException('Aborted', 'AbortError'))
      }

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true })
      }

      activeWorker.onmessage = (
        ev: MessageEvent<{
          ok: boolean
          number?: number
          tookMs?: number
          error?: string
        }>
      ) => {
        cleanup()
        if (ev.data.ok && typeof ev.data.number === 'number') {
          resolve({
            payload: encodeAltchaPayload(challenge, ev.data.number),
            number: ev.data.number,
            tookMs: ev.data.tookMs ?? 0,
          })
        } else {
          reject(new Error(ev.data.error || 'Failed to solve challenge'))
        }
      }

      activeWorker.onerror = () => {
        cleanup()
        // Fallback transparently if the worker fails to execute at runtime
        solveOnMainThreadChunked(challenge, signal).then(resolve, reject)
      }

      activeWorker.postMessage({
        salt: challenge.salt,
        challenge: challenge.challenge,
        maxnumber: challenge.maxnumber,
      })
    })
  }

  return solveOnMainThreadChunked(challenge, signal)
}
