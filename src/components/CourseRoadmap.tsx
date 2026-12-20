import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Domain } from '../types';
import type { CatalogCourse } from '../store/contentStore';
import { CourseIcon } from './CourseIcon';

interface CourseRoadmapProps {
  courses: CatalogCourse[];
  domains: Domain[];
}

interface RoadmapNode {
  course: CatalogCourse;
  depth: number;
  prerequisiteCourses: CatalogCourse[];
  textPrerequisites: string[];
  dependents: CatalogCourse[];
}

interface DomainRoute {
  domain: Domain;
  nodes: RoadmapNode[];
  rootCount: number;
}

function prerequisiteIds(course: CatalogCourse): string[] {
  if (!Array.isArray(course.prerequisites)) return [];
  return Array.from(new Set(course.prerequisites.map((id) => String(id).trim()).filter(Boolean)));
}

function courseNames(courses: CatalogCourse[]): string {
  return courses.map((course) => course.title).join('、');
}

export function CourseRoadmap({ courses, domains }: CourseRoadmapProps) {
  const [focusedCourseId, setFocusedCourseId] = useState<string | null>(null);

  const model = useMemo(() => {
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const nodeMap = new Map<string, RoadmapNode>();

    for (const course of courses) {
      const ids = prerequisiteIds(course);
      const prerequisiteCourses = ids.filter((id) => courseMap.has(id)).map((id) => courseMap.get(id)!);
      const textPrerequisites = ids.filter((id) => !courseMap.has(id));

      nodeMap.set(course.id, {
        course,
        depth: 1,
        prerequisiteCourses,
        textPrerequisites,
        dependents: [],
      });
    }

    for (const node of nodeMap.values()) {
      for (const prerequisite of node.prerequisiteCourses) {
        nodeMap.get(prerequisite.id)?.dependents.push(node.course);
      }
    }

    const depthCache = new Map<string, number>();
    const visiting = new Set<string>();

    const resolveDepth = (courseId: string): number => {
      const cached = depthCache.get(courseId);
      if (cached) return cached;

      const node = nodeMap.get(courseId);
      if (!node) return 0;
      if (visiting.has(courseId)) return 1;

      visiting.add(courseId);
      const domainId = node.course.domainId ?? 'data';
      const localPrerequisites = node.prerequisiteCourses.filter((course) => (course.domainId ?? 'data') === domainId);
      const depth = localPrerequisites.length
        ? 1 + Math.max(...localPrerequisites.map((course) => resolveDepth(course.id)))
        : 1;
      visiting.delete(courseId);
      depthCache.set(courseId, depth);
      node.depth = depth;
      return depth;
    };

    for (const courseId of nodeMap.keys()) {
      resolveDepth(courseId);
    }

    const routes: DomainRoute[] = domains
      .slice()
      .sort((left, right) => left.order - right.order)
      .map((domain) => {
        const nodes = Array.from(nodeMap.values())
          .filter((node) => (node.course.domainId ?? 'data') === domain.id)
          .sort(
            (left, right) => left.depth - right.depth || left.course.title.localeCompare(right.course.title, 'zh-CN'),
          );

        return {
          domain,
          nodes,
          rootCount: nodes.filter(
            (node) => node.prerequisiteCourses.length === 0 && node.textPrerequisites.length === 0,
          ).length,
        };
      })
      .filter((route) => route.nodes.length > 0);

    let prerequisiteEdges = 0;
    let crossDomainEdges = 0;
    let rootCourses = 0;

    for (const node of nodeMap.values()) {
      prerequisiteEdges += node.prerequisiteCourses.length;
      if (node.prerequisiteCourses.length === 0 && node.textPrerequisites.length === 0) {
        rootCourses += 1;
      }
      for (const prerequisite of node.prerequisiteCourses) {
        if ((prerequisite.domainId ?? 'data') !== (node.course.domainId ?? 'data')) {
          crossDomainEdges += 1;
        }
      }
    }

    return {
      routes,
      nodeMap,
      prerequisiteEdges,
      crossDomainEdges,
      rootCourses,
    };
  }, [courses, domains]);

  const focusedNode = focusedCourseId ? model.nodeMap.get(focusedCourseId) : undefined;
  const focusedPrerequisiteIds = new Set(focusedNode?.prerequisiteCourses.map((course) => course.id) ?? []);
  const focusedDependentIds = new Set(focusedNode?.dependents.map((course) => course.id) ?? []);

  return (
    <section className="dash-panel route-map-panel" aria-labelledby="course-roadmap-title">
      <header className="route-map-header">
        <div className="route-map-heading">
          <div className="route-map-eyebrow">CURRICULUM DEPENDENCY ATLAS</div>
          <div className="route-map-title-row">
            <h2 id="course-roadmap-title" className="route-map-title">
              全站课程前置路线图
            </h2>
            <span className="route-map-depth-note">左侧更基础 · 右侧更进阶</span>
          </div>
          <p className="route-map-description">
            按学科分线、按学科内依赖深度排列。每张课程卡直接列出它的前置课程；
            悬停或用键盘聚焦课程，可以高亮全部直接前置与可直接解锁的课程。
          </p>
        </div>

        <div className="route-map-summary" aria-label="路线图统计">
          <span className="route-map-stat">
            <strong>{courses.length}</strong>
            <span>门课程</span>
          </span>
          <span className="route-map-stat">
            <strong>{model.prerequisiteEdges}</strong>
            <span>条前置关系</span>
          </span>
          <span className="route-map-stat">
            <strong>{model.rootCourses}</strong>
            <span>门无前置</span>
          </span>
          <span className="route-map-stat">
            <strong>{model.crossDomainEdges}</strong>
            <span>条跨学科</span>
          </span>
        </div>

        <Link to="/learning-map" className="dash-btn route-map-open">
          打开全站学习地图 →
        </Link>
      </header>

      <div className={`route-map-focus ${focusedNode ? 'is-active' : ''}`}>
        {focusedNode ? (
          <>
            <span className="route-map-focus-kicker">当前课程</span>
            <strong className="route-map-focus-title">{focusedNode.course.title}</strong>
            <span className="route-map-focus-detail">
              <span className="route-map-focus-key">直接前置</span>
              {focusedNode.prerequisiteCourses.length > 0
                ? courseNames(focusedNode.prerequisiteCourses)
                : focusedNode.textPrerequisites.length > 0
                  ? '见基础要求'
                  : '无'}
            </span>
            {focusedNode.textPrerequisites.length > 0 && (
              <span className="route-map-focus-detail">
                <span className="route-map-focus-key">基础要求</span>
                {focusedNode.textPrerequisites.join('；')}
              </span>
            )}
            <span className="route-map-focus-detail">
              <span className="route-map-focus-key">直接解锁</span>
              {focusedNode.dependents.length > 0 ? courseNames(focusedNode.dependents) : '无'}
            </span>
          </>
        ) : (
          <span className="route-map-focus-hint">悬停或用键盘聚焦任意课程，查看全部直接前置和直接解锁关系。</span>
        )}
      </div>

      <div className="route-map-lanes">
        {model.routes.map((route) => {
          const maxDepth = Math.max(...route.nodes.map((node) => node.depth));

          return (
            <section
              key={route.domain.id}
              className="route-map-lane"
              style={{
                ['--route-domain-color' as string]: route.domain.color,
              }}
              aria-label={`${route.domain.title}课程路线`}
            >
              <header className="route-map-lane-header">
                <div className="route-map-lane-heading">
                  <span className="route-map-lane-icon" aria-hidden="true">
                    {route.domain.icon}
                  </span>
                  <div className="route-map-lane-title">
                    <h3>{route.domain.title}</h3>
                    <span>
                      {route.nodes.length} 门课程 · {route.rootCount} 门无前置
                    </span>
                  </div>
                </div>
                <span className="route-map-lane-depth">最深 L{maxDepth}</span>
              </header>

              <div className="route-map-track" role="list" aria-label={`${route.domain.title}课程前置顺序`}>
                <div className="route-map-track-inner" role="presentation">
                  {route.nodes.map((node) => {
                    const isFocused = focusedCourseId === node.course.id;
                    const isPrerequisite = focusedPrerequisiteIds.has(node.course.id);
                    const isDependent = focusedDependentIds.has(node.course.id);
                    const prerequisiteTitles = courseNames(node.prerequisiteCourses);
                    const textPrerequisiteTitles = node.textPrerequisites.join('；');
                    const accessiblePrerequisites = prerequisiteTitles || textPrerequisiteTitles || '无前置课程';

                    return (
                      <Link
                        key={node.course.id}
                        to={`/course/${node.course.id}`}
                        role="listitem"
                        className={`route-map-card ${
                          isFocused ? 'is-focused' : ''
                        } ${isPrerequisite ? 'is-prerequisite' : ''} ${isDependent ? 'is-dependent' : ''}`}
                        style={{
                          ['--route-course-color' as string]: node.course.color || route.domain.color,
                        }}
                        aria-label={`${node.course.title}。前置课程：${accessiblePrerequisites}。`}
                        title={`${node.course.title}\n前置：${accessiblePrerequisites}`}
                        onMouseEnter={() => setFocusedCourseId(node.course.id)}
                        onFocus={() => setFocusedCourseId(node.course.id)}
                      >
                        <span className="route-map-card-top">
                          <span className="route-map-card-icon">
                            <CourseIcon
                              icon={node.course.icon}
                              courseId={node.course.id}
                              color={node.course.color}
                              size={17}
                            />
                          </span>
                          <span className="route-map-card-title">{node.course.title}</span>
                          <span className="route-map-level">L{node.depth}</span>
                        </span>

                        <span className="route-map-prerequisites">
                          <span className="route-map-prerequisites-label">前置</span>
                          {node.prerequisiteCourses.length === 0 && node.textPrerequisites.length === 0 ? (
                            <span className="route-map-prerequisite route-map-prerequisite-root">起点 · 无前置</span>
                          ) : (
                            <>
                              {node.prerequisiteCourses.map((course) => (
                                <span
                                  key={course.id}
                                  className={`route-map-prerequisite ${
                                    (course.domainId ?? 'data') !== (node.course.domainId ?? 'data')
                                      ? 'is-cross-domain'
                                      : ''
                                  }`}
                                  title={course.title}
                                >
                                  {course.title}
                                </span>
                              ))}
                              {node.textPrerequisites.map((requirement) => (
                                <span key={requirement} className="route-map-prerequisite is-text" title={requirement}>
                                  {requirement}
                                </span>
                              ))}
                            </>
                          )}
                        </span>

                        <span className="route-map-card-footer">
                          <span>
                            {node.course.chapters.length} 章 · {node.course.estimatedHours}h
                          </span>
                          <span>{node.dependents.length > 0 ? `解锁 ${node.dependents.length} 门` : '路线末端'}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div className="route-map-legend" aria-label="路线图图例">
        <span>
          <i className="route-map-legend-dot" />
          L1 起点，数字越大依赖越深
        </span>
        <span>
          <i className="route-map-legend-dot is-cross-domain" />
          跨学科前置
        </span>
        <span>横向滚动查看该学科全部课程</span>
      </div>
    </section>
  );
}
