import { Spinner } from "@/components/ui/spinner"

export default function SpinnerSizes() {
  // There is no size prop: size the icon with a class.
  return (
    <div className="flex items-center gap-4">
      <Spinner className="size-3" />
      <Spinner />
      <Spinner className="size-6" />
      <Spinner className="size-8" />
    </div>
  )
}
