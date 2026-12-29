// The pricing page during the Public Beta: what works today, and the questions people ask. It lists
// only released features (no plans, prices or upcoming items) until the commercial launch, when
// paid plans replace the Beta; there is no free Studio plan after it.

export const BETA: { group: string; features: string[] }[] = [
  {
    group: "Figma",
    features: [
      "The Shadgentic Figma library: every shadcn/ui component and AI Element, free for commercial use (CC BY 4.0).",
      "The Figma plugin: connect your copy of the library, propose changes and receive the approved ones.",
    ],
  },
  {
    group: "Code",
    features: [
      "The CLI: set up a project, adopt an existing shadcn/ui project, check it against the contracts and propose changes from code.",
      "Components through the shadcn CLI, from the @shadgentic registry, for Base UI and Radix UI.",
    ],
  },
  {
    group: "Studio",
    features: [
      "One design system for your company, with its repository and its main Figma library.",
      "Five roles, from Owner to Viewer, and invitations.",
      "Changes reviewed and approved in Studio, with the components each one affects, and merged as pull requests on GitHub.",
      "Changes go both ways: from Figma to code and from code to Figma.",
      "An audit log and the sync status of your files.",
    ],
  },
]

export const FAQ: [string, string][] = [
  ["Is Shadgentic free?", "The Figma library, the CLI and the contracts are free. Studio is free during the Public Beta; after it, Studio needs a paid plan."],
  ["Do I need a credit card during the Beta?", "No."],
  ["Will there be a free Studio plan?", "No. Studio is a hosted service that costs money to run, so after the Beta it is paid. The library, the CLI and the contracts stay free."],
  ["What happens when the Beta ends?", "We will tell you before it ends and publish the plans and their prices. You are charged only if you choose a plan."],
  ["What if I stop using Studio?", "Your design system lives in your repository and your Figma files. Nothing is deleted from them, and they keep working without Studio."],
  ["Can I use Shadgentic commercially during the Beta?", "Yes, subject to the licenses and our terms."],
]
