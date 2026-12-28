import { Slider } from "@/components/ui/slider"

export default function SliderRange() {
  return <Slider aria-label="Price range" defaultValue={[25, 75]} step={5} className="w-64" />
}
