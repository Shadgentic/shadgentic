import { createHash, randomBytes } from "node:crypto"
import { describe, expect, it } from "vitest"
import { sha256Hex } from "../src/index.ts"

const utf8 = (s: string) => new TextEncoder().encode(s)

describe("sha256Hex", () => {
  it("matches FIPS 180-4 test vectors", () => {
    expect(sha256Hex(utf8(""))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
    expect(sha256Hex(utf8("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    expect(sha256Hex(utf8("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    )
    expect(sha256Hex(utf8("a".repeat(1_000_000)))).toBe("cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0")
  })

  it("matches the FIPS 180-4 896-bit message vector", () => {
    const msg = "abcdefghbcdefghicdefghijdefghijkefghijklfghijklmghijklmnhijklmnoijklmnopjklmnopqklmnopqrlmnopqrsmnopqrstnopqrstu"
    expect(sha256Hex(utf8(msg))).toBe("cf5b16a778af8380036ce59e7b0492370b249b11e8f07a51afac45037afee9d1")
  })

  it("hashes UTF-8 encodings of multi-byte text consistently with node:crypto", () => {
    const samples = ["é", "€", "😀", "𝄞 clef", "דּ", "日本語テキスト", "a\u0000b", "ñ".repeat(1000), "🙂".repeat(5000)]
    for (const s of samples) {
      const bytes = utf8(s)
      expect(sha256Hex(bytes)).toBe(createHash("sha256").update(bytes).digest("hex"))
    }
  })

  it("handles long inputs (10 MB)", () => {
    const bytes = new Uint8Array(10_000_000).fill(0x61)
    expect(sha256Hex(bytes)).toBe(createHash("sha256").update(bytes).digest("hex"))
  })

  it("agrees with node:crypto across block-boundary lengths", () => {
    for (let len = 0; len <= 1000; len++) {
      const bytes = randomBytes(len)
      expect(sha256Hex(bytes)).toBe(createHash("sha256").update(bytes).digest("hex"))
    }
  })
})
