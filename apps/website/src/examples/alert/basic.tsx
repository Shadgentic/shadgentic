import { InfoIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

export default function AlertBasic() {
  return (
    <Alert>
      <InfoIcon aria-hidden />
      <AlertTitle>Scheduled maintenance</AlertTitle>
      <AlertDescription>The service is unavailable on Sunday from 02:00 to 04:00.</AlertDescription>
    </Alert>
  )
}
