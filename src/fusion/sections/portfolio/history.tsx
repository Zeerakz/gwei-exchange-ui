"use client"

/**
 * Net worth history: the desktop card ("Portfolio history") and the mobile block (change line, range chips, chart).
 * The chart is drawn from `useNetWorthHistory`. Live mode has no history endpoint yet, so the empty copy shows
 * "Portfolio history is not available yet." The chart colour follows the direction of the change (green up, red down).
 */
import { useState } from "react"

import { getMode, useNetWorthChange, useNetWorthHistory, type HistoryRange } from "@/fusion/data"
import { cn } from "@/fusion/lib/cn"
import { formatUsd } from "@/fusion/lib/format"
import { IconArrowDown, IconArrowUp, Segmented, Skeleton } from "@/fusion/ui"

import {
  HISTORY_EMPTY,
  RANGE_OPTIONS,
  buildChart,
  dayLabel,
  maskText,
  periodLabel,
  signedPct,
  signedUsd,
  type ChartModel,
} from "./util"

function historyEmptyCopy() {
  return getMode("portfolio") === "live" ? "Portfolio history is not available yet." : HISTORY_EMPTY
}

function ChartGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19h16M5 15l4-4 3 3 6-6" />
    </svg>
  )
}

/** The change line: arrow, "+$8.20 (+2.11%)" and the period. Green and red show only the direction. */
function ChangeLine({ range, hidden, mobile }: { range: HistoryRange; hidden: boolean; mobile?: boolean }) {
  const change = useNetWorthChange(range)
  if (!change) return null
  const colour = change.up ? "var(--up)" : "var(--down)"
  const text = `${signedUsd(change.amount, hidden)} ${signedPct(change.percent)}`.trim()
  const period = periodLabel(range, change.first.time)
  const Arrow = change.up ? IconArrowUp : IconArrowDown
  if (mobile) {
    return (
      <div className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1 whitespace-nowrap text-fu-15 font-semibold leading-5" style={{ color: colour }}>
          <Arrow size={14} strokeWidth={2.5} />
          {text}
        </span>
        <span className="text-fu-13 text-fu-text-2">{period}</span>
      </div>
    )
  }
  return (
    <span className="flex h-5 items-center gap-2 whitespace-nowrap text-fu-14 leading-5">
      <span className="flex items-center gap-1 font-semibold" style={{ color: colour }}>
        <Arrow size={14} strokeWidth={2.5} />
        {text}
      </span>
      <span className="text-fu-text-2">{period}</span>
    </span>
  )
}

/**
 * The 1D, 1W and All chips. While the history loads they stay live but show no selection and the normal text colour, as the
 * loading boards draw them (a dimmed or disabled chip row reads as broken).
 */
function RangeChips({ range, onRange, mobile, loading }: { range: HistoryRange; onRange: (r: HistoryRange) => void; mobile?: boolean; loading?: boolean }) {
  return (
    <Segmented
      aria-label="History range"
      size={mobile ? "mobile-sm" : "sm"}
      value={loading ? ("" as HistoryRange) : range}
      onValueChange={onRange}
      options={RANGE_OPTIONS}
      itemClassName={cn(loading && "text-fu-text", mobile ? "min-w-10" : "font-semibold text-fu-13")}
    />
  )
}

interface PlotProps {
  chart: ChartModel
  up: boolean
  mobile: boolean
  hover: number | null
  onHover?: (index: number | null) => void
  tipText: string
  label: string
}

