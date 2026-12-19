import { createConfig, fallback, http } from "wagmi";
import { hardhat, monadTestnet } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";

// NEXT_PUBLIC_CHAIN=local -> yerel Hardhat düğümü (npx hardhat node), aksi halde Monad testnet.
const useLocal = process.env.NEXT_PUBLIC_CHAIN === "local";
export const activeChain = useLocal ? hardhat : monadTestnet;

// MetaMask: bilgisayarda eklentiyi açar; eklenti yoksa telefondaki MetaMask için QR gösterir.
// injected(): Rabby gibi diğer tarayıcı cüzdanları için yedek.
const connectors = [
  metaMask({
    dapp: {
      name: "GeoSnap",
      url: typeof window === "undefined" ? "http://localhost:3000" : window.location.origin,
    },
    analytics: { enabled: false },
  }),
  injected(),
];

/** Monad explorer'da adres/işlem linki */
export const explorer = (kind: "address" | "tx", id: string) =>
  activeChain.blockExplorers?.default.url ? `${activeChain.blockExplorers.default.url}/${kind}/${id}` : undefined;

export const config = useLocal
  ? createConfig({ chains: [hardhat], connectors, transports: { [hardhat.id]: http() }, ssr: true })
  : createConfig({
      chains: [monadTestnet],
      connectors,
      // Herkese açık RPC etkinlikte sık sık 429 veriyor; sırayla yedeklere geçer.
      transports: {
        [monadTestnet.id]: fallback([
          http(),
          http("https://rpc.ankr.com/monad_testnet"),
          http("https://monad-testnet.drpc.org"),
        ]),
      },
      ssr: true,
    });

export const POV_ADDRESS = (process.env.NEXT_PUBLIC_POV_ADDRESS ?? "0x") as `0x${string}`;

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
