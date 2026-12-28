// Copyable code, highlighted on the server with the installed shiki (light and dark themes as
// CSS variables), so server and client render the same markup.

import { codeToHtml } from "shiki"

import { CopyButton } from "./copy-button"

// Cached: the highlighter reads the clock internally, which must not vary during prerendering.
async function highlight(code: string, language: string) {
  "use cache"
  return codeToHtml(code, { lang: language, themes: { light: "github-light", dark: "github-dark" }, defaultColor: false })
}

export async function CopyableCode({ code, language }: { code: string; language: string }) {
  const html = await highlight(code, language)
  return (
    <div className="relative overflow-hidden rounded-lg border bg-muted/30 text-sm">
      <div className="absolute top-2 right-2 z-10">
        <CopyButton text={code} />
      </div>
      <div
        className="overflow-x-auto p-4 [&_pre]:!bg-transparent [&_span]:text-(--shiki-light) dark:[&_span]:text-(--shiki-dark)"
        // shiki escapes the source; the input is a website-owned example file.
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
