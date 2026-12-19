"use client";

import { ExternalLink, LogOut, Wallet } from "lucide-react";
import { formatEther } from "viem";
import { useMutation } from "@tanstack/react-query";
import { useBalance, useConnect, useConnection, useConnectors, useDisconnect, useSignMessage, useSwitchChain } from "wagmi";
import { activeChain, explorer, pickMetaMask } from "@/lib/config";
import { loginMessage } from "@/lib/game";
import { call, useGame, useRefreshGame } from "@/lib/store";
import { short } from "@/lib/vibe";
import { Button } from "./ui";

const METAMASK_DOWNLOAD = "https://metamask.io/download/";

/** MON bakiyesini 4 ondalıkla gösterir: Monad hızında değiştiğini jüri canlı görür. */
const mon = (wei: bigint) => Number(formatEther(wei)).toLocaleString("tr-TR", { maximumFractionDigits: 4 });

/** Cüzdan kütüphanesi uzun hata döker; kısa hali varsa o gösterilir. */
const reasonOf = (e: Error) => ("shortMessage" in e && typeof e.shortMessage === "string" ? e.shortMessage : e.message).slice(0, 160);

export function WalletButton() {
  const { address, chainId, isConnected } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  const balance = useBalance({
    address,
    chainId: activeChain.id,
    query: { enabled: !!address && chainId === activeChain.id, refetchInterval: 2000 },
  });

  // Bağlanmak adresi gösterir, imza ise cüzdanın gerçekten bu kişide olduğunu kanıtlar.
  const game = useGame().data;
  const refresh = useRefreshGame();
  const { mutateAsync: sign } = useSignMessage();
  const login = useMutation({
    mutationFn: async () => {
      const signature = await sign({ message: loginMessage(window.location.host, address!, game!.nonce) });
      await call("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address, signature }) });
    },
    onSettled: refresh,
  });
  const logout = async () => {
    disconnect.mutate();
    await call("/api/session", { method: "DELETE" }).finally(refresh);
  };

  // Hesap eklendikten sonra bilgileri "Hesaplar" ekranındadır.
  if (game?.wallet || game?.openLogin) return null;

  if (!isConnected) {
    return (
      <div>
        <Button
          className="w-full"
          disabled={connect.isPending}
          onClick={() => connect.mutate({ connector: pickMetaMask(connectors), chainId: activeChain.id })}
        >
          <Wallet size={16} strokeWidth={1.75} aria-hidden />
          <span className="max-lg:sr-only">{connect.isPending ? "MetaMask açılıyor" : "MetaMask ile bağlan"}</span>
        </Button>
        {connect.error && (
          <p role="alert" className="mt-2 text-xs leading-4 text-bad">
            {/rejected|denied/i.test(connect.error.message) ? (
              "Bağlantı MetaMask’ta reddedildi"
            ) : (
              <>
                MetaMask’a bağlanılamadı.{" "}
                <a className="underline" href={METAMASK_DOWNLOAD} target="_blank" rel="noreferrer">
                  MetaMask’ı kur
                </a>
              </>
            )}
          </p>
        )}
      </div>
    );
  }

  if (chainId !== activeChain.id) {
    return (
      <div>
        <Button className="w-full" disabled={switchChain.isPending} onClick={() => switchChain.mutate({ chainId: activeChain.id })}>
          {switchChain.isPending ? "MetaMask'ta onayla" : `${activeChain.name} ağına geç`}
        </Button>
        {switchChain.error && <p role="alert" className="mt-2 text-xs leading-4 text-bad">Ağ değiştirilemedi, MetaMask’tan tekrar dene</p>}
      </div>
    );
  }

  if (game && game.wallet !== address) {
    return (
      <div>
        <Button className="w-full" disabled={login.isPending} onClick={() => login.mutate()}>
          <Wallet size={16} strokeWidth={1.75} aria-hidden />
          <span className="max-lg:sr-only">{login.isPending ? "MetaMask'ta imzala" : "Cüzdanı doğrula"}</span>
        </Button>
        {login.error && (
          <p role="alert" className="mt-2 text-xs leading-4 text-bad">
            {/rejected|denied/i.test(login.error.message) ? "İmza MetaMask'ta reddedildi" : `Cüzdan doğrulanamadı: ${reasonOf(login.error)}`}
          </p>
        )}
      </div>
    );
  }

  const addressUrl = explorer("address", address!);
  return (
    <div className="flex items-center gap-2">
      <a
        href={addressUrl}
        target="_blank"
        rel="noreferrer"
        title="Monad explorer'da gör"
        className="flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink hover:bg-raised"
      >
        <span className="tabular-nums max-lg:sr-only">{short(address!)}</span>
        <span className="font-medium tabular-nums text-tq">
          {balance.data ? `${mon(balance.data.value)} MON` : "… MON"}
        </span>
        {addressUrl && <ExternalLink size={14} strokeWidth={1.75} className="shrink-0 text-faint max-lg:hidden" aria-hidden />}
      </a>
      <Button kind="quiet" className="px-3" title="Bağlantıyı kes" aria-label="Bağlantıyı kes" onClick={logout}>
        <LogOut size={16} strokeWidth={1.75} aria-hidden />
      </Button>
    </div>
  );
}
