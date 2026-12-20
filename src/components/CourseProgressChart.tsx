/**
 * 课程进度图（按学科聚合 + 下钻到课程）。
 *
 * 旧实现把 74 门课直接塞进一张固定高度的横向柱状图，每门课不足 3px。
 * 这里改为：
 *   1. 默认按 12 个学科聚合（已答对 / 已掌握 两条柱，百分比口径）；
 *   2. 点击学科柱或下方学科按钮下钻到该学科的课程明细，高度随课程数动态增长；
 *   3. 图表外提供可键盘操作的学科/课程按钮与「返回全部学科」。
 *
 * 口径：已答对 = 最近一次答对（isSolved / lastCorrect）；
 *      已掌握 = 连续答对 ≥2 次（isMasteredRecord，全站唯一口径）。
 */

import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import type { Domain, ExerciseMastery } from '../types';
import type { CatalogCourse } from '../store/contentStore';
import { isMasteredRecord } from '../store/studyState';
import { escapeHtml } from '../utils/markdownSafety';
import './CourseProgressChart.css';

export interface CourseProgressChartProps {
  courses: CatalogCourse[];
  domains: Domain[];
  mastery: Record<string, ExerciseMastery>;
  theme?: 'dark' | 'light';
  className?: string;
}

interface ProgressDatum {
  id: string;
  title: string;
  color: string;
  total: number;
  solved: number;
  mastered: number;
  solvedPct: number;
  masteredPct: number;
}

function toDatum(id: string, title: string, color: string, total: number, solved: number, mastered: number): ProgressDatum {
  return {
    id,
    title,
    color,
    total,
    solved,
    mastered,
    solvedPct: total ? Number(((solved / total) * 100).toFixed(1)) : 0,
    masteredPct: total ? Number(((mastered / total) * 100).toFixed(1)) : 0,
  };
}

const THEME = {
  dark: {
    text: '#dff1ff',
    muted: '#8fb8e6',
    axis: 'rgba(148,197,255,0.35)',
    split: 'rgba(148,197,255,0.12)',
    tooltipBg: 'rgba(10,26,48,0.94)',
    tooltipBorder: 'rgba(79,172,254,0.4)',
    tooltipText: '#dff1ff',
    label: '#bfe0ff',
    solvedAlpha: '99',
    masteredAlpha: '',
  },
  light: {
    text: '#1f2733',
    muted: '#5b6779',
    axis: '#d5dbe8',
    split: '#eef2f8',
    tooltipBg: '#ffffff',
    tooltipBorder: '#e6eaf2',
    tooltipText: '#1f2733',
    label: '#334155',
    solvedAlpha: '80',
    masteredAlpha: '',
  },
} as const;

