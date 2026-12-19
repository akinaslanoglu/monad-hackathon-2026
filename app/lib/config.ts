import { createConfig, http } from "wagmi";
import { hardhat, monadTestnet } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";
import { activeChain, monadTransport, useLocal } from "./chain";

export { activeChain };

// MetaMask: bilgisayarda eklentiyi açar; eklenti yoksa telefondaki MetaMask için QR gösterir.
// Eklenti varsa doğrudan ona bağlanılır; iki hesap birden yalnızca böyle kullanılabiliyor.
// injected(): Rabby gibi diğer tarayıcı cüzdanları için yedek.
const connectors = [
  injected({ target: "metaMask" }),
  metaMask({
    dapp: {
      name: "GeoSnap",
      url: typeof window === "undefined" ? "http://localhost:3000" : window.location.origin,
    },
    analytics: { enabled: false },
  }),
  injected(),
];

/** Eklenti kuruluysa onu, değilse telefondaki MetaMask'a QR ile bağlananı seçer. */
export function pickMetaMask<C extends { type: string; id: string }>(all: readonly C[]): C {
  const extension = (window as { ethereum?: { isMetaMask?: boolean } }).ethereum?.isMetaMask;
  return all.find((c) => (extension ? c.type === "injected" && c.id === "metaMask" : c.type === "metaMask")) ?? all[0];
}

/** Monad explorer'da adres/işlem linki */
export const explorer = (kind: "address" | "tx", id: string) =>
  activeChain.blockExplorers?.default.url ? `${activeChain.blockExplorers.default.url}/${kind}/${id}` : undefined;

export const config = useLocal
  ? createConfig({ chains: [hardhat], connectors, transports: { [hardhat.id]: http() }, ssr: true })
  : createConfig({
      chains: [monadTestnet],
      connectors,
      transports: { [monadTestnet.id]: monadTransport },
      ssr: true,
    });

export const POV_ADDRESS = (process.env.NEXT_PUBLIC_POV_ADDRESS ?? "0x") as `0x${string}`;

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
