/**
 * 页面内学习提醒横幅（挂载于 AppLayout）。
 *
 * - 条件：计划开启提醒 + reminderTime 合法 + 本地时间已到点 + 当日未关闭；
 * - 每 60 秒重新检查一次；关闭后写入 localStorage['ko:reminder-shown:YYYY-MM-DD']；
 * - 不依赖浏览器通知权限，纯页面内提示（与 PlanPage 文案一致）。
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dueExerciseIds } from '../store/reviewScheduler';
import { todayStr, useStudyState } from '../store/studyState';

export function parseReminderMinutes(time?: string): number | null {
  if (!time) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function reminderShownKey(date = todayStr()): string {
  return `ko:reminder-shown:${date}`;
}

export function StudyReminder() {
  const state = useStudyState();
  const [visible, setVisible] = useState(false);
  const { plan } = state;

  useEffect(() => {
    const check = () => {
      if (!plan.reminderEnabled) {
        setVisible(false);
        return;
      }
      const target = parseReminderMinutes(plan.reminderTime);
      if (target === null) {
        setVisible(false);
        return;
      }
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      let dismissed = false;
      try {
        dismissed = localStorage.getItem(reminderShownKey(todayStr(now))) === '1';
      } catch {
        dismissed = false;
      }
      setVisible(minutes >= target && !dismissed);
    };
    check();
    const timer = window.setInterval(check, 60000);
    return () => window.clearInterval(timer);
  }, [plan.reminderEnabled, plan.reminderTime]);

  if (!visible) return null;

  const today = todayStr();
  const solved = state.daily[today]?.solved ?? 0;
  const goal = Math.max(1, plan.dailyGoal || 20);
  const remaining = Math.max(0, goal - solved);
  const due = dueExerciseIds(state.mastery).length;

  const dismiss = () => {
    try {
      localStorage.setItem(reminderShownKey(today), '1');
    } catch {
      // 忽略写入失败
    }
    setVisible(false);
  };

  return (
    <div className="study-reminder" role="status" aria-live="polite" data-study-reminder>
      <span className="study-reminder-icon" aria-hidden="true">
        ⏰
      </span>
      <div className="study-reminder-text">
        <strong>到学习时间了</strong>
        <span>
          今日目标 {goal} 题，已完成 {solved} 题
          {remaining > 0 ? `，还差 ${remaining} 题` : '，目标已达成 🎉'}
          {due > 0 ? ` · 今日待复习 ${due} 题` : ''}
        </span>
      </div>
      <div className="study-reminder-actions">
        <Link to="/spaced-review" className="btn btn-sm btn-primary">
          去复习
        </Link>
        <Link to="/plan" className="btn btn-sm btn-ghost">
          学习计划
        </Link>
        <button type="button" className="study-reminder-close" onClick={dismiss} aria-label="关闭今日提醒">
          ×
        </button>
      </div>
    </div>
  );
}
