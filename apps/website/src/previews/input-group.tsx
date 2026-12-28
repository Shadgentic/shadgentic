// Input Group preview adapter: the installed InputGroup with an addon for each alignment.

import { SearchIcon } from "lucide-react"

import type { PreviewAdapter } from "@/components/docs/previews"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, InputGroupText } from "@/components/ui/input-group"

export const inputGroupPreview: PreviewAdapter = {
  component: "input-group",
  matrix: {
    rows: "prop.align",
    render: (v) => (
      <InputGroup className="w-64">
        <InputGroupInput aria-label="Search" placeholder="Search" />
        <InputGroupAddon align={v["prop.align"] as never}>
          <SearchIcon />
          <InputGroupText>Search</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    ),
  },
  anatomy: {
    parts: ["part.addon", "part.input", "part.button"],
    render: () => (
      <InputGroup className="w-64">
        <InputGroupInput aria-label="Website" placeholder="example.com" />
        <InputGroupAddon><InputGroupText>https://</InputGroupText></InputGroupAddon>
        <InputGroupAddon align="inline-end"><InputGroupButton>Go</InputGroupButton></InputGroupAddon>
      </InputGroup>
    ),
  },
}
