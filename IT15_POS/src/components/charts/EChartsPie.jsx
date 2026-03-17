/* ============================================================
   FILE: EChartsPie.jsx
   PURPOSE: Apache ECharts pie/doughnut chart — animated, theme-aware.
   USAGE: <EChartsPie data={[{ name: 'Basic', value: 40 }, { name: 'Premium', value: 35 }]} height={260} />
   ============================================================ */

import React, { useMemo, forwardRef } from 'react'
import ReactECharts from 'echarts-for-react'
import { getChartTheme, useResolvedTheme } from './chartTheme'

/**
 * @param {{ name: string, value: number }[]} data - Pie segments
 * @param {number} [height=260] - Chart height
 * @param {string} [theme] - 'light' | 'dark'
 * @param {boolean} [donut=true] - Center hole for doughnut style
 * @param {React.Ref} ref - Optional ref for getEchartsInstance().getDataURL() (PDF export)
 */
export const EChartsPie = forwardRef(function EChartsPie({ data = [], height = 260, theme = null, donut = true }, ref) {
  const resolvedTheme = useResolvedTheme()
  const th = useMemo(() => getChartTheme(theme || resolvedTheme), [theme, resolvedTheme])

  const option = useMemo(() => ({
    animation: true,
    animationDuration: 800,
    animationEasing: 'cubicOut',
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c}%',
      backgroundColor: th.isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,27,45,0.95)',
      borderColor: th.gridBorder,
      textStyle: { color: th.isLight ? '#1e293b' : 'rgba(255,255,255,0.9)' },
    },
    series: [{
      type: 'pie',
      radius: donut ? ['42%', '70%'] : '70%',
      center: ['50%', '50%'],
      data: data.map((d, i) => ({
        name: d.name,
        value: d.value,
        itemStyle: { color: th.palette[i % th.palette.length] },
      })),
      emphasis: {
        itemStyle: { shadowBlur: 12, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.2)' },
        label: { show: true, fontSize: 13, fontWeight: 600 },
      },
      label: {
        color: th.text,
        fontSize: 11,
        formatter: '{b}\n{c}%',
      },
      labelLine: { lineStyle: { color: th.splitLine } },
      animationType: 'scale',
      animationEasing: 'elasticOut',
      animationDelay: (_, i) => i * 100,
    }],
  }), [data, th, donut])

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
