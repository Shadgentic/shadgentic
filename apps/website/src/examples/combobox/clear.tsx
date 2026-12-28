"use client"

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox"

const timezones = ["UTC", "Europe/Madrid", "America/New_York", "Asia/Tokyo"]

export default function ComboboxClearable() {
  return (
    <Combobox items={timezones} defaultValue="UTC">
      <ComboboxInput showClear aria-label="Time zone" />
      <ComboboxContent>
        <ComboboxEmpty>No time zone found.</ComboboxEmpty>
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
