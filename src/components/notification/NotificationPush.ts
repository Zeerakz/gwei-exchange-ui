import userStore from "@/stores/userStore"
// SECURITY FIX: Removed client-side encryption - data is encrypted in transit via HTTPS
// and can be encrypted on server-side if needed for storage

const SERVICE_WORKER_FILE_PATH = "./../notification-sw.js"

export function notificationUnsupported(): boolean {
  let unsupported = false
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("showNotification" in ServiceWorkerRegistration.prototype)
  ) {
    unsupported = true
  }
  return unsupported
}

export function checkPermissionStateAndAct(
  onSubscribe: (subs: PushSubscription | null) => void
): void {
  const state: NotificationPermission = Notification.permission
  switch (state) {
    case "denied":
      break
    case "granted":
      registerAndSubscribe(onSubscribe)
      break
    case "default":
      break
  }
}

export async function registerAndSubscribe(
  onSubscribe: (subs: PushSubscription | null) => void
): Promise<void> {
  try {
    await navigator.serviceWorker.register(SERVICE_WORKER_FILE_PATH)

    // Subscribe to notification
    navigator.serviceWorker.ready
      .then((registration: ServiceWorkerRegistration) => {
        return registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: process.env.VAPID_PUBLIC_KEY,
        })
      })
      .then((subscription: PushSubscription) => {
        console.info("Created subscription Object: ", subscription.toJSON())
        onSubscribe(subscription)

        // Mengirimkan data subscription ke backend
        sendPushSubscriptionToBackend(subscription)
      })
      .catch((e) => {
        console.error("Failed to subscribe cause of: ", e)
      })
  } catch (e) {
    console.error("Failed to register service-worker: ", e)
  }
}

// Fungsi untuk mengirim data subscription ke backend
async function sendPushSubscriptionToBackend(
  subscription: PushSubscription
): Promise<void> {
  try {
    const authKeyBuffer = subscription.getKey("auth")
    const p256dhKeyBuffer = subscription.getKey("p256dh")
    const userAgent = navigator.userAgent // Mendapatkan user agent browser
    // console.log(userAgent);
    const walletAddress = userStore.user?.wallet // Ambil wallet address dari userStore

    if (!walletAddress) {
      console.error("User wallet address not found")
      return
    }

    const body = {
      walletAddress, // ganti dengan wallet address yang sesuai
      endpoint: subscription.endpoint,
      authKey: authKeyBuffer
        ? btoa(String.fromCharCode(...new Uint8Array(authKeyBuffer)))
        : null,
      p256dhKey: p256dhKeyBuffer
        ? btoa(String.fromCharCode(...new Uint8Array(p256dhKeyBuffer)))
        : null,
      userAgent, // Tambahkan data browser
    }

    // SECURITY FIX: Send unencrypted over HTTPS (encrypted in transit)
    // Server can encrypt for storage if needed
    const response = await fetch(`/api/web-push/subscribe`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body), // Send data directly (encrypted in transit via HTTPS)
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error("Error subscribing to notifications:", errorData.message)
    } else {
      console.log("Subscription saved successfully:", await response.json())
    }
  } catch (error) {
    console.error("Error sending subscription to backend:", error)
  }
}