/** The line, the area, the start line, the last dot, the hover columns, the tooltip and the date row. */
function Plot({ chart, up, mobile, hover, onHover, tipText, label }: PlotProps) {
  const colour = up ? "var(--up)" : "var(--down)"
  const hoverX = hover !== null ? chart.xs[hover] : 0
  const hoverY = hover !== null ? chart.ys[hover] : 0
  const gradientId = mobile ? "nwfill-m" : "nwfill"
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", mobile ? "gap-1" : "gap-2")}>
      <div className={cn("flex min-h-0 gap-2", mobile ? "h-28 flex-none" : "flex-1")}>
        <div role="img" aria-label={label} onMouseLeave={() => onHover?.(null)} className={cn("relative min-w-0 flex-1", !mobile && "cursor-crosshair")}>
          {/* Mobile: the line runs to the 16px page edges, the same as the rest of the page. */}
          <div className={cn("absolute inset-y-1.5", mobile ? "inset-x-0" : "inset-x-1.5")}>
            <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-[var(--guide-soft)]" style={{ top: `${chart.startTop}%` }} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute left-0 top-0 h-full w-full overflow-visible">
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: colour }} stopOpacity="0.14" />
                  <stop offset="1" style={{ stopColor: colour }} stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={chart.area} fill={`url(#${gradientId})`} />
              <polyline points={chart.line} fill="none" style={{ stroke: colour }} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <div aria-hidden="true" className="absolute left-full h-2 w-2 -ml-1 -mt-1 rounded-fu-round" style={{ top: `${chart.lastTop}%`, background: colour }} />
            {!mobile &&
              chart.columns.map((c, i) => (
                <div key={i} onMouseEnter={() => onHover?.(i)} className="absolute bottom-0 top-0" style={{ left: `${c.left}%`, width: `${c.width}%` }} />
              ))}
            {!mobile && hover !== null && (
              <>
                <div aria-hidden="true" className="pointer-events-none absolute bottom-0 top-0 w-px bg-[var(--guide-soft)]" style={{ left: `${hoverX}%` }} />
                <div aria-hidden="true" className="pointer-events-none absolute -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-fu-round" style={{ left: `${hoverX}%`, top: `${hoverY}%`, background: colour }} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 flex h-7 items-center whitespace-nowrap rounded-fu-input bg-fu-chip px-3 text-fu-13 font-semibold"
                  style={{ left: `${hoverX}%`, transform: hoverX > 65 ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
                >
                  {tipText}
                </div>
              </>
            )}
          </div>
        </div>
        {!mobile && (
          <div aria-hidden="true" className="relative w-12 flex-none">
            <div className="absolute inset-x-0 inset-y-1.5">
              {chart.ticks.map((t, i) => (
                <span key={i} className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-fu-12 text-fu-text-2" style={{ top: `${t.top}%` }}>
                  {t.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <div aria-hidden="true" className={cn("flex flex-none gap-2", mobile ? "h-4" : "h-5")}>
        <div className="relative min-w-0 flex-1">
          <div className={cn("absolute inset-y-0", mobile ? "inset-x-0" : "inset-x-1.5")}>
            {chart.dates.map((d, i) => (
              <span
                key={i}
                className={cn("absolute top-0 whitespace-nowrap text-fu-text-2", mobile ? "text-fu-13 leading-4" : "text-fu-12 leading-5")}
                style={{ left: `${d.left}%`, transform: `translateX(${d.tx})` }}
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>
        {!mobile && <div className="w-12 flex-none" />}
      </div>
    </div>
  )
}

function useHistoryView(range: HistoryRange, hidden: boolean, mobile: boolean) {
  const history = useNetWorthHistory(range)
  const change = useNetWorthChange(range)
  const points = history.data ?? []
  const chart = buildChart(points, { mobile, range, hidden })
  return { history, change, points, chart }
}

export interface HistoryProps {
  range: HistoryRange
  onRange: (range: HistoryRange) => void
  hidden: boolean
  /** The balances state of the page. `error` shows "Not available", `loading` shows skeletons. */
  status: "loading" | "error" | "loaded"
}

/** Desktop card "Portfolio history" (G-Portfolio). */
export function HistoryCard({ range, onRange, hidden, status }: HistoryProps) {
  const { history, change, points, chart } = useHistoryView(range, hidden, false)
  const [hover, setHover] = useState<number | null>(null)
  const hasChart = !!chart && !!change
  const loading = status === "loading" || (status === "loaded" && history.isPending)
  const unavailable = status === "error" || (history.isError && !history.data)

  let body: React.ReactNode
  if (loading) {
    body = (
      <div className="relative min-h-0 flex-1">
        <div aria-hidden="true" className="absolute left-1.5 right-[54px] top-1/2 border-t border-dashed border-[var(--guide-soft)]" />
      </div>
    )
  } else if (unavailable) {
    body = <div className="flex min-h-0 flex-1 items-center justify-center text-fu-14 text-fu-text-2">Not available</div>
  } else if (!hasChart) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center text-fu-text-2">
        <ChartGlyph />
        <span className="text-fu-14 leading-5">{historyEmptyCopy()}</span>
      </div>
    )
  } else {
    const h = hover !== null && hover < points.length ? hover : null
    const tip = h !== null ? `${maskText(hidden, formatUsd(points[h].usd))} · ${dayLabel(points[h].time, true)}` : ""
    body = (
      <Plot chart={chart} up={change.up} mobile={false} hover={h} onHover={setHover} tipText={tip} label={`Net worth over ${periodLabel(range, change.first.time)}`} />
    )
  }

  const showChips = loading || (hasChart && !unavailable)
  const h = hasChart && hover !== null && hover < points.length ? hover : null
  return (
    <section aria-label="Portfolio history" className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-fu-panel bg-fu-panel p-5">
      <div className="flex h-11 flex-none items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-fu-16 font-bold leading-5">Portfolio history</span>
          {loading ? (
            <Skeleton w={160} h={14} faint className="mt-1.5" />
          ) : hasChart && !unavailable ? (
            h !== null ? (
              <span className="flex h-5 items-center gap-2 whitespace-nowrap text-fu-14 leading-5">
                <span className="font-bold">{maskText(hidden, formatUsd(points[h].usd))}</span>
                <span className="text-fu-text-2">{dayLabel(points[h].time, true)}</span>
              </span>
            ) : (
              <ChangeLine range={range} hidden={hidden} />
            )
          ) : null}
        </div>
        {showChips && <RangeChips range={range} onRange={onRange} loading={loading} />}
      </div>
      {body}
    </section>
  )
}

/** Mobile block: change line and period, range chips, chart. With no history it shows the empty panel. */
export function MobileHistory({ range, onRange, hidden, status }: HistoryProps) {
  const { history, change, chart } = useHistoryView(range, hidden, true)
  const hasChart = !!chart && !!change
  const loading = status === "loading" || (status === "loaded" && history.isPending)
  const unavailable = status === "error" || (history.isError && !history.data)

  if (!loading && !unavailable && !hasChart) {
    return (
      <div className="mt-1 flex h-[148px] flex-none flex-col items-center justify-center gap-2 rounded-fu-panel bg-fu-panel text-center text-fu-text-2">
        <ChartGlyph />
        <span className="px-6 text-fu-15 leading-5">{historyEmptyCopy()}</span>
      </div>
    )
  }
  if (unavailable) {
    return <div className="box-border flex h-[180px] flex-none items-center justify-center pt-1 text-fu-15 text-fu-text-2">Not available</div>
  }
  return (
    <div className="flex flex-none flex-col gap-1 pt-1">
      <div className="flex h-11 items-center justify-between gap-2">
        {loading ? <Skeleton w={140} h={14} faint /> : <ChangeLine range={range} hidden={hidden} mobile />}
        <RangeChips range={range} onRange={onRange} mobile loading={loading} />
      </div>
      {loading || !hasChart ? (
        <>
          <div className="relative h-28">
            {loading && <div aria-hidden="true" className="absolute left-1.5 right-1.5 top-1/2 border-t border-dashed border-[var(--guide-soft)]" />}
          </div>
          <div className="h-4" />
        </>
      ) : (
        <Plot chart={chart} up={change.up} mobile hover={null} tipText="" label={`Net worth over ${periodLabel(range, change.first.time)}`} />
      )}
    </div>
  )
}

