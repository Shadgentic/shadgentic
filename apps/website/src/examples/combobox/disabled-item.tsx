"use client"

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox"

const regions = ["Europe", "North America", "South America", "Antarctica"]

export default function ComboboxDisabledItem() {
  return (
    <Combobox items={regions}>
      <ComboboxInput placeholder="Select a region" aria-label="Region" />
      <ComboboxContent>
        <ComboboxEmpty>No region found.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item} disabled={item === "Antarctica"}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
