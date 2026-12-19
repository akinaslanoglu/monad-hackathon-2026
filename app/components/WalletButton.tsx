"use client";

import { LogOut, Wallet } from "lucide-react";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { activeChain } from "@/lib/config";
import { short } from "@/lib/vibe";
import { Button } from "./ui";

export function WalletButton() {
  const { address, chainId, isConnected } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  if (!isConnected) {
    return (
      <div>
        <Button
          className="w-full"
          disabled={connect.isPending}
          onClick={() => connect.mutate({ connector: connectors[0], chainId: activeChain.id })}
        >
          <Wallet size={16} strokeWidth={1.75} aria-hidden />
          <span className="max-lg:sr-only">{connect.isPending ? "Bağlanıyor" : "Cüzdan bağla"}</span>
        </Button>
        {connect.error && (
          <p role="alert" className="mt-2 text-xs leading-4 text-bad">
            {/provider not found/i.test(connect.error.message) ? "Tarayıcıda cüzdan bulunamadı" : "Cüzdan bağlanamadı"}
          </p>
        )}
      </div>
    );
  }

  if (chainId !== activeChain.id) {
    return (
      <Button className="w-full" onClick={() => switchChain.mutate({ chainId: activeChain.id })}>
        {activeChain.name} ağına geç
      </Button>
    );
  }

  return (
    <Button kind="quiet" className="w-full" title="Bağlantıyı kes" onClick={() => disconnect.mutate()}>
      <span className="tabular-nums max-lg:sr-only">{short(address!)}</span>
      <LogOut size={16} strokeWidth={1.75} aria-hidden />
    </Button>
  );
}
