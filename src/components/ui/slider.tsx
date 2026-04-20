"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@/lib/utils"

interface SliderProps extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  maxValue?: number;
}

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, value: propValue, defaultValue: propDefaultValue, onValueChange: propOnValueChange, maxValue, ...props }, ref) => {
  const markers = [0, 25, 50, 75, 100]

  const [internalValue, setInternalValue] = React.useState<number[]>(() => propValue ?? propDefaultValue ?? [markers[0]])

  const handleValueChange = (newValue: number[]) => {
    if (propValue === undefined) {
      setInternalValue(newValue)
    }
    propOnValueChange?.(newValue)
  }

  const handlePercentageClick = (percent: number) => {
    if (maxValue !== undefined) {
      const actualValue = (maxValue * percent) / 100;
      handleValueChange([actualValue]);
    } else {
      handleValueChange([percent]);
    }
  }

  return (
    <div className="relative w-full h-6">
      <SliderPrimitive.Root
        ref={ref}
        className={cn(
          "relative flex w-full touch-none select-none items-center",
          className
        )}
        {...props}
        value={propValue ?? internalValue}
        onValueChange={handleValueChange}
      >
        {/* Track */}
        <SliderPrimitive.Track className="relative z-0 h-1 w-full grow overflow-hidden rounded-full bg-card3">
          <SliderPrimitive.Range className="absolute h-full bg-gold" />
        </SliderPrimitive.Track>

        {/* Marker titik hitam */}
        <div className="z-1 pointer-events-none absolute left-0 top-1/2 h-2 w-full -translate-y-1/2">
          {markers.map((percent) => (
            <span
              key={percent}
              className="border-3 absolute h-2 w-2 -translate-x-1/2 bg-card2"
              style={{ left: `${percent}%` }}
            />
          ))}
        </div>

        {/* Thumb */}
        <SliderPrimitive.Thumb className="border-1 z-20 block h-4 w-4 rounded-full border-primary bg-gold ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" />
      </SliderPrimitive.Root>

      {/* Label Persentase */}
      <div className="pointer-events-auto absolute left-0 top-3 z-20 h-4 w-full px-2">
        {markers.map((percent) => {
          let transformClass = "-translate-x-1/3"
          if (percent === 0) transformClass = ""
          if (percent === 100) transformClass = "-translate-x-full"

          return (
            <button
              key={percent}
              onClick={() => handlePercentageClick(percent)}
              className={cn(
                "absolute text-xs text-gray-400 hover:text-gray-300 focus:outline-none",
                transformClass
              )}
              style={{ left: `${percent}%` }}
            >
              {percent}%
            </button>
          )
        })}
      </div>
    </div>
  )
})
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
