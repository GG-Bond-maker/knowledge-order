/**
 * 学习地图：把某个学科下的课程按前置依赖串成一条可解锁的路线。
 *
 * 数据驱动（覆盖全部 12 个学科）：
 *  - 学科若在 COURSE_SERIES 中定义了系列且能匹配到课程，按系列顺序生成站点；
 *    该学科中未匹配到系列/无 seriesId 的课程追加为「补充课程」站点；
 *  - 学科没有可用系列（data / coding / crawling / python-track 等）时，
 *    直接以学科课程为站点；
 *  - 布局为响应式纵向时间线（无固定高度、无绝对定位、无裁切）；
 *  - 进度实时订阅 useStudyState()，前置课程完成 60% 解锁下一站，
 *    锁定原因展示中文课程名与当前进度（不输出原始 ID）。
 */

import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCourses, useContent, type CatalogCourse } from '../store/contentStore';
import { mineSeriesByDomain } from '../data/series';
import { chapterProgress, useStudyState } from '../store/studyState';
import { tracksForDomain } from '../data/tracks';
import { TrackRail } from '../components/TrackRail';
import './learning-map.css';

interface LockedBy {
  title: string;
  pct: number;
}

interface Station {
  key: string;
  course?: CatalogCourse;
  title: string;
  icon: string;
  color: string;
  group: string;
  stage: number;
  goal: string;
  done: number;
  total: number;
  ratio: number;
  locked: boolean;
  lockedBy: LockedBy[];
  prereqTitles: string[];
}

interface MapMeta {
  title: string;
  icon: string;
  desc: string;
  highlight: string;
}

/** 已有专属文案的 6 个学科（数量、徽章等由实际站点动态生成） */
const MAP_META: Record<string, MapMeta> = {
  ai: {
    title: '深度学习与大模型学习地图',
    icon: '🗺️',
    desc: '从深度学习基石到大模型前沿架构，知识层层递进。这张图把全部课程按依赖关系串成一条路线——',
    highlight:
      '先打好地基（A1 从零手写 / A2 训练原理），再进入进阶（A3 LLaMA / A4 MoE / A5 数据工程），最后是应用（RAG / Agent / 部署 / 后训练）',
  },
  'ai-auto': {
    title: 'AI 自动化学习地图',
    icon: '⚡',
    desc: 'AI 自动化的核心是「让模型可靠地完成任务」。这张图把全部子课程按依赖关系串成一条路线——',
    highlight: '先建立认知（M1 基础 / M2 Agent 架构），再进入进阶（M3 业务流程 / M4 代码与文档），最后到生产化（M5 评估安全运维）',
  },
  mining: {
    title: '数据挖掘学习地图',
    icon: '⛏️',
    desc: '数据挖掘的核心是「从数据里找模式」。这张图把全部子课程按依赖关系串成一条路线——',
    highlight: '先打好基础（M1 预处理 / M2 频繁模式），再进入进阶（M3 聚类降维 / M4 推荐系统），最后到应用（M5 图挖掘与异常检测）',
  },
  quant: {
    title: '量化交易学习地图',
    icon: '📈',
    desc: '按工程闭环优先路线串联 11 门量化课程：先打牢工具、市场规则、干净数据与含成本回测闭环，再进阶统计检验、策略因子、组合风控、机器学习与模拟盘系统——',
    highlight:
      '先从第 0 站「量化入门」建立四个阶段 × 做/看/疑心智模型，再完成基础闭环（Python 量化工具 / 市场与 ETF 规则 / 金融数据工程 / 回测评估），转入进阶（金融统计 / 策略与多因子 / 组合风控 / 机器学习），最后以实战收官（模拟盘系统 / 综合研究项目）',
  },
  paper: {
    title: 'AI 论文导读学习地图',
    icon: '📚',
    desc: '从 30 篇奠定现代 AI 的经典论文中提炼主线。这张图把各系列按依赖关系串成一条路线——',
    highlight:
      '先读基础（基础与表征 RNN/Attention / 视觉架构 AlexNet→ResNet），再进入进阶（Transformer 家族 / 记忆与推理 NTM/指针网络），最后是应用（训练与规模 Scaling Laws/RLHF / 理论与复杂度 MDL/柯尔莫哥洛夫）',
  },
  'ai-native': {
    title: 'AI 原生软件工程学习地图',
    icon: '🧑‍💻',
    desc: 'Stanford CS146S Fall 2026 同构路线：从 LLM 基础到 Agent 工具链与规范驱动开发，再到组织级的安全、审查与运维，最终建成 Software Factory——',
    highlight:
      '先用一周打好 LLM 与提示词地基（W1），再掌握 Agent 工具链（W2 解剖 / W3 上下文 / W4 协作 / W5 终端），转入组织级工程（W6 安全 / W7 审查 / W8 构建 / W9 运维），最后以 Software Factory 毕业项目收官（对应官方占分 80% 的 Final Project）',
  },
};

