// Authored guidance for Input OTP. Explanations and recommendations only: specification facts
// come from the contract through the documentation dataset and are never restated here.

export default function InputOTPGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Input OTP for a short code sent to the user, such as a sign-in or verification code. Set maxLength to the code length and render one slot per character.</p>
      <p>Label the input, not the slots. Keep the default one-time-code autofill so the platform can offer a received code, and match pattern and inputMode to the characters the code uses.</p>
    </div>
  )
}
