import type { Chapter } from '../../../types';
import { bizCh1 } from './ch1';
import { bizCh2 } from './ch2';
import { bizCh3 } from './ch3';
import { bizCh4 } from './ch4';
import { bizCh5 } from './ch5';
import { bizCh6 } from './ch6';

/** 《电商增长分析实战》6 章 / 18 节 / 90 题 */
export const bizAnalysisChapters: Omit<Chapter, 'courseId' | 'order'>[] = [
  bizCh1,
  bizCh2,
  bizCh3,
  bizCh4,
  bizCh5,
  bizCh6,
];
