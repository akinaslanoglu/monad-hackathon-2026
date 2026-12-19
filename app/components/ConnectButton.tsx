"use client";

import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { activeChain } from "@/lib/config";
import { short } from "@/lib/vibe";

export function ConnectButton() {
  const { address, chainId, isConnected } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  if (!isConnected) {
    return (
      <button
        className="btn-primary"
        disabled={connect.isPending}
        onClick={() => connect.mutate({ connector: connectors[0], chainId: activeChain.id })}
      >
        {connect.isPending ? "Bağlanıyor…" : "Cüzdan Bağla"}
      </button>
    );
  }

  if (chainId !== activeChain.id) {
    return (
      <button className="btn-warn" onClick={() => switchChain.mutate({ chainId: activeChain.id })}>
        {activeChain.name} ağına geç
      </button>
    );
  }

  return (
    <button className="btn-ghost" title="Bağlantıyı kes" onClick={() => disconnect.mutate()}>
      🟢 {short(address!)}
    </button>
  );
}