function courseTotals(course: CatalogCourse): { done: number; total: number; ratio: number } {
  let done = 0;
  let total = 0;
  for (const ch of course.chapters) {
    const p = chapterProgress(ch);
    done += p.done;
    total += p.total;
  }
  return { done, total, ratio: total ? done / total : 0 };
}

export function LearningMapPage() {
  // 学科由路由参数决定：/learning-map 默认 ai，/learning-map/:domain 指定
  const { domain } = useParams<{ domain?: string }>();
  const content = useContent();
  const state = useStudyState();
  const courses = useMemo(() => getCourses(), [content]);
  const domains = useMemo(() => [...content.domains].sort((a, b) => a.order - b.order), [content.domains]);

  const requested = domain?.trim();
  const isValidDomain = Boolean(requested && domains.some((d) => d.id === requested));
  const fallbackDomainId = domains.find((d) => d.id === 'ai')?.id ?? domains[0]?.id ?? 'ai';
  const domainId = isValidDomain ? requested! : fallbackDomainId;
  const showInvalidNotice = Boolean(requested && !isValidDomain);
  const domainInfo = domains.find((d) => d.id === domainId);

  const domainColor = domainInfo?.color ?? '#2f6bff';
  const customMeta = MAP_META[domainId];
  const meta: MapMeta = customMeta ?? {
    title: `${domainInfo?.title ?? '学科'}学习地图`,
    icon: domainInfo?.icon ?? '🗺️',
    desc: domainInfo?.description ? `${domainInfo.description}。` : '按课程前置关系串联本学科的学习路线。',
    highlight: '先完成无前置的起点课程，再按前置依赖逐站推进',
  };

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  // 学科对应的主线路线（python-track → Python 主线；data → 数据分析主线；ai / ml → AI 主线；其余为空）
  const tracks = useMemo(() => tracksForDomain(domainId), [domainId]);
  const domainCourses = useMemo(
    () => courses.filter((c) => (c.domainId ?? 'data') === domainId),
    [courses, domainId],
  );
  const seriesList = useMemo(() => mineSeriesByDomain(domainId), [domainId]);

  const stations = useMemo<Station[]>(() => {
    const totalsByCourse = new Map<string, { done: number; total: number; ratio: number }>();
    const getTotals = (course: CatalogCourse) => {
      let t = totalsByCourse.get(course.id);
      if (!t) {
        t = courseTotals(course);
        totalsByCourse.set(course.id, t);
      }
      return t;
    };

    interface Draft {
      key: string;
      course?: CatalogCourse;
      title: string;
      icon: string;
      color: string;
      group: string;
      stage: number;
      goal: string;
      seriesMode: boolean;
    }

    const drafts: Draft[] = [];
    const matchedCourseIds = new Set<string>();

    // 1) 系列站点：一个系列可能对应多门课程（如数据工程），每门课程各占一站
    for (const s of seriesList) {
      const matched = domainCourses.filter((c) => c.seriesId === s.id);
      for (const course of matched) {
        matchedCourseIds.add(course.id);
        drafts.push({
          key: course.id,
          course,
          title: course.title || s.title,
          icon: course.icon || s.icon,
          color: course.color || s.color || domainColor,
          group: s.group,
          stage: s.stage,
          goal: s.goal || course.description || '',
          seriesMode: true,
        });
      }
    }

    // 2) 未匹配系列的课程（或没有可用系列的学科）：直接以课程为站点
    const extras = domainCourses.filter((c) => !matchedCourseIds.has(c.id));
    const hasSeriesStations = drafts.length > 0;
    for (const course of extras) {
      drafts.push({
        key: course.id,
        course,
        title: course.title,
        icon: course.icon || domainInfo?.icon || '📘',
        color: course.color || domainColor,
        group: hasSeriesStations ? '补充课程' : '',
        stage: hasSeriesStations ? 9 : 1,
        goal: course.description || '',
        seriesMode: hasSeriesStations,
      });
    }

    // 3) 计算进度、前置与锁定状态（前置课程存在即可参与判断，不要求 seriesId）
    return drafts.map((d, index) => {
      const totals = d.course ? getTotals(d.course) : { done: 0, total: 0, ratio: 0 };
      const prereqIds = Array.isArray(d.course?.prerequisites) ? d.course!.prerequisites.map(String) : [];
      const prereqCourses = prereqIds.map((id) => courseMap.get(id)).filter((c): c is CatalogCourse => Boolean(c));
      // 只展示可映射到中文课程名的前置，绝不输出原始 ID
      const prereqTitles = prereqIds.map((id) => courseMap.get(id)?.title).filter((t): t is string => Boolean(t));
      // 起点站不锁：系列地图 stage 1，课程地图第一站
      const isEntry = d.seriesMode ? d.stage === 1 : index === 0;
      const lockedBy: LockedBy[] = isEntry
        ? []
        : prereqCourses
            .map((pc) => ({ title: pc.title, pct: Math.round(getTotals(pc).ratio * 100) }))
            .filter((p) => p.pct < 60);

      return {
        key: d.key,
        course: d.course,
        title: d.title,
        icon: d.icon,
        color: d.color,
        group: d.group,
        stage: d.stage,
        goal: d.goal,
        done: totals.done,
        total: totals.total,
        ratio: totals.ratio,
        locked: lockedBy.length > 0,
        lockedBy,
        prereqTitles,
      };
    });
    // state 变化时重新计算进度与解锁状态（chapterProgress 读取当前快照）
  }, [seriesList, domainCourses, courseMap, domainColor, domainInfo?.icon, state]);

  const entryStation = stations.find((s) => s.course && !s.locked) ?? stations.find((s) => s.course);
  const badge = `${stations.length} 门课程 · ${seriesList.length > 0 && stations.some((s) => s.group !== '补充课程' && s.group !== '') ? '依次解锁' : '按前置解锁'}`;

  return (
    <div className="learning-map-page">
      <div className="map-header">
        <div className="map-header-row">
          <h1 className="practice-title map-title">
            {meta.icon} {meta.title}
          </h1>
          <span className="badge badge-blue">{badge}</span>
          <div className="spacer" />
          {entryStation?.course && (
            <Link to={`/course/${entryStation.course.id}`} className="btn btn-sm btn-primary">
              从第一站开始 →
            </Link>
          )}
        </div>
        <p className="section-desc map-desc">
          {meta.desc}
          <b>{meta.highlight}</b>。前置课程完成 60% 后自动解锁下一站。
        </p>
      </div>

      {/* 学科切换（12 个学科全部可选） */}
      <nav className="map-domain-switch" aria-label="切换学科学习地图">
        {domains.map((d) => {
          const active = d.id === domainId;
          return (
            <Link
              key={d.id}
              to={`/learning-map/${d.id}`}
              className={`map-domain-tab ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
              data-map-domain={d.id}
            >
              <span aria-hidden="true">{d.icon}</span>
              <span>{d.title}</span>
            </Link>
          );
        })}
      </nav>

      {showInvalidNotice && (
        <div className="map-notice" role="status">
          未找到「{requested}」对应的学科地图，已为你显示「{domainInfo?.title ?? '人工智能'}」学习地图。
        </div>
      )}

      {tracks.length > 0 && (
        <section className="map-tracks" aria-label="学科主线">
          <div className="map-tracks-head">
            <h2 className="map-tracks-title">学科主线路线</h2>
            <p className="map-tracks-sub">
              {domainId === 'ai' || domainId === 'ml'
                ? `AI 主线跨越「机器学习」与「人工智能」两个学科，按 ${tracks[0].steps.length} 站循序渐进；下方时间线是本学科的全部课程站点。`
                : `按主线顺序走完全部 ${tracks[0].steps.length} 站，即可覆盖本学科的核心主干；下方时间线是本学科的全部课程站点。`}
            </p>
          </div>
          <div className="map-tracks-grid">
            {tracks.map((track) => (
              <TrackRail key={track.id} track={track} courses={courses} variant="light" />
            ))}
          </div>
        </section>
      )}

      {stations.length === 0 ? (
        <div className="map-empty">该学科暂未配置课程。</div>
      ) : (
        <ol className="map-timeline" aria-label={`${domainInfo?.title ?? ''}学习路线`}>
          {stations.map((s, index) => (
            <StationCard key={s.key} station={s} index={index} />
          ))}
        </ol>
      )}
    </div>
  );
}

function StationCard({ station, index }: { station: Station; index: number }) {
  const { course, ratio, locked, lockedBy, prereqTitles, done, total } = station;
  const pct = Math.round(ratio * 100);
  const circumference = 2 * Math.PI * 16;
  const dash = (pct / 100) * circumference;

  return (
    <li
      className={`map-station ${locked ? 'locked' : ''}`}
      style={{ ['--station-color' as string]: station.color }}
      data-station-index={index}
    >
      <div className="map-ring" aria-hidden="true">
        <svg viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" className="map-ring-bg" />
          <circle
            cx="20"
            cy="20"
            r="16"
            className="map-ring-fg"
            stroke={station.color}
            strokeDasharray={`${dash} ${circumference}`}
            transform="rotate(-90 20 20)"
          />
        </svg>
        <span className="map-icon">{locked ? '🔒' : station.icon}</span>
      </div>

      <div className="map-station-main">
        <div className="map-station-title-row">
          <h2 className="map-station-title">{station.title}</h2>
          {station.group && <span className="map-station-group">{station.group}</span>}
          {station.stage === 1 && <span className="map-station-tag is-entry">起点</span>}
        </div>

        {station.goal && <p className="map-station-goal">{station.goal}</p>}

        {prereqTitles.length > 0 && (
          <div className="map-station-prereq">前置：{prereqTitles.join('、')}</div>
        )}

        <div className="map-station-meta">
          {locked ? (
            <span className="map-station-lock">
              🔒 需先完成：
              {lockedBy.map((p, i) => (
                <span key={p.title}>
                  {i > 0 ? '、' : ''}
                  {p.title}（{p.pct}%）
                </span>
              ))}
            </span>
          ) : total > 0 ? (
            <>
              <div
                className="map-station-progress"
                role="progressbar"
                aria-label={`${station.title} 已答对进度`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <i style={{ width: `${pct}%` }} />
              </div>
              <span className="map-station-count">
                已答对 {done}/{total} 题 · {pct}%
              </span>
            </>
          ) : (
            <span className="map-station-count">内容准备中</span>
          )}
        </div>
      </div>

      {course && !locked && (
        <Link to={`/course/${course.id}`} className="btn btn-sm map-station-action">
          进入课程 →
        </Link>
      )}
    </li>
  );
}
