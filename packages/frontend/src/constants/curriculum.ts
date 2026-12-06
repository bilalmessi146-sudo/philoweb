import type { AcademicStream, GradeLevel } from '../types';

export const GRADE_LEVELS: Array<{ value: GradeLevel; label: string; short: string }> = [
  { value: 'TC', label: 'الجذع المشترك', short: 'جذع مشترك' },
  { value: '1BAC', label: 'الأولى باكالوريا', short: 'أولى باك' },
  { value: '2BAC', label: 'الثانية باكالوريا', short: 'ثانية باك' },
];

export const STREAMS_BY_LEVEL: Record<GradeLevel, Array<{ value: AcademicStream; label: string }>> = {
  TC: [
    { value: 'SM', label: 'جذع مشترك علمي' },
    { value: 'TECH', label: 'جذع مشترك تكنولوجي' },
    { value: 'HUM', label: 'جذع مشترك أدبي' },
    { value: 'ORIG', label: 'جذع مشترك أصيل' },
  ],
  '1BAC': [
    { value: 'SM', label: 'شعبة العلوم الرياضية' },
    { value: 'SE', label: 'شعبة العلوم التجريبية' },
    { value: 'ECO', label: 'شعبة العلوم الاقتصادية والتدبير' },
    { value: 'HUM', label: 'شعبة الآداب والعلوم الإنسانية' },
    { value: 'ORIG', label: 'التعليم الأصلي' },
  ],
  '2BAC': [
    { value: 'SMA', label: 'علوم رياضية أ' },
    { value: 'SMB', label: 'علوم رياضية ب' },
    { value: 'SP', label: 'علوم فيزيائية' },
    { value: 'SVT', label: 'علوم الحياة والأرض' },
    { value: 'ECO', label: 'علوم اقتصادية والتدبير' },
    { value: 'HUM', label: 'آداب وعلوم إنسانية' },
    { value: 'ORIG', label: 'التعليم الأصلي' },
  ],
};

const ALL_STREAMS: Record<string, string> = {
  SM: 'علوم',
  SE: 'علوم تجريبية',
  SMA: 'علوم رياضية أ',
  SMB: 'علوم رياضية ب',
  SP: 'علوم فيزيائية',
  SVT: 'علوم الحياة والأرض',
  ECO: 'علوم اقتصادية والتدبير',
  HUM: 'آداب وعلوم إنسانية',
  ORIG: 'التعليم الأصلي',
  TECH: 'تكنولوجي',
  PC: 'علوم وتكنولوجيات',
  Economics: 'اقتصاد',
  Humanities: 'آداب وعلوم إنسانية',
  Other: 'أخرى',
};

export function streamLabel(stream?: string | null): string {
  if (!stream) return 'شعبة غير محددة';
  return ALL_STREAMS[stream] || stream;
}

export function levelLabel(level?: string | null): string {
  const found = GRADE_LEVELS.find((item) => item.value === level);
  if (found) return found.label;
  if (level === '1bac') return 'الأولى باكالوريا';
  return 'الثانية باكالوريا';
}

export function levelShort(level?: string | null): string {
  const found = GRADE_LEVELS.find((item) => item.value === level);
  return found ? found.short : 'ثانية باك';
}

export const DEFAULT_LEVEL: GradeLevel = '2BAC';

export function storedLevel(): GradeLevel {
  const value = localStorage.getItem('philo-grade-level');
  if (value === 'TC' || value === '1BAC' || value === '2BAC') return value;
  return DEFAULT_LEVEL;
}

export function storedStream(level: GradeLevel): AcademicStream {
  const value = localStorage.getItem('philo-academic-stream') as AcademicStream | null;
  const options = STREAMS_BY_LEVEL[level];
  if (value && options.some((option) => option.value === value)) return value;
  return options[0].value;
}

export function saveProfile(level: GradeLevel, stream: AcademicStream): void {
  localStorage.setItem('philo-grade-level', level);
  localStorage.setItem('philo-academic-stream', stream);
}
