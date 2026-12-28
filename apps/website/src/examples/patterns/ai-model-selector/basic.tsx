"use client"

import * as React from "react"
import { ArrowUpIcon, ChevronDownIcon, PaperclipIcon } from "lucide-react"

import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group"

// Local fixtures: the models and efforts on offer are consumer data.
const providers = [
  { name: "Northwind", models: ["Northwind 3", "Northwind 3 mini"] },
  { name: "Contoso", models: ["Contoso Large", "Contoso Small"] },
]
const efforts = ["Low", "Medium", "High"]

export default function ModelSelectorBasic() {
  const [model, setModel] = React.useState("Northwind 3")
  const [effort, setEffort] = React.useState("Medium")

  return (
    <InputGroup className="w-full max-w-md">
      <InputGroupTextarea aria-label="Prompt" placeholder="Ask the agent to change your code..." />
      <InputGroupAddon align="block-end">
        <InputGroupButton variant="outline" size="icon-sm" aria-label="Attach files">
          <PaperclipIcon />
        </InputGroupButton>
        <div className="ml-auto flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger render={<InputGroupButton variant="outline" size="sm" />}>
              {model}
              <ChevronDownIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48">
              <DropdownMenuRadioGroup value={model} onValueChange={setModel}>
                {providers.map((p, i) => (
                  <React.Fragment key={p.name}>
                    {i > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>{p.name}</DropdownMenuLabel>
                      {p.models.map((m) => (
                        <DropdownMenuRadioItem key={m} value={m}>
                          {m}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuGroup>
                  </React.Fragment>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger render={<InputGroupButton variant="outline" size="sm" />}>
              Effort {effort}
              <ChevronDownIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Effort</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={effort} onValueChange={setEffort}>
                  {efforts.map((e) => (
                    <DropdownMenuRadioItem key={e} value={e}>
                      {e}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <InputGroupButton variant="default" size="icon-sm" aria-label="Send" disabled>
            <ArrowUpIcon />
          </InputGroupButton>
        </div>
      </InputGroupAddon>
    </InputGroup>
  )
}