function buildOption(
  rows: ProgressDatum[],
  theme: 'dark' | 'light',
  kind: 'domain' | 'course',
): Record<string, unknown> {
  const t = THEME[theme];
  const left = kind === 'course' ? 148 : 126;
  const data = rows.map((r) => ({
    value: r.solvedPct,
    solvedPct: r.solvedPct,
    masteredPct: r.masteredPct,
    solved: r.solved,
    mastered: r.mastered,
    total: r.total,
    id: r.id,
    title: r.title,
    itemStyle: { color: `${r.color}${t.solvedAlpha}`, borderRadius: [0, 5, 5, 0] },
  }));
  const masteredData = rows.map((r) => ({
    value: r.masteredPct,
    solvedPct: r.solvedPct,
    masteredPct: r.masteredPct,
    solved: r.solved,
    mastered: r.mastered,
    total: r.total,
    id: r.id,
    title: r.title,
    itemStyle: { color: `${r.color}${t.masteredAlpha}`, borderRadius: [0, 5, 5, 0] },
  }));

  return {
    backgroundColor: 'transparent',
    animationDuration: 350,
    legend: {
      top: 0,
      right: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: t.muted, fontSize: 11 },
      data: ['已答对', '已掌握（连续答对 ≥2）'],
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.tooltipText, fontSize: 12 },
      formatter: (params: { data?: Record<string, unknown> }[]) => {
        const d = params[0]?.data ?? {};
        const title = escapeHtml(String(d.title ?? ''));
        const total = Number(d.total ?? 0);
        const solved = Number(d.solved ?? 0);
        const mastered = Number(d.mastered ?? 0);
        const rate = total ? Math.round((mastered / total) * 1000) / 10 : 0;
        return (
          `<div style="font-weight:700;margin-bottom:4px">${title}</div>` +
          `已答对：${solved} / ${total} 题（${d.solvedPct ?? 0}%）<br/>` +
          `已掌握（连续答对 ≥2）：${mastered} 题（${rate}%）`
        );
      },
    },
    grid: { left, right: 42, top: 30, bottom: 8, containLabel: false },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLine: { lineStyle: { color: t.axis } },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: t.split } },
      axisLabel: { color: t.muted, fontSize: 10, formatter: '{value}%' },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: rows.map((r) => r.title),
      axisLine: { lineStyle: { color: t.axis } },
      axisTick: { show: false },
      axisLabel: {
        color: t.label,
        fontSize: kind === 'course' ? 11 : 11.5,
        width: left - 14,
        overflow: 'truncate',
      },
    },
    series: [
      {
        name: '已答对',
        type: 'bar',
        barWidth: kind === 'course' ? 9 : 8,
        barGap: '30%',
        data,
        label: {
          show: kind === 'domain',
          position: 'right',
          color: t.muted,
          fontSize: 10,
          formatter: (p: { data?: Record<string, unknown> }) => `${p.data?.solvedPct ?? 0}%`,
        },
      },
      {
        name: '已掌握（连续答对 ≥2）',
        type: 'bar',
        barWidth: kind === 'course' ? 9 : 8,
        data: masteredData,
        label: {
          show: kind === 'domain',
          position: 'right',
          color: t.label,
          fontSize: 10,
          fontWeight: 600,
          formatter: (p: { data?: Record<string, unknown> }) => `${p.data?.masteredPct ?? 0}%`,
        },
      },
    ],
  };
}

