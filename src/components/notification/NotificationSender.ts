import webpush, { PushSubscription } from "web-push"

webpush.setVapidDetails(
  "mailto:qaedi.dev@gmail.com",
  process.env.VAPID_PUBLIC_KEY ?? "",
  process.env.VAPID_PRIVATE_KEY ?? ""
)

export const sendNotification = async (
  subscription: PushSubscription,
  title: string,
  message: string
) => {
  console.log(subscription, title, message)

  const pushPayload: any = {
    title: title,
    body: message,
    image: "/banner.png", // jika ingin menambahkan gambar
    icon: "/icons/logo-square.png",
    url: process.env.NOTIFICATION_URL ?? "/",
    badge: "/ge.svg",
    actions: [
      {
        action: "view", // ID aksi
        title: "Lihat", // Teks yang akan ditampilkan di tombol
      },
      {
        action: "dismiss", // ID aksi
        title: "Tutup", // Teks yang akan ditampilkan di tombol
      },
    ],
  }

  //   console.log(subscription, title, message);
  if (pushPayload)
    webpush
      .sendNotification(subscription, JSON.stringify(pushPayload))
      .then(() => {
        console.log("Notification sent")
      })
      .catch((error: any) => {
        console.error("Error sending notification", error)
      })
}
