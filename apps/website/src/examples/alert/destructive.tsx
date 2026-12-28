import { CircleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export default function AlertDestructive() {
  return (
    <Alert variant="destructive">
      <CircleAlertIcon aria-hidden />
      <AlertTitle>Payment failed</AlertTitle>
      <AlertDescription>Your card was declined. Update the payment method to continue.</AlertDescription>
    </Alert>
  )
}
