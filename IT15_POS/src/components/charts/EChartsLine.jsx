/* ============================================================
   FILE: EChartsLine.jsx
   PURPOSE: Apache ECharts line/area chart — animated, theme-aware.
   USAGE: <EChartsLine categories={['Mon','Tue']} series={[20,35]} height={220} area />
   ============================================================ */

import React, { useMemo, forwardRef } from 'react'
import ReactECharts from 'echarts-for-react'
import { getChartTheme, useResolvedTheme } from './chartTheme'

/**
 * @param {string[]} categories - X-axis labels
 * @param {number[]} series - Y values
 * @param {number} [height=220] - Chart height
 * @param {boolean} [area=true] - Show area fill under line
 * @param {string} [theme] - 'light' | 'dark'
 * @param {string} [lineColor] - Override line/area color (e.g. green for profit)
 * @param {React.Ref} ref - Optional ref for getEchartsInstance().getDataURL() (PDF export)
 */
export const EChartsLine = forwardRef(function EChartsLine({ categories = [], series = [], height = 220, area = true, theme = null, lineColor }, ref) {
  const resolvedTheme = useResolvedTheme()
  const th = useMemo(() => getChartTheme(theme || resolvedTheme), [theme, resolvedTheme])
  const color = lineColor || th.primary

  const option = useMemo(() => ({
    animation: true,
    animationDuration: 1000,
    animationEasing: 'cubicOut',
    grid: { left: 48, right: 24, top: 24, bottom: 36, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      boundaryGap: false,
      axisLabel: { color: th.text, fontSize: 11 },
      axisLine: { lineStyle: { color: th.gridBorder } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: th.text, fontSize: 11 },
      splitLine: { lineStyle: { color: th.splitLine, type: 'dashed' } },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series: [{
      type: 'line',
      data: series,
      smooth: true,
      symbol: 'circle',
      symbolSize: 8,
      lineStyle: { color, width: 2 },
      itemStyle: { color },
      areaStyle: area ? {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: lineColor ? lineColor.replace('0.9', '0.35') : 'rgba(167, 139, 250, 0.35)' },
            { offset: 1, color: lineColor ? lineColor.replace('0.9', '0.02') : 'rgba(167, 139, 250, 0.02)' },
          ],
        },
      } : undefined,
      animationDelay: (_, i) => i * 80,
    }],
    tooltip: {
      trigger: 'axis',
      backgroundColor: th.isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,27,45,0.95)',
      borderColor: th.gridBorder,
      textStyle: { color: th.isLight ? '#1e293b' : 'rgba(255,255,255,0.9)' },
    },
  }), [categories, series, th, area, color])

  return (
    <ReactECharts
      ref={ref}
      option={option}
      style={{ height: `${height}px`, width: '100%' }}
      opts={{ renderer: 'canvas' }}
      notMerge
      lazyUpdate
    />
  )
})
