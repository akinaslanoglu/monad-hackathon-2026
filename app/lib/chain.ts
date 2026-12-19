import { fallback, http } from "viem";
import { hardhat, monadTestnet } from "viem/chains";

// NEXT_PUBLIC_CHAIN=local -> yerel Hardhat düğümü (npx hardhat node), aksi halde Monad testnet.
export const useLocal = process.env.NEXT_PUBLIC_CHAIN === "local";
export const activeChain = useLocal ? hardhat : monadTestnet;

// Herkese açık RPC etkinlikte sık sık 429 veriyor; sırayla yedeklere geçer.
export const monadTransport = fallback([http(), http("https://rpc.ankr.com/monad_testnet"), http("https://monad-testnet.drpc.org")]);
