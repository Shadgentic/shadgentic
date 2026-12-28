// Alert preview adapter: the installed Alert for each variant the contract lists, and a
// composition with every part. The variant is visual severity; role="alert" is the same for all.

import { CircleAlertIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export const alertPreview: PreviewAdapter = {
  component: "alert",
  matrix: {
    rows: "prop.variant",
    render: (v) => (
      <Alert variant={v["prop.variant"] as never}>
        <CircleAlertIcon aria-hidden />
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>Changes take effect after a restart.</AlertDescription>
      </Alert>
    ),
  },
  anatomy: {
    parts: ["part.icon", "part.title", "part.description", "part.action"],
    render: () => (
      <Alert>
        <CircleAlertIcon aria-hidden />
        <AlertTitle>Update available</AlertTitle>
        <AlertDescription>A new version is ready to install.</AlertDescription>
        <AlertAction>
          <Button size="xs">Install</Button>
        </AlertAction>
      </Alert>
    ),
  },
}
