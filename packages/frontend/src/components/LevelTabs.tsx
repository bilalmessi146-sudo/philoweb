import { GraduationCap } from 'lucide-react';
import { clsx } from 'clsx';
import { GRADE_LEVELS } from '../constants/curriculum';
import type { GradeLevel } from '../types';

interface LevelTabsProps {
  value: GradeLevel;
  onChange: (level: GradeLevel) => void;
  label?: string;
}

export function LevelTabs({ value, onChange, label = 'اعرض مقرر:' }: LevelTabsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="اختيار المستوى الدراسي">
      <span className="inline-flex items-center gap-1.5 text-sm text-text-muted">
        <GraduationCap className="h-4 w-4" />
        {label}
      </span>
      {GRADE_LEVELS.map((level) => (
        <button
          key={level.value}
          type="button"
          onClick={() => onChange(level.value)}
          className={clsx('chip', value === level.value && 'chip-active')}
          aria-pressed={value === level.value}
        >
          {level.label}
        </button>
      ))}
    </div>
  );
}
