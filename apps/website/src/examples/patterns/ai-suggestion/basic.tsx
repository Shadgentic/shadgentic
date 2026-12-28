import { Button } from "@/components/ui/button"

// Local fixtures. Sending a suggestion is the consumer's action; nothing is sent from here.
const suggestions = ["Add a dark mode toggle", "Fix the failing build", "Write tests for the form", "Upgrade to Next.js 16", "Add a loading state", "Find unused dependencies"]

export default function SuggestionBasic() {
  return (
    <div className="flex w-full max-w-md scroll-fade-x scrollbar-none gap-2 overflow-x-auto overscroll-x-contain">
      {suggestions.map((s) => (
        <Button key={s} variant="outline" size="sm" className="shrink-0">
          {s}
        </Button>
      ))}
    </div>
  )
}
