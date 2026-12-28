// The snapshot hash must be the same digest whether or not the platform has Web Crypto: Figma's plugin
// panel (a sandboxed data: page) has no crypto.subtle, Studio (Node) does, and the two hashes are compared.

import { createHash } from "node:crypto"
import { afterEach, describe, expect, it, vi } from "vitest"
import { sha256, snapshotHash } from "../src/snapshot-hash.ts"

const node = (b: Uint8Array) => createHash("sha256").update(b).digest("hex")
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("")

describe("sha256", () => {
  it("equals Node's digest at every padding boundary and for multi-block input", () => {
    for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 100_003]) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255)
      expect(hex(sha256(b)), `${n} bytes`).toBe(node(b))
    }
  })
})

describe("snapshotHash without Web Crypto", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("gives the same hash as with Web Crypto (the plugin panel has no crypto.subtle)", async () => {
    const s = { collections: [{ name: "Primitives", modes: ["Value"] }], variables: [{ collection: "Primitives", name: "radius/full", resolvedType: "FLOAT", values: { Value: 9999 } }] }
    const withWebCrypto = await snapshotHash(s)
    vi.stubGlobal("crypto", { subtle: undefined })
    expect(await snapshotHash(s)).toBe(withWebCrypto)
  })
})
