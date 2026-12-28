// The Figma library's option modes (base colour, theme, radius, font, heading, menu accent, menu)
// against shadcn/ui's own option data at the locked commit (evidence/upstream/shadcn-options.json).
// Each option is compared in every combination it takes part in; a colour Figma can't hold (outside
// sRGB) is compared after clipping, as the token report does. Mismatches are reported, never
// tolerated: an option is eligible for "verified" only with none.

import { clampToSrgb, compareValues, parseCssValue, type ResolvedValue } from "@shadgentic/tokens"
import { figmaResolver, type FigmaResolved } from "./figma-resolve.ts"
import type { Snapshot } from "@shadgentic/tokens"

export interface ShadcnOptions {
  themes: { name: string; title: string; light: Record<string, string>; dark: Record<string, string> }[]
  radii: { name: string; label: string; value: string }[]
  fonts: { title: string; type: string; family: string; variable: string }[]
}

export interface OptionResult {
  collection: string
  mode: string
  checked: number
  mismatches: string[]
}

type Color = Extract<ResolvedValue, { type: "color" }>
const asColor = (f: FigmaResolved | undefined): Color | undefined =>
  f && "color" in f ? { type: "color", color: { space: "srgb", components: [f.color[0]!, f.color[1]!, f.color[2]!], alpha: f.color[3]! } } : undefined
