"use client"

import { REGEXP_ONLY_DIGITS_AND_CHARS } from "input-otp"

import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

export default function InputOTPPattern() {
  return (
    <InputOTP aria-label="Recovery code" maxLength={6} pattern={REGEXP_ONLY_DIGITS_AND_CHARS} inputMode="text">
      <InputOTPGroup>
        {Array.from({ length: 6 }, (_, i) => (
          <InputOTPSlot key={i} index={i} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  )
}
