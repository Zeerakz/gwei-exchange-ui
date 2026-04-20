export class APIError extends Error {
  info: any
  status: number

  constructor(message: string, status: number, info?: any) {
    super(message)
    this.status = status
    this.info = info
  }
}

export async function fetcher<T = any>(url: string): Promise<T> {
  const res = await fetch(url)

  if (!res.ok) {
    const info = await res.json().catch(() => ({}))
    throw new APIError(
      info.error || "An error occurred while fetching the data.",
      res.status,
      info
    )
  }

  return res.json()
}

export async function fetcherWithAuth<T = any>(
  url: string,
  token?: string
): Promise<T> {
  const res = await fetch(url, {
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : {},
  })

  if (!res.ok) {
    const info = await res.json().catch(() => ({}))
    throw new APIError(
      info.error || "An error occurred while fetching the data.",
      res.status,
      info
    )
  }

  return res.json()
}
