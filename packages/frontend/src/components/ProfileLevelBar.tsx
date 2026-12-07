import { Link } from 'react-router-dom';
import { GraduationCap, Settings2 } from 'lucide-react';
import {
  levelLabel,
  storedLevel,
  storedStream,
  streamLabel,
} from '../constants/curriculum';

/**
 * Shows the level saved in the student's profile and links to the settings
 * page. Content pages must never offer a level switcher: the account level
 * decides which curriculum, methodology and knowledge entries are visible.
 */
export function ProfileLevelBar({ className }: { className?: string }) {
  const level = storedLevel();
  const stream = storedStream(level);

  return (
    <div
      className={[
        'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3',
        className ?? '',
      ].join(' ')}
    >
      <p className="inline-flex flex-wrap items-center gap-1.5 text-sm text-text-secondary">
        <GraduationCap className="h-4 w-4 text-primary" />
        <span>مستواك:</span>
        <strong className="text-text-primary">{levelLabel(level)}</strong>
        <span className="text-text-muted">·</span>
        <span>{streamLabel(stream)}</span>
      </p>
      <Link
        to="/settings"
        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
      >
        <Settings2 className="h-3.5 w-3.5" />
        تغيير من الإعدادات
      </Link>
    </div>
  );
}
