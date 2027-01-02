import type { Metadata } from "next"
import Link from "next/link"

import { ArticleSection, DocsArticle } from "@/components/docs/article"
import { CopyableCode } from "@/components/docs/code"

export const metadata: Metadata = { title: "AI and LLMs · Shadgentic" }

const link = "underline underline-offset-4"

const PROMPT = `Build the settings screen from the design. Use only Shadgentic components:
add each one with \`npx shadcn@latest add @shadgentic/<name>\`, and read
https://shadgentic.com/llms.txt for the list of components and their docs.`

export default function LlmsPage() {
  return (
    <DocsArticle
      title="AI and LLMs"
      description="Shadgentic is built so an AI agent can build with it as reliably as a person: everything it needs is structured, named and checkable."
    >
      <ArticleSection title="llms.txt">
        <p>
          <Link href="/llms.txt" className={link}>
            /llms.txt
          </Link>{" "}
          lists every documentation page in plain text: what Shadgentic is, how to set it up, and every component and pattern with a link to its
          page. Give it to your agent as context.
        </p>
      </ArticleSection>
      <ArticleSection title="Contracts an agent can read">
        <p>
          Each component page starts from its contract: parts, props, variants, states, the tokens each part reads and how it maps to Figma. An agent
          reads facts instead of guessing from screenshots, and names things the way designers and developers do.
        </p>
      </ArticleSection>
      <ArticleSection title="Adding components">
        <p>
          Agents already know the shadcn CLI. Pointed at the Shadgentic registry, they add only the components a design needs, already wired to your
          tokens:
        </p>
        <CopyableCode code={PROMPT} language="text" />
      </ArticleSection>
      <ArticleSection title="Skills">
        <p>
          Skills teach an agent how to work in a Shadgentic project. Write them into yours with one command; Claude Code reads them from{" "}
          <code>.claude/skills</code>, and other agents from the folder you give (<code>.agents/skills</code> for Codex,{" "}
          <code>.github/skills</code> for GitHub Copilot).
        </p>
        <CopyableCode code="npx shadgentic skills" language="bash" />
        <ul>
          <li>
            <strong>shadgentic</strong>: where the contracts and the stylesheet are, the commands, and the rules: every value from a token,
            design changes proposed, never edited in.
          </li>
          <li>
            <strong>shadgentic-components</strong>: building screens from the components: reading their contracts, composing their parts, dark
            mode, right to left and accessibility.
          </li>
          <li>
            <strong>shadgentic-tokens</strong>: changing the design: the token layers, and preparing a change for review with{" "}
            <code>shadgentic propose</code>.
          </li>
          <li>
            <strong>design-system-practice</strong>: how the design system is organized and governed: layers, roles, how a change travels,
            contributing, releasing and deprecating.
          </li>
          <li>
            <strong>shadgentic-figma</strong>: designing in Figma with the Shadgentic library through a Figma MCP server, and sending changes
            through the plugin&apos;s review.
          </li>
        </ul>
        <p>
          The skills are MIT licensed, like the CLI. Running the command again after updating the CLI updates them and leaves your own skills
          alone.
        </p>
      </ArticleSection>
      <ArticleSection title="Studio MCP server">
        <p>
          Connect your AI assistant to Studio and ask it how your design system stands: what is waiting for review and for how long, why a request
          was rejected, what a token&apos;s value is and what uses it, how a component is bound to tokens. It reads as you and can&apos;t change
          anything: changes still go through Figma or <code>shadgentic propose</code>, reviewed in Studio.
        </p>
        <CopyableCode code="https://studio.shadgentic.com/mcp" language="bash" />
        <ul>
          <li>
            <strong>Claude</strong> (claude.ai and the Claude apps): add a custom connector with this address, then sign in to Studio and allow
            it for your design system.
          </li>
          <li>
            <strong>Claude Code</strong>: add it with the command below, then run <code>/mcp</code> in Claude Code to sign in.
          </li>
          <li>
            <strong>Other assistants</strong> that support remote MCP servers with sign-in: add a server with this address.
          </li>
        </ul>
        <CopyableCode code="claude mcp add --transport http shadgentic https://studio.shadgentic.com/mcp" language="bash" />
        <p>
          Its tools: <code>design_system_status</code>, <code>list_requests</code>, <code>get_request</code>, <code>get_token</code> and{" "}
          <code>get_component</code>. Each assistant you allow shows in Studio, in Settings, with your other sign-ins: stop it there at any time.
        </p>
      </ArticleSection>
      <ArticleSection title="Guardrails">
        <p>
          Components take their values from tokens, never from raw values, and <code>shadgentic check</code> fails a pull request whose stylesheet
          no longer matches the design system. An agent that drifts is caught in CI, not in review.
        </p>
      </ArticleSection>
    </DocsArticle>
  )
}
