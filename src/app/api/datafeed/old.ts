// app/api/datafeed/route.ts

import { NextRequest } from "next/server"

const dummyBars = [
  {
    time: 1715904000000,
    open: 100,
    high: 105,
    low: 98,
    close: 102,
    volume: 1000,
  },
  {
    time: 1715907600000,
    open: 102,
    high: 108,
    low: 101,
    close: 107,
    volume: 1200,
  },
  {
    time: 1715911200000,
    open: 107,
    high: 110,
    low: 105,
    close: 108,
    volume: 1100,
  },
  // ... tambahkan sesuai kebutuhan
]

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const action = searchParams.get("action")

  switch (action) {
    case "onReady":
      return Response.json({
        supported_resolutions: ["1", "5", "15", "60", "1D"],
        supports_marks: false,
        supports_timescale_marks: false,
        supports_time: true,
      })

    case "resolveSymbol":
      return Response.json({
        name: "DUMMY",
        ticker: "DUMMY",
        description: "Dummy Asset",
        type: "crypto",
        session: "24x7",
        exchange: "Dummy Exchange",
        listed_exchange: "Dummy Exchange",
        timezone: "Etc/UTC",
        minmov: 1,
        pricescale: 100,
        has_intraday: true,
        supported_resolutions: ["1", "5", "15", "60", "1D"],
        volume_precision: 2,
        data_status: "streaming",
      })

    case "getBars":
      return Response.json(dummyBars)

    default:
      return new Response("Not found", { status: 404 })
  }
}
