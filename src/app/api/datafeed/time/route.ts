export async function GET() {
  const now = Math.floor(Date.now() / 1000) // detik
  return Response.json(now)
}
