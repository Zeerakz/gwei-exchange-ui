// src/utils/encryptionUtils.ts
import CryptoJS from "crypto-js"
import { env } from "@/env.mjs"

// Use validated env from env.mjs (server-only)
// Assert non-null since encryption requires this key
const secretKey = env.SECRET_KEY
if (!secretKey) {
  throw new Error("SECRET_KEY tidak ditemukan di file .env")
}

/**
 * Enkripsi data menggunakan AES.
 * @param data Data yang akan dienkripsi.
 * @returns String terenkripsi.
 */
export function encryptData(data: any): string {
  if (!secretKey) throw new Error("SECRET_KEY is required")
  return CryptoJS.AES.encrypt(JSON.stringify(data), secretKey).toString()
}

/**
 * Dekripsi data terenkripsi menggunakan AES.
 * @param encryptedData Data yang terenkripsi.
 * @returns Data asli yang didekripsi.
 */
export function decryptData(encryptedData: string): any {
  if (!secretKey) throw new Error("SECRET_KEY is required")
  const bytes = CryptoJS.AES.decrypt(encryptedData, secretKey)
  return JSON.parse(bytes.toString(CryptoJS.enc.Utf8))
}
