// Card preview adapter: the installed Card for each size the contract lists, and a composition
// with header, action, content and footer. Every part is optional.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

export const cardPreview: PreviewAdapter = {
  component: "card",
  matrix: {
    rows: "prop.size",
    render: (v) => (
      <Card size={v["prop.size"] as never} className="w-72">
        <CardHeader>
          <CardTitle>Card title</CardTitle>
          <CardDescription>Card description.</CardDescription>
        </CardHeader>
        <CardContent>Content</CardContent>
      </Card>
    ),
  },
  anatomy: {
    parts: ["part.header", "part.title", "part.description", "part.action", "part.content", "part.footer"],
    render: () => (
      <Card className="w-80">
        <CardHeader>
          <CardTitle>Team plan</CardTitle>
          <CardDescription>Billed monthly.</CardDescription>
          <CardAction>
            <Button variant="link" size="sm">
              Change
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>Up to ten members.</CardContent>
        <CardFooter>
          <Button size="sm">Upgrade</Button>
        </CardFooter>
      </Card>
    ),
  },
}
