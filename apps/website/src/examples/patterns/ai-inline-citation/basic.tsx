import { Button } from "@/components/ui/button"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

// The source is untrusted content: shown as text; the link opens in a new tab without a referrer.
const source = { title: "Linking and Navigating", description: "How the App Router streams a route to the browser.", url: "https://nextjs.org/docs/app/getting-started/linking-and-navigating", host: "nextjs.org" }

export default function InlineCitationBasic() {
  return (
    <p className="max-w-md text-sm">
      Next.js prefetches linked routes in the viewport, so navigation feels instant.{" "}
      <HoverCard>
        <HoverCardTrigger render={<Button variant="secondary" size="xs" />}>{source.host}</HoverCardTrigger>
        <HoverCardContent className="flex w-72 flex-col gap-1">
          <p className="text-sm font-medium">{source.title}</p>
          <p className="text-sm text-muted-foreground">{source.description}</p>
          <a href={source.url} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline-offset-3 hover:underline">
            {source.host}
          </a>
        </HoverCardContent>
      </HoverCard>
    </p>
  )
}
