import { Progress, ProgressLabel } from "@/components/ui/progress"

export default function ProgressIndeterminate() {
  return (
    <Progress value={null} className="w-64">
      <ProgressLabel>Preparing</ProgressLabel>
    </Progress>
  )
}
