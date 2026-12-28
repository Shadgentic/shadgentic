import assert from "node:assert/strict"
import { test } from "node:test"
import { approved, render } from "./third-party.mts"

test("approves an SPDX expression when any side of an OR, and every side of an AND, is approved", () => {
  for (const e of ["MIT", "(MPL-2.0 OR Apache-2.0)", "MIT AND ISC AND BSD-3-Clause", "(AFL-2.1 OR BSD-3-Clause)"]) assert.equal(approved(e), true, e)
  for (const e of ["LGPL-3.0-or-later", "GPL-3.0", "MIT AND GPL-2.0", "UNLICENSED", ""]) assert.equal(approved(e), false, e)
})

test("groups packages by identical licence text and lists those without one, in a stable order", () => {
  const text = render([
    { name: "b", version: "1.0.0", license: "MIT", text: "MIT text" },
    { name: "a", version: "2.0.0", license: "MIT", text: "MIT text" },
    { name: "c", version: "1.0.0", license: "ISC", text: "ISC text" },
    { name: "d", version: "1.0.0", license: "MIT", repository: "https://github.com/x/d" },
  ])
  assert.match(text, /a@2\.0\.0 \(MIT\)\nb@1\.0\.0 \(MIT\)\n\nMIT text\n/)
  assert.ok(text.indexOf("MIT text") < text.indexOf("ISC text"))
  assert.match(text, /no licence text[^\n]*\n\nd@1\.0\.0 \(MIT\) https:\/\/github\.com\/x\/d\n$/)
})
