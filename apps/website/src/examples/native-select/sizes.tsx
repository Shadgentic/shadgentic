import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

export default function NativeSelectSizes() {
  return (
    <div className="flex items-center gap-2">
      {(["sm", "default"] as const).map((size) => (
        <NativeSelect key={size} aria-label={`Priority (${size})`} size={size} defaultValue="normal">
          <NativeSelectOption value="low">Low</NativeSelectOption>
          <NativeSelectOption value="normal">Normal</NativeSelectOption>
        </NativeSelect>
      ))}
    </div>
  )
}
