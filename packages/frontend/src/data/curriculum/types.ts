import type { GradeLevel } from '../../types';

export interface CurriculumIdea {
  /** الأطروحة أو الفكرة الفلسفية المركزية */
  thesis: string;
  /** الفيلسوف أو الاتجاه المرتبط بها */
  philosopher: string;
  /** شرح مختصر للفكرة */
  explanation: string;
  /** ما يدعم به أنصار هذه الأطروحة موقفهم */
  pro: string;
  /** الاعتراض أو الموقف المضاد */
  con: string;
}

export interface CurriculumLesson {
  id: string;
  title: string;
  definition: string;
  problem: string;
  ideas: CurriculumIdea[];
}

export interface CurriculumModule {
  id: string;
  title: string;
  subtitle: string;
  intro: string;
  lessons: CurriculumLesson[];
}

export interface MethodologyStep {
  title: string;
  subtitle: string;
  text: string;
  bullets: string[];
}

export interface LevelMethodology {
  intro: string;
  steps: MethodologyStep[];
  tips: string[];
}

export interface LevelCurriculum {
  level: GradeLevel;
  label: string;
  tagline: string;
  description: string;
  methodology: LevelMethodology;
  modules: CurriculumModule[];
}
