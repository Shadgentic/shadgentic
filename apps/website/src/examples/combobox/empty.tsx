"use client"

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox"

const countries = ["Argentina", "Brazil", "Chile", "Uruguay"]

export default function ComboboxEmptyResults() {
  return (
    // The query matches no item, so the popup shows the consumer's empty message.
    <Combobox items={countries} defaultInputValue="Atlantis">
      <ComboboxInput placeholder="Search countries" aria-label="Country" />
      <ComboboxContent>
        <ComboboxEmpty>No country matches your search.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
