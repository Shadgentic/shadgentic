// Executable demos of the input-otp examples, keyed by the contract's example ids. Loaded only by the
// input-otp documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import InputOTPBasic from "./basic"
import InputOTPControlled from "./controlled"
import InputOTPDisabled from "./disabled"
import InputOTPFourDigits from "./four-digits"
import InputOTPInvalid from "./invalid"
import InputOTPPattern from "./pattern"
import InputOTPSeparators from "./separators"

export const demos: Record<string, ComponentType> = {
  "example.basic": InputOTPBasic,
  "example.pattern": InputOTPPattern,
  "example.four-digits": InputOTPFourDigits,
  "example.separators": InputOTPSeparators,
  "example.disabled": InputOTPDisabled,
  "example.invalid": InputOTPInvalid,
  "example.controlled": InputOTPControlled,
}
