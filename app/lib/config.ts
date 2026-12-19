import { http, createConfig } from "wagmi";
import { hardhat, monadTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";

// NEXT_PUBLIC_CHAIN=local -> yerel Hardhat düğümü (npx hardhat node), aksi halde Monad testnet.
const useLocal = process.env.NEXT_PUBLIC_CHAIN === "local";
export const activeChain = useLocal ? hardhat : monadTestnet;

export const config = useLocal
  ? createConfig({ chains: [hardhat], connectors: [injected()], transports: { [hardhat.id]: http() }, ssr: true })
  : createConfig({
      chains: [monadTestnet],
      connectors: [injected()],
      transports: { [monadTestnet.id]: http() },
      ssr: true,
    });

export const POV_ADDRESS = (process.env.NEXT_PUBLIC_POV_ADDRESS ?? "0x") as `0x${string}`;

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
