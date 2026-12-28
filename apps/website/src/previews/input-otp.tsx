// Input OTP preview adapter: the installed InputOTP (input-otp 1.4.2) with two groups of three
// slots. Length and value are consumer data, so the preview shows one composition; the examples
// show others. The active slot follows focus at runtime and is shown live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp"

const otp = (props: { disabled?: boolean; invalid?: boolean; value?: string } = {}) => (
  <InputOTP aria-label="Verification code" maxLength={6} disabled={props.disabled} value={props.value}>
    {[0, 3].map((start) => [
      start > 0 ? <InputOTPSeparator key={`s${start}`} /> : null,
      <InputOTPGroup key={start}>
        {[0, 1, 2].map((i) => <InputOTPSlot key={i} index={start + i} aria-invalid={props.invalid || undefined} />)}
      </InputOTPGroup>,
    ])}
  </InputOTP>
)

export const inputOtpPreview: PreviewAdapter = {
  component: "input-otp",
  states: { render: { "state.disabled": () => otp({ disabled: true, value: "123456" }), "state.invalid": () => otp({ invalid: true, value: "123" }) } },
  anatomy: { parts: ["part.root", "part.group", "part.slot", "part.separator"], render: () => otp({ value: "12" }) },
}
