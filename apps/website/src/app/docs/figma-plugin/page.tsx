import type { Metadata } from "next"
import Link from "next/link"
import { DownloadIcon } from "lucide-react"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { buttonVariants } from "@/components/ui/button"
import { PLUGIN_DOWNLOAD_URL } from "@/lib/site"

export const metadata: Metadata = { title: "Figma plugin · Shadgentic" }

const link = "underline underline-offset-4"
const steps = "flex list-decimal flex-col gap-2 pl-5"

export default function FigmaPluginPage() {
  return (
    <DocsArticle
      title="Figma plugin"
      description="The Shadgentic plugin connects your Figma file to Studio: it sends the variable changes you pick for review, and brings approved changes into your file."
      actions={
        <a href={PLUGIN_DOWNLOAD_URL} className={buttonVariants()}>
          <DownloadIcon data-icon="inline-start" />
          Download the plugin
        </a>
      }
    >
      <ArticleSection title="Before you start">
        <ul>
          <li>
            <strong>The Figma desktop app.</strong> Until the plugin is on Figma Community, Figma runs it as a development plugin, which works only
            in the desktop app.
          </li>
          <li>
            <strong>An invitation to your team&apos;s Studio.</strong> The plugin signs you in to Studio, where your changes are reviewed. If
            you&apos;re setting up a design system yourself, start with{" "}
            <Link href="/docs/installation" className={link}>
              Installation
            </Link>
            .
          </li>
        </ul>
      </ArticleSection>
      <ArticleSection title="Add the plugin to Figma">
        <ol className={steps}>
          <li>
            Download the plugin with the button above and unzip it. You get a folder named Shadgentic; keep it somewhere it can stay, because Figma
            runs the plugin from there. You can also download it from Studio, in Settings, under Figma plugin.
          </li>
          <li>
            In the Figma desktop app, open any design file and choose Plugins, then Development, then{" "}
            <strong>Import plugin from manifest…</strong>
          </li>
          <li>
            Pick <code>manifest.json</code> in the Shadgentic folder. The plugin now appears under Plugins, then Development.
          </li>
        </ol>
        <p>
          Developers can get the same files from the terminal with <code>npx shadgentic plugin</code>, then import them the same way.
        </p>
      </ArticleSection>
      <ArticleSection title="Connect your file">
        <ol className={steps}>
          <li>Open your design system&apos;s Figma file and run the plugin: Plugins, then Development, then Shadgentic.</li>
          <li>
            The first time, the plugin asks for the file&apos;s link. In Figma, choose Share, then Copy link, and paste it in the plugin. Studio opens
            in your browser for you to sign in and allow the file. You do this once per file.
          </li>
        </ol>
      </ArticleSection>
      <ArticleSection title="Use it">
        <ul>
          <li>
            <strong>Check for changes</strong> lists the variables you changed. Pick the ones that belong together, say why, and send them for
            review in Studio.
          </li>
          <li>
            <strong>Updates from Shadgentic</strong> lists changes approved in Studio, from Figma or from code. Choose{" "}
            <strong>Bring up to date</strong> to apply them to your file.
          </li>
        </ul>
        <p>
          A reviewer who rejects a change says why, and the plugin shows that message next to the change. Read more about reviews in{" "}
          <Link href="/docs/studio" className={link}>
            Studio
          </Link>
          .
        </p>
      </ArticleSection>
      <ArticleSection title="Update the plugin">
        <p>
          When Studio needs a newer plugin, the plugin says so. Download it again, replace the files in your Shadgentic folder, and reopen the
          plugin in Figma. There&apos;s no need to import it again.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
