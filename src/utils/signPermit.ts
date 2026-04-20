// import { ROUTER_V2_ADDRESS } from "@/contract/Address";
// import { signTypedData } from '@wagmi/core'

// export async function signPermit(
//   userWallet: string,
//   tokenA: string,
//   tokenB: string,
//   liquidity: string,
//   deadline: bigint
// ) {
//   const domain = {
//     name: "Uniswap V2",
//     version: "1",
//     chainId: 1, // Sesuaikan dengan chain yang kamu gunakan
//     verifyingContract: ROUTER_V2_ADDRESS,
//   };

//   const permitData = {
//     owner: userWallet,
//     spender: ROUTER_V2_ADDRESS,
//     value: liquidity,
//     deadline: Number(deadline),
//   };

//   const types = {
//     Permit: [
//       { name: "owner", type: "address" },
//       { name: "spender", type: "address" },
//       { name: "value", type: "uint256" },
//       { name: "deadline", type: "uint256" },
//     ],
//   };

//   // Proses sign typed data
//   const signature = await signTypedData({
//     domain,
//     types,
//     value: permitData,
//   });

//   const { v, r, s } = signature;

//   return { v, r, s };
// }
