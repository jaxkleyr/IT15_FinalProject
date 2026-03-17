/* ============================================================
   FILE: EChartsBar.jsx
   PURPOSE: Apache ECharts bar chart — animated, theme-aware, purple aesthetic.
   USAGE: <EChartsBar categories={['Jan','Feb']} series={[32, 48]} height={260} />
   ============================================================ */

import React, { useMemo, forwardRef } from 'react'
import ReactECharts from 'echarts-for-react'
import { getChartTheme, useResolvedTheme } from './chartTheme'

/**
 * @param {string[]} categories - X-axis labels
 * @param {number[]} series - Bar values (one series) or { name, data }[] for multiple
 * @param {number} [height=260] - Chart height in px
 * @param {string} [theme] - 'light' | 'dark' (default: from document data-theme)
 * @param {string} [valueFormatter] - e.g. '₱%s' or '%s%'
 * @param {React.Ref} ref - Optional ref to get ECharts instance (e.g. ref.current.getEchartsInstance().getDataURL() for PDF export)
 */
export const EChartsBar = forwardRef(function EChartsBar({ categories = [], series = [], height = 260, theme = null, valueFormatter = '' }, ref) {
  const resolvedTheme = useResolvedTheme()
  const th = useMemo(() => getChartTheme(theme || resolvedTheme), [theme, resolvedTheme])

  const option = useMemo(() => {
    const isMulti = series.length > 0 && typeof series[0] === 'object' && series[0].name !== undefined
    const singleData = !isMulti ? (Array.isArray(series) ? series : []) : null
    const multiSeries = isMulti ? series : null

    return {
      animation: true,
      animationDuration: 800,
      animationEasing: 'cubicOut',
      grid: { left: 48, right: 24, top: 24, bottom: 36, containLabel: true },
      xAxis: {
        type: 'category',
        data: categories,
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
      series: singleData
        ? [{
            type: 'bar',
            data: singleData,
            itemStyle: {
              color: {
                type: 'linear',
                x: 0, y: 0, x2: 0, y2: 1,
                colorStops: th.primaryGradient,
              },
              borderRadius: [6, 6, 0, 0],
            },
            emphasis: { itemStyle: { color: th.primary } },
            barWidth: '52%',
            barGap: '30%',
            animationDelay: (_, i) => i * 60,
          }]
        : (multiSeries || []).map((s, idx) => ({
            type: 'bar',
            name: s.name,
            data: s.data,
            itemStyle: {
              color: th.palette[idx % th.palette.length],
              borderRadius: [6, 6, 0, 0],
            },
            barWidth: multiSeries.length > 1 ? '35%' : '52%',
            barGap: multiSeries.length > 1 ? '20%' : '30%',
            animationDelay: (_, i) => i * 50 + idx * 80,
          })),
      tooltip: {
        trigger: 'axis',
        backgroundColor: th.isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,27,45,0.95)',
        borderColor: th.gridBorder,
        textStyle: { color: th.isLight ? '#1e293b' : 'rgba(255,255,255,0.9)' },
        formatter: valueFormatter ? (params) => {
          const p = Array.isArray(params) ? params[0] : params
          const val = p.value
          return `${p.name}<br/>${valueFormatter.replace('%s', val)}`
        } : null,
      },
    }
  }, [categories, series, th, valueFormatter])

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
