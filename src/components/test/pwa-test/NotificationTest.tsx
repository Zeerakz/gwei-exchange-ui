"use client"

import React, { useState } from "react"
// SECURITY FIX: Removed client-side encryption - data encrypted in transit via HTTPS

import { useNotification } from "@/components/notification/useNotification"

const NotificationTest = () => {
  const { isSupported, isSubscribed, handleSubscribe, subscription } =
    useNotification()

  const [message, setMessage] = useState("")
  const [title, setTitle] = useState("")
  const [walletAddress, setWalletAddress] = useState("")

  // SECURITY FIX: Send unencrypted (HTTPS handles encryption in transit)
  console.log("title, message, message", walletAddress, title, message)

  const sendNotification = async () => {
    await fetch(`/api/web-push/send`, {
      method: "POST",
      body: JSON.stringify({ walletAddress, title, message }), // Send directly
      headers: {
        "Content-Type": "application/json",
      },
    })
  }

  const sendNotificationFE = async () => {
    await fetch("/api/web-push/sendlocal", {
      method: "POST",
      body: JSON.stringify({ title, message, subscription }),
      headers: {
        "Content-Type": "application/json",
      },
    })
  }

  return (
    <div className="flex min-h-[calc(100dvh)] flex-col items-center justify-center bg-[#232333] p-4">
      {!isSupported && (
        <div className="w-full max-w-md p-6">
          <p className="mb-6 text-center text-red-500">
            Push notifications are not supported in this browser. Consider
            adding to the home screen (PWA) if on iOS.
          </p>
        </div>
      )}

      {/* Notification Subscription Section */}
      {isSupported && (
        <div className="w-full max-w-md rounded-lg bg-[#2b2c40] p-6 text-white/80 shadow-md">
          <h1 className="mb-4 text-center text-2xl font-bold">
            Push Notification Subscription
          </h1>

          <div>
            {!isSubscribed ? (
              <button
                onClick={handleSubscribe}
                className="w-full rounded-lg bg-yellow-500 px-4 py-2 text-white transition hover:bg-yellow-600"
              >
                Subscribe to Push Notifications
              </button>
            ) : (
              <div className="text-center">
                <p className="font-semibold text-yellow-600">
                  You are subscribed!
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Form Section */}
      {isSubscribed && (
        <div className="mt-6 w-full max-w-md rounded-lg bg-[#2b2c40] p-6 text-white/80 shadow-md">
          <h2 className="mb-4 text-xl font-bold">Send a Notification</h2>

          {/* Title Input */}
          <input
            type="text"
            placeholder="WalletAddres, if empty blast notif"
            value={walletAddress}
            onChange={(e) => setWalletAddress(e.target.value)}
            className="mb-4 w-full rounded-lg border border-gray-300 p-2 text-black"
          />

          {/* Title Input */}
          <input
            type="text"
            placeholder="Notification Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mb-4 w-full rounded-lg border border-gray-300 p-2 text-black"
          />

          {/* Message Input */}
          <textarea
            placeholder="Notification Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mb-4 w-full rounded-lg border border-gray-300 p-2 text-black"
          />

          <button
            onClick={() => sendNotification()}
            className="w-full rounded-lg bg-yellow-500 px-4 py-2 text-white transition hover:bg-yellow-600"
          >
            Send Notification BE
          </button>
          <button
            onClick={() => sendNotificationFE()}
            className="mt-2 w-full rounded-lg bg-yellow-500 px-4 py-2 text-white transition hover:bg-yellow-600"
          >
            Send Notification FE
          </button>
        </div>
      )}
    </div>
  )
}

export default NotificationTest
