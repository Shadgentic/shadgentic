import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { FIGMA_FILE_URL } from "@/lib/site"

export const metadata: Metadata = { title: "Figma · Shadgentic" }

const link = "underline underline-offset-4"

export default function FigmaPage() {
  return (
    <DocsArticle
      title="Figma"
      description="The Shadgentic library is shadcn/ui in Figma, built from the code rather than from screenshots: what a designer draws is what a developer ships."
    >
      <ArticleSection title="The library">
        <ul>
          <li>Every shadcn/ui component and part, named exactly as in code and nested like the JSX, with real default content.</li>
          <li>21 AI Elements: prompt input, chat, chain of thought, tool calls and more.</li>
          <li>Native variables for every value. No component uses a raw colour or size.</li>
          <li>Variable modes for 8 styles, 10 themes, base colours, light and dark, and right-to-left.</li>
          <li>1,509 Lucide icons.</li>
        </ul>
        <p>
          <a href={FIGMA_FILE_URL} className={link}>
            Get the library
          </a>{" "}
          and make your own copy. It is licensed under CC BY 4.0: use it, change it and ship with it, commercially too, with attribution.
        </p>
      </ArticleSection>
      <ArticleSection title="Designing with it">
        <p>
          Build screens from the library&apos;s components. Your file holds every component; the code only adds the ones your screens use, one command
          each (
          <Link href="/docs/installation" className={link}>
            Installation
          </Link>
          ). Each component&apos;s page shows how its parts in Figma map to the code.
        </p>
      </ArticleSection>
      <ArticleSection title="Keeping Figma and code together">
        <p>
          A copy of a Figma file does not update itself. The Figma plugin connects your copy to Shadgentic: changes you make to variables become
          proposals in{" "}
          <Link href="/docs/studio" className={link}>
            Studio
          </Link>
          , and values approved there are applied to your file. Library updates, when shadcn/ui changes, will arrive the same way. To add it, see{" "}
          <Link href="/docs/figma-plugin" className={link}>
            Figma plugin
          </Link>
          .
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
