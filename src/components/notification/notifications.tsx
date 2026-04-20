"use client"

import React, { useState, useEffect } from "react"
import { toast } from "sonner"
import { networks } from "@/config/network"
import networkStore from "@/stores/networkStore"

/**
 * Progress bar component showing toast duration
 */
const ToastProgress = ({ toastId, duration = 5000 }: { toastId: string | number; duration?: number }) => {
  const [progress, setProgress] = useState(100);
  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const next = Math.max(100 - (elapsed / duration) * 100, 0);
      setProgress(next);
      if (next <= 0) {
        toast.dismiss(toastId);
        clearInterval(interval);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [duration, toastId]);
  return <div className="h-2 rounded-tl-lg bg-white w-full" style={{ width: `${progress}%`, transition: "width 100ms linear" }} />;
};

/**
 * Show a loading toast. Returns the toast ID.
 */
export const notifyLoading = (message?: string) => toast.loading(message || "Loading...")

/** Show a success toast. */
export const notifySuccess = (message: string) => toast.success(message)

/** Show an error toast. */
export const notifyError = (message: string) => toast.error(message)

/** Generic notify helper. */
export const notify = (
  type: "loading" | "success" | "error",
  message: string
) => {
  if (type === "loading") return notifyLoading(message)
  if (type === "success") return notifySuccess(message)
  if (type === "error") return notifyError(message)
}

/**
 * Notify based on a promise.
 * Displays a loading toast, then success or error on resolution.
 */
export function notifyPromise<T>(
  promise: Promise<T>,
  messages: {
    loading: string
    success: (data: T) => { title: string; description?: string; txHash?: string }
    error: (err: any) => { title: string; description?: string }
  }
) {
  const id = notifyLoading(messages.loading)
  promise
    .then((data) => {
      toast.dismiss(id)
      const { title, description, txHash } = messages.success(data)
      toast.custom((t) => (
        <div className="flex flex-col space-y-2">
          <ToastProgress toastId={t} />

          <div className="flex items-start space-x-2 p-4">
            <span className="inline-flex items-center justify-center w-6 h-6 bg-green-100 text-green-600 rounded-full flex-shrink-0">✓</span>
            <div className="flex flex-col space-y-1">
              <h3 className="font-medium capitalize">{title}</h3>
              {description && <p className="text-sm text-muted-foreground">{description}</p>}
              {txHash && (
                <a
                  href={`${networks[networkStore.currentNetwork].explorerUrl}/tx/${txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline inline-flex items-center space-x-1"
                >
                  View Transaction Details <span className="inline-block text-sm">↗</span>
                </a>
              )}
            </div>
          </div>

        </div>
      ), { duration: 5000 })
    })
    .catch((err) => {
      toast.dismiss(id)
      const { title, description } = messages.error(err)
      toast.custom((t) => (
        <div className="flex flex-col space-y-2">
          <ToastProgress toastId={t} />
          <div className="flex justify-end">
            <button onClick={() => toast.dismiss(t)} className="text-sm text-muted-foreground">×</button>
          </div>
          <div className="flex items-start space-x-2 p-4">
            <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 text-red-600 rounded-full flex-shrink-0">✖</span>
            <div className="flex flex-col space-y-1">
              <h3 className="font-medium capitalize">{title}</h3>
              {description && <p className="text-sm text-muted-foreground">{description}</p>}
            </div>
          </div>
        </div>
      ), { duration: 5000 })
    })
  return promise
}
