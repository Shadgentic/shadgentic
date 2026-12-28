"use client"

// Copy prompt, and buttons that open the prompt in an AI assistant. The prompt names the page's
// Markdown, so the assistant can read the page itself.

import { CheckIcon, CopyIcon } from "lucide-react"
import { useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const ASSISTANTS = [
  ["Open in v0", "https://v0.dev"],
  ["Open in ChatGPT", "https://chatgpt.com"],
  ["Open in Claude", "https://claude.ai/new"],
  ["Open in Scira", "https://scira.ai/"],
] as const

export function CopyPromptButtons({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(prompt)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
        {copied ? "Copied" : "Copy prompt"}
      </Button>
      {ASSISTANTS.map(([label, url]) => (
        <a key={label} href={`${url}?q=${encodeURIComponent(prompt)}`} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          {label}
        </a>
      ))}
    </div>
  )
}
