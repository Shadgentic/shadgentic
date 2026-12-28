// Authored guidance for Sonner. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function SonnerGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Sonner shows toasts with the sonner library: mount its Toaster once and call toast from anywhere in the application. Shadgentic configures its theme, icons, colors and radius; sonner draws the rest of each toast with its own styles. For a toast built from Base UI and styled entirely by the design system, use Toast.</p>
      <p>Toasts close on their own: enable the close button when people must be able to dismiss a toast with the keyboard, give toasts that need action an unlimited duration, and check the contrast of rich colors in your theme, which sonner draws with its own palette.</p>
    </div>
  )
}
