import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

export default function InputOTPInvalid() {
  return (
    <Field data-invalid>
      <FieldLabel htmlFor="otp-invalid">Verification code</FieldLabel>
      <InputOTP id="otp-invalid" maxLength={6} aria-describedby="otp-invalid-error">
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, i) => (
            <InputOTPSlot key={i} index={i} aria-invalid />
          ))}
        </InputOTPGroup>
      </InputOTP>
      <FieldError id="otp-invalid-error">The code has expired. Request a new one.</FieldError>
    </Field>
  )
}
