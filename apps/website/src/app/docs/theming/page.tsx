import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { CopyableCode } from "@/components/docs/code"

export const metadata: Metadata = { title: "Theming · Shadgentic" }

const link = "underline underline-offset-4"

const SAMPLE = `<div className="bg-primary text-primary-foreground p-4 leading-snug">
  Every class reads a token: --primary, --base-spacing-4, --base-leading-snug.
</div>`

export default function ThemingPage() {
  return (
    <DocsArticle
      title="Theming"
      description="Every value in Shadgentic is a token. Change a token, and Figma and code change with it: there are no raw values in any component."
    >
      <ArticleSection title="Three layers of tokens">
        <ul>
          <li>
            <strong>Base</strong>: the raw scales. Colour palettes, spacing, radius, font sizes, line heights, font weights, border and ring widths,
            opacity.
          </li>
          <li>
            <strong>Semantic</strong>: what a value is for. <code>primary</code>, <code>background</code>, <code>border</code>, <code>ring</code>,
            each pointing at a base token, with its own value in light and in dark.
          </li>
          <li>
            <strong>Component</strong>: what each part of each component reads. A button&apos;s height, a dialog&apos;s padding, a menu item&apos;s
            highlight, each pointing at a semantic or base token.
          </li>
        </ul>
        <p>
          Change a base token and everything that points at it follows. Point a component token somewhere else and only that component changes.{" "}
          <Link href="/docs/tokens" className={link}>
            Tokens
          </Link>{" "}
          shows every token with what it resolves to and what depends on it.
        </p>
      </ArticleSection>
      <ArticleSection title="Styles, themes and modes">
        <p>
          The specification describes the whole design space: 8 styles (Nova, Vega, Maia, Lyra, Mira, Luma, Sera, Rhea), 10 themes, 7 base colours,
          radius and font choices, light and dark, left-to-right and right-to-left. In Figma each choice is a variable mode. Your code carries the
          configuration you chose, in light and dark.
        </p>
      </ArticleSection>
      <ArticleSection title="In code">
        <p>
          <code>shadgentic init</code> writes every token into one stylesheet. <code>:root</code> holds the light values, <code>.dark</code> the dark
          ones, and an <code>@theme inline</code> block connects them to Tailwind&apos;s class names. Components keep shadcn&apos;s classes, and every
          class reads a token:
        </p>
        <CopyableCode code={SAMPLE} language="tsx" />
        <p>
          Dark mode follows the <code>dark</code> class on a parent element, as in shadcn/ui. Don&apos;t edit the stylesheet by hand: change tokens
          through Studio, which keeps Figma and code together. <code>shadgentic check</code> reports a value edited by hand.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
