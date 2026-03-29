"use client"

import * as React from "react"
import { Label, Pie, PieChart, Sector } from "recharts"
import { type PieSectorDataItem } from "recharts/types/polar/Pie"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface InteractiveDonutChartProps {
  data: { label: string; value: number; color: string }[]
  totalLabel: string
  className?: string
}

export function InteractiveDonutChart({ data, totalLabel, className }: InteractiveDonutChartProps) {
  const [activeIndex, setActiveIndex] = React.useState(0)

  const chartData = React.useMemo(() => {
    return data.map((item, idx) => ({
      name: item.label,
      value: item.value,
      fill: item.color,
      index: idx,
    }))
  }, [data])

  const total = React.useMemo(() => {
    return data.reduce((sum, item) => sum + item.value, 0)
  }, [data])

  if (data.length === 0 || total === 0) {
    return (
      <div className="flex items-center justify-center py-8">
        <p className="text-sm text-muted-foreground">No data available</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <Select
          value={activeIndex.toString()}
          onValueChange={(val) => setActiveIndex(parseInt(val))}
        >
          <SelectTrigger className="w-[160px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {chartData.map((item, idx) => (
              <SelectItem key={idx} value={idx.toString()} className="text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: item.fill }}
                  />
                  {item.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-center">
        <PieChart width={240} height={240}>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={70}
            outerRadius={90}
            strokeWidth={0}
            onMouseEnter={(_, index) => setActiveIndex(index)}
            activeShape={(props: PieSectorDataItem) => {
              const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props
              return (
                <g>
                  <Sector
                    cx={cx}
                    cy={cy}
                    innerRadius={innerRadius}
                    outerRadius={(outerRadius as number) + 8}
                    startAngle={startAngle}
                    endAngle={endAngle}
                    fill={fill}
                  />
                  <Sector
                    cx={cx}
                    cy={cy}
                    innerRadius={(outerRadius as number) + 10}
                    outerRadius={(outerRadius as number) + 16}
                    startAngle={startAngle}
                    endAngle={endAngle}
                    fill={fill}
                    opacity={0.6}
                  />
                </g>
              )
            }}
          >
            <Label
              content={({ viewBox }) => {
                if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                  const activeData = chartData[activeIndex]
                  return (
                    <text
                      x={viewBox.cx}
                      y={viewBox.cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) - 8}
                        className="fill-foreground text-2xl font-bold"
                      >
                        {activeData.value.toLocaleString()}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy || 0) + 16}
                        className="fill-muted-foreground text-xs"
                      >
                        {totalLabel}
                      </tspan>
                    </text>
                  )
                }
              }}
            />
          </Pie>
        </PieChart>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mt-3">
        {chartData.map((item, idx) => (
          <button
            key={idx}
            onClick={() => setActiveIndex(idx)}
            className={`flex items-center gap-1.5 text-xs transition-opacity ${
              activeIndex === idx ? "opacity-100" : "opacity-50 hover:opacity-75"
            }`}
          >
            <div
              className="size-2 rounded-sm shrink-0"
              style={{ backgroundColor: item.fill }}
            />
            <span className="text-muted-foreground">
              {item.name} ({item.value})
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
