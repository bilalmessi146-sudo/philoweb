import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useTheme } from '../context/ThemeContext';
import type { AcademicStream, GradeLevel } from '../types';
import {
  GRADE_LEVELS,
  STREAMS_BY_LEVEL,
  levelLabel,
  saveProfile,
  storedLevel,
  storedStream,
  streamLabel,
} from '../constants/curriculum';
import { Check, GraduationCap, Palette, User } from 'lucide-react';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(() => {
    const savedName = localStorage.getItem('philo-guest-name')?.trim();
    return savedName || 'بلال';
  });
  const [level, setLevel] = useState<GradeLevel>(() => storedLevel());
  const [stream, setStream] = useState<AcademicStream>(() => storedStream(storedLevel()));
  const [saved, setSaved] = useState(false);

  const streamOptions = useMemo(() => STREAMS_BY_LEVEL[level], [level]);

  const changeLevel = (value: GradeLevel) => {
    setLevel(value);
    setStream(STREAMS_BY_LEVEL[value][0].value);
    setSaved(false);
  };

  const save = () => {
    const cleanName = name.trim();
    if (cleanName) localStorage.setItem('philo-guest-name', cleanName);
    saveProfile(level, stream);
    setSaved(true);
    window.setTimeout(() => window.location.reload(), 500);
  };

  return (
    <div className="main-content max-w-4xl" dir="rtl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">الإعدادات</h1>
        <p className="text-text-muted mt-2">خصص ملفك الدراسي وتجربتك في الموقع.</p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-primary" /> الملف الشخصي</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input label="الاسم المعروض" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> المستوى الدراسي</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Select
              label="المستوى"
              value={level}
              onChange={(e) => changeLevel(e.target.value as GradeLevel)}
              options={GRADE_LEVELS.map((item) => ({ value: item.value, label: item.label }))}
            />
            <Select
              label="الشعبة"
              value={stream}
              onChange={(e) => { setStream(e.target.value as AcademicStream); setSaved(false); }}
              options={streamOptions}
            />
            <div className="sm:col-span-2 rounded-lg bg-primary/5 border border-primary/15 p-3 text-sm text-text-secondary">
              سيُعتمد هذا المستوى افتراضياً في التصحيح القادم: <strong>{levelLabel(level)}</strong> · <strong>{streamLabel(stream)}</strong>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Palette className="w-5 h-5 text-primary" /> المظهر</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>الوضع الداكن</Button>
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>الوضع الفاتح</Button>
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button onClick={save} leftIcon={<Check className="w-4 h-4" />}>حفظ الإعدادات</Button>
          {saved && <span className="text-sm text-success">تم الحفظ، جارٍ تحديث الصفحة...</span>}
        </div>
      </div>
    </div>
  );
}
