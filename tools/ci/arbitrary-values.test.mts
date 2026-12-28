import assert from "node:assert/strict"
import { test } from "node:test"
import { arbitraryValues } from "./arbitrary-values.mts"

test("finds arbitrary values, not selectors", () => {
  assert.deepEqual(arbitraryValues(`<div className="p-[13px] md:h-[calc(100svh-3.5rem)] rounded-lg" />`), ["p-[13px]", "h-[calc(100svh-3.5rem)]"])
  assert.deepEqual(arbitraryValues(`"data-[side=left]:pl-2 aria-[current=page]:bg-muted group-data-[size=sm]/x:gap-1 not-has-[:disabled]:opacity-50 [&>svg]:size-4"`), [])
  assert.deepEqual(arbitraryValues(`"ring-[3px] text-[0.8rem]"`), ["ring-[3px]", "text-[0.8rem]"])
})
