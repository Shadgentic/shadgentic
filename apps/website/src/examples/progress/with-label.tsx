import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"

export default function ProgressWithLabel() {
  return (
    <Progress value={72} className="w-64">
      <ProgressLabel>Downloading</ProgressLabel>
      <ProgressValue />
    </Progress>
  )
}
