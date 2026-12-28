import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"

export const metadata: Metadata = { title: "Introduction · Shadgentic" }

const link = "underline underline-offset-4"

export default function IntroductionPage() {
  return (
    <DocsArticle
      title="Introduction"
      description="Shadgentic is shadcn/ui as one design system shared by Figma, code and AI agents: every component, token and value is defined once, in contracts both sides read."
    >
      <ArticleSection title="Why Shadgentic">
        <p>
          A design system usually lives twice: once in Figma, once in code. The two drift apart a little with every change, and nobody can say which
          one is right. Shadgentic gives both the same source of truth.
        </p>
        <p>
          It starts from shadcn/ui, the components developers already use, and describes each one as a <strong>contract</strong>: its parts, its
          variants and states, and the tokens each part reads. The Figma library and the code are both built from those contracts, so a button in
          Figma and a button in code are the same button, with the same names and the same values.
        </p>
      </ArticleSection>
      <ArticleSection title="What you get">
        <ul>
          <li>
            <strong>A Figma library</strong> with every shadcn/ui component, named and nested like the code, bound to native variables, with 8 styles,
            10 themes, light and dark, and right-to-left. See <Link href="/docs/figma" className={link}>Figma</Link>.
          </li>
          <li>
            <strong>Components for your code</strong>, added one at a time with the shadcn CLI, already wired to the tokens. See{" "}
            <Link href="/docs/installation" className={link}>Installation</Link>.
          </li>
          <li>
            <strong>Tokens</strong> for colour, spacing, radius, type and more, in three layers, generated into one stylesheet Tailwind reads. See{" "}
            <Link href="/docs/theming" className={link}>Theming</Link>.
          </li>
          <li>
            <strong>Checks</strong> that keep Figma, contracts and code in agreement, in your CI. See <Link href="/docs/cli" className={link}>CLI</Link>.
          </li>
          <li>
            <strong>Studio</strong>, where designers and developers propose, review and approve design system changes, and both sides follow. See{" "}
            <Link href="/docs/studio" className={link}>Studio</Link>.
          </li>
        </ul>
      </ArticleSection>
      <ArticleSection title="Built for humans and agents">
        <p>
          Contracts are plain, structured data. An AI agent can read exactly which components exist, which props and states they have and which tokens
          they use, instead of guessing from screenshots or source code. See <Link href="/docs/llms" className={link}>AI and LLMs</Link>.
        </p>
      </ArticleSection>
      <ArticleSection title="Open source">
        <p>
          The specification, the components, the registry and the CLI are MIT-licensed. The Figma library is CC BY 4.0. Studio is a hosted product.
          Shadgentic is built on shadcn/ui and is not affiliated with it.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
