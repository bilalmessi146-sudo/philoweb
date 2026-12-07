import type { GradeLevel } from '../../types';
import type { CurriculumLesson, LevelCurriculum } from './types';
import { tcCurriculum } from './tc';
import { bac1Curriculum } from './bac1';
import { bac2Curriculum } from './bac2';

export * from './types';

export const CURRICULUM: Record<GradeLevel, LevelCurriculum> = {
  TC: tcCurriculum,
  '1BAC': bac1Curriculum,
  '2BAC': bac2Curriculum,
};

export const CURRICULUM_LEVELS: GradeLevel[] = ['TC', '1BAC', '2BAC'];

export function getCurriculum(level?: string | null): LevelCurriculum {
  if (level === 'TC' || level === '1BAC' || level === '2BAC') {
    return CURRICULUM[level];
  }
  return CURRICULUM['2BAC'];
}

export function curriculumStats(level: GradeLevel): {
  modules: number;
  lessons: number;
  ideas: number;
} {
  const modules = CURRICULUM[level].modules;
  return {
    modules: modules.length,
    lessons: modules.reduce((total, module) => total + module.lessons.length, 0),
    ideas: modules.reduce(
      (total, module) =>
        total + module.lessons.reduce((sum, lesson) => sum + lesson.ideas.length, 0),
      0,
    ),
  };
}

export function findLesson(level: GradeLevel, lessonId?: string | null): {
  module: string;
  lesson: CurriculumLesson;
} | null {
  if (!lessonId) return null;
  for (const module of CURRICULUM[level].modules) {
    const lesson = module.lessons.find((item) => item.id === lessonId);
    if (lesson) return { module: module.title, lesson };
  }
  return null;
}
