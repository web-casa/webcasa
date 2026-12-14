// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, it } from 'bun:test'
import { pureSha256Hex, solveAltchaChallenge } from './altcha-solver'

describe('altcha-solver', () => {
  it('pureSha256Hex matches standard FIPS 180-4 test vectors', () => {
    expect(pureSha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    )
    expect(pureSha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    )
    expect(
      pureSha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')
    ).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1')
  })

  it('solves an ALTCHA challenge and produces valid base64 JSON payload', async () => {
    const salt = '0123456789abcdef01234567?expires=1893456000'
    const secretNumber = 1337
    const target = pureSha256Hex(`${salt}${secretNumber}`)

    const solution = await solveAltchaChallenge({
      algorithm: 'SHA-256',
      challenge: target,
      maxnumber: 5000,
      salt,
      signature: 'a'.repeat(64),
    })

    expect(solution.number).toBe(secretNumber)
    const decoded = JSON.parse(atob(solution.payload))
    expect(decoded).toEqual({
      algorithm: 'SHA-256',
      challenge: target,
      number: secretNumber,
      salt,
      signature: 'a'.repeat(64),
    })
  })
})
