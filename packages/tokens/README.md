# @shadgentic/tokens

Pure, deterministic token engine. Licensed under MIT. No file system, network or browser
access, so the compiler, Studio, Figma plugin, CLI and documentation can all use it.

| Module | Purpose |
| --- | --- |
| `configuration.ts` | Configuration resolution (own selection, `extends`, axis default, runtime axes). The single implementation; the validator uses it |
| `evaluate.ts` | Token resolution per resolved configuration: aliases, typed derived expressions, per-configuration cycle detection. Unresolved tokens return diagnostics, never fallback values |
| `color.ts` | sRGB, linear sRGB, OKLab and OKLCH conversion (CSS Color 4 matrices), channel clamping, perceptual gamut mapping (CSS Color 4), deltaEOK |
| `units.ts` | Dimension conversion with an explicit context (16 px root by default; em and % need an explicit basis) |
| `graph.ts` | Dependency graphs (per selection or conservative), dependencies and impact analysis |
| `compare.ts` | Value parity with fixed tolerances |
| `serialize.ts` | Deterministic rounding and serialization |