const faded = (c: Color, a: number): Color => ({ type: "color", color: { ...c.color, alpha: c.color.alpha * a } })
const clipped = (c: Color): Color => ({ type: "color", color: clampToSrgb(c.color).color })
// shadcn's sidebar variables live under sidebar/ in Figma's Mode collection.
const figmaName = (css: string) => (css === "sidebar" ? "sidebar/background" : css.startsWith("sidebar-") ? css.replace("sidebar-", "sidebar/") : css)
const family = (css: string) => css.split(",")[0]!.replace(/'/g, "").replace(/ Variable$/, "").trim()

export function optionParity(snapshot: Snapshot, shadcn: ShadcnOptions): OptionResult[] {
  const modes = (c: string) => snapshot.collections.find((x) => x.name === c)?.modes.filter((m) => m !== "Custom") ?? []
  const results = new Map<string, OptionResult>()
  const result = (collection: string, mode: string) => {
    const key = `${collection}::${mode}`
    if (!results.has(key)) results.set(key, { collection, mode, checked: 0, mismatches: [] })
    return results.get(key)!
  }
  const record = (targets: OptionResult[], label: string, want: ResolvedValue, got: ResolvedValue | undefined) => {
    const r = got ? compareValues(want, got) : undefined
    for (const t of targets) {
      t.checked++
      if (r?.status !== "match") t.mismatches.push(`${label}: ${got ? JSON.stringify(r?.status === "incomparable" ? r.reason : r?.details) : "not in Figma"}`)
    }
  }
  const theme = (title: string) => shadcn.themes.find((t) => t.title === title)

  // Base colour and theme: shadcn merges the theme's variables over the base colour's.
  for (const base of modes("Base Color")) {
    const b = theme(base)
    if (!b) result("Base Color", base).mismatches.push("not a shadcn base colour")
    for (const t of modes("Theme")) {
      const th = t === "Base" ? undefined : theme(t)
      if (t !== "Base" && !th) result("Theme", t).mismatches.push("not a shadcn theme")
      if (!b || (t !== "Base" && !th)) continue
      for (const mode of ["light", "dark"] as const) {
        const resolve = figmaResolver(snapshot, { "Base Color": base, Theme: t, Mode: mode === "light" ? "Light" : "Dark" })
        for (const [name, css] of Object.entries({ ...b[mode], ...(th?.[mode] ?? {}) })) {
          if (name === "radius") continue
          const parsed = parseCssValue(css)
          if (!parsed.ok || parsed.value.type !== "color") continue
          const want = clipped(parsed.value as Color)
          // A variable the theme sets is the theme's; the others are the base colour's.
          const targets = th && name in th[mode] ? [result("Theme", t)] : [result("Base Color", base), ...(t === "Base" ? [result("Theme", t)] : [])]
          record(targets, `${base} + ${t} ${mode} ${name}`, want, asColor(resolve("Mode", figmaName(name))))
          // Mode's alpha/<name>/<n> is <name> at n%.
          for (const v of snapshot.variables.filter((v) => v.collection === "Mode" && v.name.startsWith(`alpha/${figmaName(name)}/`))) {
            const n = Number(v.name.split("/").pop()) / 100
            record(targets, `${base} + ${t} ${mode} ${v.name}`, clipped(faded(parsed.value as Color, n)), asColor(resolve("Mode", v.name)))
          }
        }
      }
    }
  }

  // Radius: shadcn's --radius for the option (the theme's own for Default), then Tailwind's scale.
  const scale: Record<string, number> = { sm: 0.6, md: 0.8, lg: 1, xl: 1.4, "2xl": 1.8, "3xl": 2.2, "4xl": 2.6 }
  const themeRadius = parseFloat(shadcn.themes[0]!.light.radius ?? "0.625rem")
  for (const m of modes("Radius")) {
    const option = shadcn.radii.find((r) => r.label === m)
    if (!option) {
      result("Radius", m).mismatches.push("not a shadcn radius")
      continue
    }
    const rem = option.value === "" ? themeRadius : parseFloat(option.value) || 0
    const resolve = figmaResolver(snapshot, { Radius: m })
    for (const [k, f] of Object.entries(scale)) {
      const got = resolve("Radius", `radius/${k}`)
      // Figma stores 32-bit floats: the expected value as Figma can hold it.
      record([result("Radius", m)], `radius/${k}`, { type: "number", number: Math.fround(rem * 16 * f) }, got && "float" in got ? { type: "number", number: got.float } : undefined)
    }
  }

  // Fonts: the family each option names.
  for (const [collection, variable] of [["Font", "font/sans"], ["Heading", "font/heading"]] as const) {
    for (const m of modes(collection).filter((m) => m !== "Inherit")) {
      const font = shadcn.fonts.find((f) => f.title === m)
      const got = figmaResolver(snapshot, { [collection]: m })(collection, variable)
      if (!font) result(collection, m).mismatches.push("not a shadcn font")
      else record([result(collection, m)], variable, { type: "string", string: family(font.family) }, got && "string" in got ? { type: "string", string: got.string } : undefined)
    }
  }

  // A heading that inherits uses the body font (shadcn's getInheritedHeadingFontValue), whichever it is.
  if (modes("Heading").includes("Inherit")) {
    for (const font of modes("Font")) {
      const resolve = figmaResolver(snapshot, { Heading: "Inherit", Font: font })
      const want = resolve("Font", "font/sans")
      const got = resolve("Heading", "font/heading")
      record([result("Heading", "Inherit")], `font/heading with ${font}`, { type: "string", string: want && "string" in want ? want.string : "" }, got && "string" in got ? { type: "string", string: got.string } : undefined)
    }
  }

  // Menus, from Nova's menu classes: content `bg-popover text-popover-foreground ring-foreground/10`,
  // items `focus:bg-accent focus:text-accent-foreground`, destructive `text-destructive
  // focus:bg-destructive/10 dark:focus:bg-destructive/20`, separator `bg-border`, label
  // `text-muted-foreground`. A bold accent makes accent primary everywhere (buildRegistryTheme). An
  // inverted menu adds `dark` to the menu; a translucent one adds .cn-menu-translucent: `bg-popover/70`,
  // `backdrop-blur-2xl` (40px), items and triggers `bg-foreground/10`, separators `bg-foreground/5`,
  // destructive items `focus:bg-foreground/10 text-accent-foreground`.
  for (const t of modes("Theme")) {
    for (const accent of modes("Menu Accent")) {
      for (const menu of modes("Menu")) {
        for (const mode of ["Light", "Dark"]) {
          const selection = { "Base Color": "Neutral", Theme: t, "Menu Accent": accent, Menu: menu }
          const figma = figmaResolver(snapshot, { ...selection, Mode: mode })
          const inverted = menu.startsWith("Inverted")
          const translucent = menu.endsWith("Translucent")
          const ref = figmaResolver(snapshot, { ...selection, Mode: inverted ? "Dark" : mode })
          const dark = inverted || mode === "Dark"
          const token = (name: string) => asColor(ref("Mode", name))
          // The accent itself follows the menu accent: checked on Mode, where every component reads it.
          const accentBg = accent === "Bold" ? token("primary") : undefined
          const accentFg = accent === "Bold" ? token("primary-foreground") : undefined
          // Mode's own accent, in this colour mode (once per mode: in the default menu).
          if (accent === "Bold" && menu === "Default") {
            const targets = [result("Menu Accent", accent)]
            record(targets, `${t} ${accent} ${mode} accent`, asColor(figma("Mode", "primary"))!, asColor(figma("Mode", "accent")))
            record(targets, `${t} ${accent} ${mode} accent-foreground`, asColor(figma("Mode", "primary-foreground"))!, asColor(figma("Mode", "accent-foreground")))
          }
          const acc = accentBg ?? token("accent")!
          const accFg = accentFg ?? token("accent-foreground")!
          const fg = token("foreground")!
          const want: Record<string, ResolvedValue> = {
            "menu/bg": translucent ? faded(token("popover")!, 0.7) : token("popover")!,
            "menu/fg": token("popover-foreground")!,
            "menu/ring": faded(fg, 0.1),
            "menu/separator": translucent ? faded(fg, 0.05) : token("border")!,
            "menu/muted-fg": token("muted-foreground")!,
            "menu/item-bg-focus": translucent ? faded(fg, 0.1) : acc,
            "menu/item-fg-focus": accFg,
            "menu/destructive": translucent ? accFg : token("destructive")!,
            "menu/destructive-bg-focus": translucent ? faded(fg, 0.1) : faded(token("destructive")!, dark ? 0.2 : 0.1),
            "menu/blur": { type: "number", number: translucent ? 40 : 0 },
          }
          for (const [v, w] of Object.entries(want)) {
            const got = figma("Menu", v)
            // The focused item's colours depend on the accent too.
            const targets = v.startsWith("menu/item-") && menu === "Default" ? [result("Menu", menu), result("Menu Accent", accent)] : [result("Menu", menu)]
            record(targets, `${t} ${accent} ${menu} ${mode} ${v}`, w, w.type === "number" ? (got && "float" in got ? { type: "number", number: got.float } : undefined) : asColor(got))
          }
        }
      }
    }
  }
  return [...results.values()]
}
