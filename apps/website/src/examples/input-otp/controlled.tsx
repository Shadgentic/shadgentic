"use client"

import { useState } from "react"

import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

export default function InputOTPControlled() {
  const [value, setValue] = useState("")
  return (
    <div className="flex flex-col gap-2">
      <InputOTP aria-label="Verification code" maxLength={6} value={value} onChange={setValue}>
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, i) => (
            <InputOTPSlot key={i} index={i} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <p className="text-sm text-muted-foreground">{value.length === 6 ? `Entered ${value}` : `${value.length} of 6 characters`}</p>
    </div>
  )
}
