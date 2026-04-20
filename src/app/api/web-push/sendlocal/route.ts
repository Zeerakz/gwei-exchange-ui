import { NextRequest } from "next/server"

import { sendNotification } from "@/components/notification/NotificationSender"

export async function POST(req: NextRequest) {
  const { subscription, title, message } = await req.json()
  await sendNotification(subscription, title, message)

  return new Response(
    JSON.stringify({ status: "Push sent.", title, message }),
    {}
  )
}
