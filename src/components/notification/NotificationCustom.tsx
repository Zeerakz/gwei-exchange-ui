// components/notification/NotificationCustom.tsx

"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { FiCheck, FiEye } from "react-icons/fi"
import { toast, Toaster } from "sonner"

// ProgressBar component that takes a progress value
const ProgressBar = ({ progress }: { progress: number }) => {
  return (
    <div
      className="bg-primary-gold-500 h-2"
      style={{ width: `${progress}%`, transition: "width 0.1s ease-in-out" }} // Change transition duration for smoothness
    ></div>
  )
}

// Component to display the success toast with a loading progress bar
export const SuccessToast = ({
  name,
  toastId,
}: {
  name: string
  toastId: string | number
}) => {
  const totalDuration = 5000 // Total duration for the toast (in milliseconds)
  const [progress, setProgress] = useState(100)

  useEffect(() => {
    const updateInterval = 100 // Update every 100ms
    const interval = setInterval(() => {
      setProgress((prev) =>
        Math.max(prev - 100 / (totalDuration / updateInterval), 0)
      )
    }, updateInterval)

    const timeout = setTimeout(() => {
      toast.dismiss(toastId) // Dismiss the specific toast after total duration
    }, totalDuration)

    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [totalDuration, toastId])

  return (
    <div className="w-100 md:w-80 ">
      <ProgressBar progress={progress} />
      <div className="flex flex-col gap-1 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="border-primary-gold-500 rounded-full border-2 p-1 text-sm">
              <FiCheck className="text-primary-gold-500 font-bold" />
            </div>
            <span>Transaction Success!</span>
          </div>
          <button
            onClick={() => toast.dismiss(toastId)}
            className="ms-2 rounded px-2 py-1 font-bold"
          >
            x
          </button>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <div className="text-xs text-white/50">Transaction Hash {name}</div>
          <div className="item-center flex gap-1 text-white/80">
            View Transaction Details
            <Link
              href={`https://sepolia.etherscan.io/tx/${name}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-gold-500 p-1"
            >
              <FiEye />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// Function to show a loading toast
const showLoadingToast = () => {
  return toast.custom((t) => (
    <div className="w-100 p-4 md:w-80">
      <div className="flex items-center justify-between">
        <div className="flex items-center justify-between">
          <span>Loading...</span>
        </div>
        <button
          onClick={() => toast.dismiss(t)}
          className="ms-2 rounded px-3 py-1 font-bold"
        >
          x
        </button>
      </div>
    </div>
  ))
}

// Function to show a notification with a promise
export const showPromiseToast = () => {
  // Show the initial loading toast
  const loadingToastId = showLoadingToast()

  const promise = new Promise<{ name: string }>((resolve) => {
    setTimeout(() => {
      resolve({ name: "Transaction" })
    }, 2000)
  })

  promise
    .then((data) => {
      // Dismiss the loading toast
      toast.dismiss(loadingToastId)

      // Show success toast with name and specific ID
      const successToastId = toast.custom((t) => (
        <SuccessToast name={data.name} toastId={t} />
      ))
    })
    .catch(() => {
      // Dismiss the loading toast
      toast.dismiss(loadingToastId)

      // Show an error toast
      toast.error("Error occurred while loading.")
    })
}

// Notification component to render the toaster
export const NotificationCustom = () => {
  return (
    <Toaster
      position="bottom-right"
      // duration={5000} // Set the duration for how long the toast stays on screen
      toastOptions={{
        className:
          "bg-background text-white shadow-lg rounded-2xl border-primary-gold-500 border-[1px] w-100",
      }}
    />
  )
}

// For Testing
const TestNotification = () => {
  return (
    <div>
      <button
        onClick={showPromiseToast}
        className="rounded bg-yellow-500 p-2 text-white"
      >
        Test Notification
      </button>
      <NotificationCustom />
    </div>
  )
}

export default TestNotification
