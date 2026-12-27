/**
 * 章节小项目 / 结课项目卡片（阶段 2 基础设施）
 * 支持：需求与验收标准清单、自检勾选提交，或通过 Pyodide 自动运行测试脚本判分。
 */
import { useState } from 'react';
import type { CourseId, ProjectSpec } from '../types';
import { recordProjectResult, useStudyState } from '../store/studyState';
import { judgePython } from '../engine/pyodideRunner';
import './ProjectCard.css';

interface ProjectCardProps {
  spec: ProjectSpec;
  courseId: CourseId;
  chapterId?: string;
  kind: 'mini' | 'capstone';
}

export function ProjectCard({ spec, courseId, chapterId, kind }: ProjectCardProps) {
  const state = useStudyState();
  const saved = state.projects?.[spec.id];
  const [checked, setChecked] = useState<boolean[]>(
    () => saved?.checkedCriteria ?? spec.acceptanceCriteria.map(() => false),
  );
  const [code, setCode] = useState<string>(spec.starterCode ?? '');
  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [showRef, setShowRef] = useState(false);

  const allChecked = spec.acceptanceCriteria.length > 0 && checked.every(Boolean);
  const canAutoJudge =
    (spec.lang === 'python' && Boolean(spec.tests)) ||
    (spec.lang === 'sql' && Boolean(spec.referenceSolution));

  const handleToggle = (i: number) => {
    setChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
  };

  const handleChecklistPass = () => {
    if (!allChecked) return;
    recordProjectResult({
      projectId: spec.id,
      courseId,
      chapterId,
      passed: true,
      completedAt: Date.now(),
      checkedCriteria: checked,
    });
    setRunMessage({ ok: true, text: '已确认全部验收标准，本项目记为通过！' });
  };

  const handleRunAutoJudge = async () => {
    if (running) return;
    if (spec.lang === 'sql') {
      if (!spec.referenceSolution) return;
      setRunning(true);
      setRunMessage(null);
      try {
        const { judgeSql } = await import('../engine/judge');
        const res = await judgeSql(
          {
            id: spec.id,
            type: 'sql',
            difficulty: 2,
            relatedLessonId: '',
            question: spec.summary,
            dataset: spec.dataset ?? 'retail',
            referenceSql: spec.referenceSolution,
            ordered: Boolean(spec.ordered),
            explanation: '',
          },
          code,
        );
        if (res.correct) {
          recordProjectResult({
            projectId: spec.id,
            courseId,
            chapterId,
            passed: true,
            completedAt: Date.now(),
            checkedCriteria: spec.acceptanceCriteria.map(() => true),
          });
          setRunMessage({ ok: true, text: 'SQL 结果集验收通过，本项目已完成！' });
        } else {
          const detailText = res.details
            .filter((d) => !d.passed)
            .map((d) => `${d.label}: ${d.actual ?? '未通过'}`)
            .join('\n');
          setRunMessage({ ok: false, text: [res.message, detailText].filter(Boolean).join('\n') || '未通过验收测试' });
        }
      } finally {
        setRunning(false);
      }
      return;
    }
    if (!spec.tests) return;
    setRunning(true);
    setRunMessage(null);
    try {
      const res = await judgePython(code, spec.tests, { setupCode: spec.setupCode, timeoutMs: 30_000 });
      if (res.passed) {
        recordProjectResult({
          projectId: spec.id,
          courseId,
          chapterId,
          passed: true,
          completedAt: Date.now(),
          checkedCriteria: spec.acceptanceCriteria.map(() => true),
        });
        setRunMessage({ ok: true, text: '全部自动化验收测试通过，本项目已完成！' });
      } else {
        const msg =
          res.error ||
          res.details
            .filter((d) => !d.passed)
            .map((d) => `${d.label}: ${d.actual ?? '未通过'}`)
            .join('\n') ||
          '未通过全部测试';
        setRunMessage({ ok: false, text: msg });
      }
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className={`project-card ${saved?.passed ? 'is-passed' : ''}`} aria-label={spec.title}>
      <div className="project-card-head">
        <div>
          <div className="project-card-tag">{kind === 'capstone' ? '🏁 结课项目' : '🛠️ 本章小项目'}</div>
          <h3 className="project-card-title">{spec.title}</h3>
        </div>
        <span className={`badge ${saved?.passed ? 'badge-green' : 'badge-orange'}`}>
          {saved?.passed ? '已通过' : '待完成'}
        </span>
      </div>

      <p className="project-card-summary">{spec.summary}</p>
      {spec.independentNote && <div className="project-card-note">💡 {spec.independentNote}</div>}

      <div className="project-card-grid">
        <div>
          <h4>功能需求</h4>
          <ul>
            {spec.requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4>验收标准</h4>
          <ul className="project-criteria">
            {spec.acceptanceCriteria.map((c, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(checked[i])}
                    onChange={() => handleToggle(i)}
                    disabled={canAutoJudge && Boolean(saved?.passed)}
                  />
                  <span>{c}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {canAutoJudge && (
        <div className="project-editor-wrap">
          <textarea
            className="project-editor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={10}
            spellCheck={false}
            placeholder={spec.lang === 'sql' ? '在此编写你的 SQL 查询（基于站内 SQLite 3.54）…' : '在此编写你的项目实现…'}
          />
        </div>
      )}

      <div className="project-actions">
        {canAutoJudge ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleRunAutoJudge} disabled={running || !code.trim()}>
            {running ? '判分中…' : '▶ 运行验收测试'}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleChecklistPass} disabled={!allChecked}>
            ✓ 标记项目通过
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowRef((v) => !v)}>
          {showRef ? '隐藏参考实现' : '👀 查看参考实现'}
        </button>
      </div>

      {runMessage && (
        <pre className={`project-msg ${runMessage.ok ? 'is-ok' : 'is-err'}`}>{runMessage.text}</pre>
      )}

      {showRef && (
        <div className="project-ref">
          <div className="project-ref-label">参考实现（建议先独立尝试后再对照）</div>
          <pre>{spec.referenceSolution}</pre>
        </div>
      )}
    </section>
  );
}
