"use client"

import { useConnection, usePresets, useReconnect } from "../data"
import type { ConnectionState } from "../data/contracts"
import { cn } from "../lib/cn"
import { overlays } from "../state/overlays"
import { StatusTicker } from "../sections/markets/ticker"
import { IconDiscord, IconSliders, IconTelegram, IconX } from "../ui"
import { SOCIAL_LINKS } from "./links"

function DocsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z" />
      <path d="M14 3.5V8h4M9 12.5h6M9 16h6" />
    </svg>
  )
}

/** "Live", "Reconnecting" or "Offline. Prices paused." with the "Reconnect" button. Prices go grey when it is not live. */
export function ConnectionStatus({ state }: { state: ConnectionState | undefined }) {
  const reconnect = useReconnect()
  if (!state) return null
  if (state.status === "live") {
    return (
      <span role="status" className="flex items-center gap-2 font-semibold text-fu-text">
        <span className="h-2 w-2 rounded-fu-round bg-fu-up" />
        Live
      </span>
    )
  }
  if (state.status === "reconnecting") {
    return (
      <span role="status" className="flex items-center gap-2 whitespace-nowrap font-semibold text-fu-text">
        <span aria-hidden="true" className="fu-spin box-border h-3 w-3 flex-none rounded-fu-round border-2 border-fu-hover" style={{ borderTopColor: "var(--text-2)" }} />
        Reconnecting
      </span>
    )
  }
  return (
    <span role="status" className="flex items-center gap-2 whitespace-nowrap font-semibold text-fu-text">
      <span aria-hidden="true" className="box-border h-2 w-2 flex-none rounded-fu-round border-[1.5px] border-fu-text-2" />
      Offline. Prices paused.
      <button
        type="button"
        onClick={() => reconnect.mutate()}
        className="-ml-1 h-6 rounded-fu-pill bg-transparent px-1 text-fu-12 font-semibold text-fu-text underline underline-offset-[3px]"
      >
        Reconnect
      </button>
    </span>
  )
}

function PresetChip() {
  const presets = usePresets().data
  const active = presets ? presets.presets[presets.activeIndex] : null
  if (!active) return null
  return (
    <button
      type="button"
      onClick={() => overlays.open("presets", {})}
      aria-haspopup="dialog"
      aria-label={`Trading preset: ${active.name}. Open presets`}
      className="flex h-6 flex-none items-center gap-1.5 whitespace-nowrap rounded-fu-pill bg-transparent pl-2 pr-2.5 text-fu-12 font-semibold text-fu-text hover:bg-fu-hover"
    >
      <span className="flex text-fu-text-2">
        <IconSliders size={14} />
      </span>
      {active.name}
    </button>
  )
}

const LINK_CLASS = "flex h-6 w-6 items-center justify-center rounded-fu-pill text-fu-text-2 hover:bg-fu-hover hover:text-fu-text"

/**
 * Desktop status bar: 32px. Connection, the trading preset chip, the ticker and the links. Hidden below 1024px
 * (mobile shows a pill above the tab bar when the connection is not live).
 */
export function StatusBar({ className }: { className?: string }) {
  const connection = useConnection().data
  const live = connection?.status === "live"
  return (
    <footer className={cn("hidden h-8 flex-none items-center justify-between gap-4 overflow-hidden pl-6 pr-4 text-fu-12 text-fu-text-2 lg:flex", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-6 overflow-hidden">
        <span className="flex flex-none items-center"><ConnectionStatus state={connection} /></span>
        <PresetChip />
        <StatusTicker live={live} />
      </div>
      <div className="flex flex-none items-center gap-1">
        {SOCIAL_LINKS.x && (
          <a href={SOCIAL_LINKS.x} target="_blank" rel="noopener noreferrer" aria-label="Gwei on X" className={LINK_CLASS}>
            <IconX size={14} />
          </a>
        )}
        {SOCIAL_LINKS.telegram && (
          <a href={SOCIAL_LINKS.telegram} target="_blank" rel="noopener noreferrer" aria-label="Gwei on Telegram" className={LINK_CLASS}>
            <IconTelegram size={14} />
          </a>
        )}
        {SOCIAL_LINKS.discord && (
          <a href={SOCIAL_LINKS.discord} target="_blank" rel="noopener noreferrer" aria-label="Gwei on Discord" className={LINK_CLASS}>
            <IconDiscord size={14} />
          </a>
        )}
        {SOCIAL_LINKS.docs && (
          <a href={SOCIAL_LINKS.docs} target="_blank" rel="noopener noreferrer" aria-label="Gwei docs" className={LINK_CLASS}>
            <DocsIcon />
          </a>
        )}
      </div>
    </footer>
  )
}
