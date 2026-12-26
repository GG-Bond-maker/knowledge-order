import type { Course } from '../../../types';
import { mlClassicalCh1 } from './ch1';
import { mlClassicalLegacyChapters } from './legacy';

/**
 * 《经典机器学习算法：从数学推导到工业落地》（ml-classical-algorithms）
 *
 * Phase 4 子阶段 ② 起改为 TS 章节源（不再直接从 content-data JSON 导入）；
 * 每完成一章重写，就在 chapters 数组中替换对应章节。完整目标：8 章 / 26 节 / 107 题。
 * role / universityRef 由 src/content/index.ts 的 applyCourseMeta 统一注入，此处不重复声明。
 */
const META: Omit<Course, 'chapters'> = {
  id: 'ml-classical-algorithms',
  title: '经典机器学习算法：从数学推导到工业落地',
  subtitle: '广义线性模型、决策树、SVM、Boosting提升树家族与无监督流形聚类',
  description:
    '对标 Stanford CS229 与经典统计学习理论，深度推导并实现经典机器学习算法家族。涵盖 OLS 闭式解与几何投影、Ridge/Lasso 正则化、Logistic 回归凸性与 Hessian 矩阵证明、KNN 维数灾难与 KD-Tree 剪枝、朴素贝叶斯对数平滑、CART 决策树与基尼系数、支持向量机几何间隔与 RBF 无穷维核技巧、随机森林双重随机性与 OOB 评估、AdaBoost 指数损失推导、GBDT 负梯度拟合、XGBoost 二阶泰勒展开与 LightGBM 直方图加速、K-Means++ 概率采样与 DBSCAN 任意形状密度流形。全套自包含 Python 算法实现与高密度测验，奠定工业算法工程师坚实底座。',
  icon: '⚡',
  color: '#10b981',
  domainId: 'ml',
  seriesId: 'ml-classical-algorithms',
  prerequisites: ['ml-math', 'ml-python-data', 'ml-foundations'],
  targetAudience: '希望全面掌握经典机器学习算法数学推导、核心假设、实现细节与工业调优的算法工程师与高阶自学者',
  estimatedHours: 24,
  source: 'builtin',
  createdAt: 1793083474370,
};

export const mlClassicalAlgorithmsCourse: Course = {
  ...META,
  chapters: [mlClassicalCh1, ...mlClassicalLegacyChapters].map((ch, i) => ({
    ...ch,
    courseId: META.id,
    order: i + 1,
  })),
};
