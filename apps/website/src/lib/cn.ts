// cn with the design system's named utilities. tailwind-merge only knows Tailwind's default scales: it
// reads a token font size (text-dialog-text-sm) or border width (border-accordion-border-width) as a
// color, and drops it when a color class follows on the same element. THEME_NAMES (generated from the
// stylesheet's @theme) tells it which names are sizes, widths and spacings.

import { createCn } from "cn/config"
import { THEME_NAMES as N } from "./theme-names"

export const cn = createCn({
  extend: {
    theme: { spacing: [...N.spacing], radius: [...N.radius], text: [...N.text], leading: [...N.leading], "font-weight": [...N["font-weight"]] },
    classGroups: {
      "border-w": [{ border: [...N["border-width"]] }],
      "border-w-x": [{ "border-x": [...N["border-width"]] }],
      "border-w-y": [{ "border-y": [...N["border-width"]] }],
      "border-w-t": [{ "border-t": [...N["border-width"]] }],
      "border-w-b": [{ "border-b": [...N["border-width"]] }],
      "border-w-s": [{ "border-s": [...N["border-width"]] }],
      "border-w-e": [{ "border-e": [...N["border-width"]] }],
      "ring-w": [{ ring: [...N["ring-width"]] }],
      opacity: [{ opacity: [...N.opacity] }],
    },
  },
})
