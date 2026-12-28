import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function CardBasic() {
  return (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>You have three unread messages.</CardDescription>
      </CardHeader>
      <CardContent>Messages are kept for 30 days.</CardContent>
    </Card>
  )
}
