export async function GET() {
  return Response.json({
    supported_resolutions: ["1", "5", "15", "30", "60", "1D", "1W", "1M"],
    supports_marks: false,
    supports_timescale_marks: false,
    supports_time: true,
    supports_search: true,
    supports_group_request: false,
    exchanges: [
      {
        value: "MONAD",
        name: "Monad Exchange",
        desc: "Monad Testnet Exchange"
      }
    ],
    symbols_types: [
      {
        name: "crypto",
        value: "crypto"
      }
    ]
  })
}
