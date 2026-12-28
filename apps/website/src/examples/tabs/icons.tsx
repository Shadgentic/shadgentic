import { BellIcon, UserIcon } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function TabsIcons() {
  return (
    <Tabs defaultValue="profile" className="w-80">
      <TabsList>
        <TabsTrigger value="profile">
          <UserIcon data-icon="inline-start" />
          Profile
        </TabsTrigger>
        <TabsTrigger value="notifications">
          <BellIcon data-icon="inline-start" />
          Notifications
        </TabsTrigger>
      </TabsList>
      <TabsContent value="profile">Name and avatar.</TabsContent>
      <TabsContent value="notifications">Email and push preferences.</TabsContent>
    </Tabs>
  )
}
