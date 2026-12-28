// Native Select preview adapter: the installed NativeSelect for each size, and its states.

import type { PreviewAdapter } from "@/components/docs/previews"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

const select = (props: Record<string, unknown> = {}) => (
  <NativeSelect aria-label="Fruit" defaultValue="apple" {...props}>
    <NativeSelectOption value="apple">Apple</NativeSelectOption>
    <NativeSelectOption value="pear">Pear</NativeSelectOption>
  </NativeSelect>
)

export const nativeSelectPreview: PreviewAdapter = {
  component: "native-select",
  matrix: { rows: "prop.size", render: (v) => select({ size: v["prop.size"] }) },
  states: { render: { "state.disabled": () => select({ disabled: true }), "state.invalid": () => select({ "aria-invalid": true }) } },
  anatomy: { parts: ["part.select", "part.icon"], render: () => select() },
}
