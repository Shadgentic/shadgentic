// Tabs preview adapter: the installed Tabs for each list variant, with two panels. Values and
// content are consumer data; selection is live only.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const tabs = (variant: "default" | "line" = "default", disabled = false) => (
  <Tabs defaultValue="account" className="w-72">
    <TabsList variant={variant}>
      <TabsTrigger value="account">Account</TabsTrigger>
      <TabsTrigger value="billing" disabled={disabled}>
        Billing
      </TabsTrigger>
    </TabsList>
    <TabsContent value="account">Name, email and avatar.</TabsContent>
    <TabsContent value="billing">Plan and invoices.</TabsContent>
  </Tabs>
)

export const tabsPreview: PreviewAdapter = {
  component: "tabs",
  matrix: { rows: "prop.variant", render: (v) => tabs(v["prop.variant"] as "default" | "line") },
  states: { render: { "state.disabled": () => tabs("default", true) } },
  anatomy: { parts: ["part.root", "part.list", "part.trigger", "part.content"], render: () => tabs() },
}