export function CourseProgressChart({
  courses,
  domains,
  mastery,
  theme = 'light',
  className = '',
}: CourseProgressChartProps) {
  const navigate = useNavigate();
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null);

  const courseStatsMap = useMemo(() => {
    const map = new Map<string, { total: number; solved: number; mastered: number }>();
    for (const c of courses) {
      let total = 0;
      let solved = 0;
      let mastered = 0;
      for (const ch of c.chapters) {
        for (const e of ch.exercises) {
          total += 1;
          const m = mastery[e.id];
          if (m?.lastCorrect) solved += 1;
          if (isMasteredRecord(m)) mastered += 1;
        }
      }
      map.set(c.id, { total, solved, mastered });
    }
    return map;
  }, [courses, mastery]);

  const domainRows = useMemo<ProgressDatum[]>(() => {
    const order = new Map(domains.map((d, i) => [d.id, d.order ?? i]));
    const meta = new Map(domains.map((d) => [d.id, d]));
    const groups = new Map<string, { total: number; solved: number; mastered: number }>();
    for (const c of courses) {
      const did = c.domainId ?? 'data';
      const st = courseStatsMap.get(c.id) ?? { total: 0, solved: 0, mastered: 0 };
      const g = groups.get(did) ?? { total: 0, solved: 0, mastered: 0 };
      g.total += st.total;
      g.solved += st.solved;
      g.mastered += st.mastered;
      groups.set(did, g);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
      .map(([did, g]) => {
        const d = meta.get(did);
        return toDatum(did, d?.title ?? did, d?.color ?? '#2f6bff', g.total, g.solved, g.mastered);
      });
  }, [courses, domains, courseStatsMap]);

  const selectedDomain = useMemo(
    () => domainRows.find((d) => d.id === selectedDomainId) ?? null,
    [domainRows, selectedDomainId],
  );

  const courseRows = useMemo<ProgressDatum[]>(() => {
    if (!selectedDomain) return [];
    const meta = new Map(domains.map((d) => [d.id, d]));
    const domainColor = meta.get(selectedDomain.id)?.color ?? '#2f6bff';
    return courses
      .filter((c) => (c.domainId ?? 'data') === selectedDomain.id)
      .map((c) => {
        const st = courseStatsMap.get(c.id) ?? { total: 0, solved: 0, mastered: 0 };
        return toDatum(c.id, c.title, c.color || domainColor, st.total, st.solved, st.mastered);
      });
  }, [courses, domains, selectedDomain, courseStatsMap]);

  const rows = selectedDomain ? courseRows : domainRows;
  const kind: 'domain' | 'course' = selectedDomain ? 'course' : 'domain';
  const chartHeight = selectedDomain
    ? Math.max(240, courseRows.length * 38 + 66)
    : Math.max(260, domainRows.length * 30 + 66);

  const option = useMemo(() => buildOption(rows, theme, kind), [rows, theme, kind]);

  const onEvents = useMemo(
    () => ({
      click: (params: { data?: { id?: string } }) => {
        const id = params.data?.id;
        if (!id) return;
        if (selectedDomain) {
          navigate(`/course/${id}`);
        } else {
          setSelectedDomainId(id);
        }
      },
    }),
    [navigate, selectedDomain],
  );

  const summary = selectedDomain
    ? `${selectedDomain.title}学科课程掌握情况：共 ${courseRows.length} 门课程，已掌握 ${selectedDomain.mastered} / ${selectedDomain.total} 题`
    : `全部 ${domainRows.length} 个学科的课程掌握情况：已答对 ${domainRows.reduce((s, r) => s + r.solved, 0)} 题，已掌握 ${domainRows.reduce((s, r) => s + r.mastered, 0)} 题`;

  const handleSelectDomain = useCallback((id: string) => setSelectedDomainId(id), []);

  return (
    <div className={`course-chart course-chart--${theme} ${className}`.trim()}>
      {selectedDomain ? (
        <div className="course-chart-toolbar">
          <button
            type="button"
            className="course-chart-back"
            onClick={() => setSelectedDomainId(null)}
          >
            ← 返回全部学科
          </button>
          <span className="course-chart-crumb">
            {selectedDomain.title} · {selectedDomain.mastered}/{selectedDomain.total} 题已掌握
          </span>
        </div>
      ) : (
        <div className="course-chart-toolbar">
          <span className="course-chart-hint">点击柱子或下方学科查看课程明细</span>
        </div>
      )}

      <div
        className="course-chart-canvas"
        style={{ height: chartHeight }}
        role="img"
        aria-label={summary}
      >
        <ReactECharts option={option} style={{ height: '100%', width: '100%' }} notMerge onEvents={onEvents} />
      </div>

      {selectedDomain ? (
        <div className="course-chart-list" aria-label={`${selectedDomain.title}课程列表`}>
          {courseRows.map((r) => (
            <button
              key={r.id}
              type="button"
              className="course-chart-chip"
              onClick={() => navigate(`/course/${r.id}`)}
              title={`${r.title}：已答对 ${r.solved}/${r.total}，已掌握 ${r.mastered}/${r.total}`}
            >
              <span className="course-chart-dot" style={{ background: r.color }} />
              <span className="course-chart-chip-label">{r.title}</span>
              <span className="course-chart-chip-meta">
                掌握 {r.mastered}/{r.total}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="course-chart-list" aria-label="学科列表">
          {domainRows.map((r) => (
            <button
              key={r.id}
              type="button"
              className="course-chart-chip"
              onClick={() => handleSelectDomain(r.id)}
              title={`${r.title}：已答对 ${r.solved}/${r.total}，已掌握 ${r.mastered}/${r.total}`}
            >
              <span className="course-chart-dot" style={{ background: r.color }} />
              <span className="course-chart-chip-label">{r.title}</span>
              <span className="course-chart-chip-meta">
                掌握 {r.mastered}/{r.total}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
