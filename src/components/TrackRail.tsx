/**
 * 主线路线轨道（Phase 4 B2）
 *
 * 把一条 MainTrack 渲染成按站推进的路线卡片：
 *  - header：图标、标题、目标说明、已完成 x / y 站 + 进度条；
 *  - 站点列表：每站 = 序号 + 课程图标 + 课程标题 + 分组标签 + 角色徽章 + 迷你进度条 + note；
 *  - 只渲染课程标题，不输出原始课程 id。
 *
 * variant:
 *  - 'dark'  用于首页 .dark-dashboard（样式在 tracks.css 中通过 .dark-dashboard .track-rail--dark 覆盖）
 *  - 'light' 用于学习地图浅色页面
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { CatalogCourse } from '../store/contentStore';
import { chapterProgress, useStudyState } from '../store/studyState';
import { COURSE_ROLE_META, getCourseRole } from '../data/courseMeta';
import type { MainTrack } from '../data/tracks';
import { CourseIcon } from './CourseIcon';
import '../styles/tracks.css';

export interface TrackRailProps {
  track: MainTrack;
  courses: CatalogCourse[];
  variant: 'dark' | 'light';
  activeCourseId?: string;
}

interface StepRow {
  key: string;
  group: string;
  note?: string;
  course: CatalogCourse;
  order: number;
  done: number;
  total: number;
  pct: number;
  enough: boolean;
}

/** 与学习地图解锁口径一致：完成 60% 即视为这一站已「过关」 */
const STATION_PASS_RATIO = 0.6;

export function TrackRail({ track, courses, variant, activeCourseId }: TrackRailProps) {
  const state = useStudyState();
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const rows = useMemo<StepRow[]>(() => {
    const out: StepRow[] = [];
    track.steps.forEach((step, index) => {
      const course = courseMap.get(step.courseId);
      if (!course) return;
      const total = course.stats.exercises;
      const done = course.chapters.reduce((sum, ch) => sum + chapterProgress(ch).done, 0);
      const ratio = total > 0 ? done / total : 0;
      out.push({
        key: step.courseId,
        group: step.group,
        note: step.note,
        course,
        order: index + 1,
        done,
        total,
        pct: Math.round(ratio * 100),
        enough: total > 0 && ratio >= STATION_PASS_RATIO,
      });
    });
    return out;
    // state 变化时重算进度（chapterProgress 读取当前快照）
  }, [track, courseMap, state]);

  const doneStations = rows.filter((r) => r.enough).length;
  const overallPct = rows.length > 0 ? Math.round((doneStations / rows.length) * 100) : 0;

  return (
    <article
      className={`track-rail track-rail--${variant}`}
      aria-label={`${track.title}学习路线`}
      data-track={track.id}
      style={{ ['--track-accent' as string]: track.color }}
    >
      <header className="track-head">
        <span className="track-icon" aria-hidden="true">
          {track.icon}
        </span>
        <div className="track-head-main">
          <h3 className="track-title">{track.title}</h3>
          <p className="track-goal">{track.goal}</p>
        </div>
      </header>

      <div className="track-progress">
        <span className="track-progress-text">
          已完成 <strong>{doneStations}</strong> / {rows.length} 站
        </span>
        <div
          className="track-progress-bar"
          role="progressbar"
          aria-label={`${track.title}完成进度`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={overallPct}
        >
          <span style={{ width: `${overallPct}%` }} />
        </div>
      </div>

      <ol className="track-steps">
        {rows.map((row) => {
          const { course } = row;
          const role = getCourseRole(course.role);
          const roleMeta = COURSE_ROLE_META[role];
          const active = activeCourseId === course.id;
          return (
            <li key={row.key} className="track-step-item">
              <Link
                to={`/course/${course.id}`}
                className={`track-step${row.enough ? ' is-done' : ''}${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="track-step-num" aria-hidden="true">
                  {String(row.order).padStart(2, '0')}
                </span>
                <span
                  className="track-step-icon"
                  style={{ background: `${course.color || track.color}22`, color: course.color || track.color }}
                  aria-hidden="true"
                >
                  <CourseIcon icon={course.icon} courseId={course.id} color={course.color || track.color} size={18} />
                </span>
                <span className="track-step-main">
                  <span className="track-step-title-row">
                    <span className="track-step-title">{course.title}</span>
                    {row.group && <span className="track-step-group">{row.group}</span>}
                    <span className={`track-role-badge is-${role}`}>
                      {roleMeta.icon} {roleMeta.label}
                    </span>
                    {row.enough && <span className="track-step-pass">✓ 已过关</span>}
                  </span>
                  <span className="track-step-meta">
                    <span className="track-step-bar" aria-hidden="true">
                      <i
                        style={{
                          width: `${row.pct}%`,
                          background: row.enough ? '#22c55e' : course.color || track.color,
                        }}
                      />
                    </span>
                    <span className="track-step-pct">
                      {row.done}/{row.total} 题 · {row.pct}%
                    </span>
                  </span>
                  {row.note && <span className="track-step-note">{row.note}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
