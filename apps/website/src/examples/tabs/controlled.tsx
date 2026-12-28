"use client"

import { useState } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function TabsControlled() {
  const [value, setValue] = useState("day")
  return (
    <Tabs value={value} onValueChange={(v) => setValue(v as string)} className="w-80">
      <TabsList>
        <TabsTrigger value="day">Day</TabsTrigger>
        <TabsTrigger value="week">Week</TabsTrigger>
        <TabsTrigger value="month">Month</TabsTrigger>
      </TabsList>
      <TabsContent value={value}>Showing the {value} view.</TabsContent>
    </Tabs>
  )
}
