// app/api/web-push/send/route.ts
import { NextRequest } from "next/server"
import prisma from "@/prisma/prismaClient"
// SECURITY FIX: Client no longer encrypts data (uses HTTPS instead)

import { sendNotification } from "@/components/notification/NotificationSender"

export async function POST(req: NextRequest) {
  try {
    // SECURITY FIX: Receive unencrypted data (already encrypted in transit via HTTPS)
    const { walletAddress, title, message } = await req.json()
    // Ambil data subscription dari Prisma berdasarkan kondisi walletAddress
    let subscriptions
    if (walletAddress) {
      // Jika ada walletAddress, ambil semua data dengan walletAddress tersebut
      subscriptions = await prisma.pushSubscription.findMany({
        where: {
          walletAddress: walletAddress,
        },
      })
    } else {
      // Jika tidak ada walletAddress, ambil semua subscription
      subscriptions = await prisma.pushSubscription.findMany()
    }

    if (subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ status: "No subscriptions found." }),
        { status: 404 }
      )
    }

    // Kirim notifikasi ke setiap subscription yang ditemukan =
    for (const subscription of subscriptions) {
      const { endpoint, authKey, p256dhKey } = subscription

      await sendNotification(
        {
          endpoint,
          keys: {
            auth: authKey,
            p256dh: p256dhKey,
          },
        },
        title,
        message
      )
    }

    return new Response(
      JSON.stringify({ status: "Push sent.", title, message }),
      { status: 200 }
    )
  } catch (error) {
    console.error("Error sending push notification:", error)
    return new Response(
      JSON.stringify({
        status: "Failed to send push.",
        error: error,
      }),
      { status: 500 }
    )
  }
}
