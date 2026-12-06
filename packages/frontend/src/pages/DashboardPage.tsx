import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LoadingSpinner, SkeletonCard } from '../components/ui/LoadingSpinner';
import {
  PlusCircle,
  FileText,
  TrendingUp,
  Target,
  Award,
  BookOpen,
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { clsx } from 'clsx';
import { levelShort, storedLevel, storedStream, streamLabel } from '../constants/curriculum';

type Assignment = {
  id: string;
  title?: string;
  assignmentType: string;
  assignmentQuestion: string;
  status: string;
  academicStream?: string;
  gradeLevel?: string;
  overallGrade?: number | null;
  understandingScore?: number | null;
  analysisScore?: number | null;
  discussionScore?: number | null;
  synthesisScore?: number | null;
  formalScore?: number | null;
  createdAt: string;
  correctedAt?: string;
};

const skillDefinitions = [
  { key: 'understandingScore', label: 'الفهم', max: 4 },
  { key: 'analysisScore', label: 'التحليل', max: 5 },
  { key: 'discussionScore', label: 'المناقشة', max: 5 },
  { key: 'synthesisScore', label: 'التركيب', max: 3 },
  { key: 'formalScore', label: 'الجوانب الشكلية', max: 3 },
] as const;

const ASSIGNMENT_TYPE_LABELS: Record<string, string> = {
  philosophical_text: 'نص فلسفي',
  quotation: 'اقتباس فلسفي',
  open_question: 'سؤال مفتوح',
};

const STATUS_LABELS: Record<string, { label: string; icon: React.ReactNode; className: string }> = {
  pending: { label: 'في الانتظار', icon: <Clock className="w-4 h-4" />, className: 'badge-warning' },
  processing: { label: 'قيد المعالجة', icon: <LoadingSpinner size="sm" className="text-warning" />, className: 'badge-info' },
  completed: { label: 'مكتمل', icon: <CheckCircle className="w-4 h-4" />, className: 'badge-success' },
  failed: { label: 'فشل', icon: <XCircle className="w-4 h-4" />, className: 'badge-error' },
};

export function DashboardPage() {
  const navigate = useNavigate();
  const currentLevel = storedLevel();
  const currentStream = storedStream(currentLevel);
  const displayName = localStorage.getItem('philo-guest-name')?.trim() || 'بلال';
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalAssignments: 0,
    completedAssignments: 0,
    averageGrade: 0,
    bestGrade: 0,
  });

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const response = await api.getAssignments(1, 100);
      const userAssignments = response.assignments;
      setAssignments(userAssignments);

      // Calculate stats from real corrections
      const completed = userAssignments.filter(a => a.status === 'completed' && typeof a.overallGrade === 'number');
      const grades = completed.map(a => a.overallGrade!);
      
      setStats({
        totalAssignments: userAssignments.length,
        completedAssignments: completed.length,
        averageGrade: grades.length > 0 ? grades.reduce((a, b) => a + b, 0) / grades.length : 0,
        bestGrade: grades.length > 0 ? Math.max(...grades) : 0,
      });
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewCorrection = () => {
    navigate('/new-correction');
  };

  const completedAssignments = assignments.filter(
    (assignment) => assignment.status === 'completed' && typeof assignment.overallGrade === 'number'
  );
  const skills = skillDefinitions.map((skill) => {
    const values = completedAssignments
      .map((assignment) => assignment[skill.key])
      .filter((value): value is number => typeof value === 'number');
    const average = values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
    return { ...skill, average, hasData: values.length > 0 };
  });
  const weakestSkill = skills
    .filter((skill) => skill.hasData)
    .sort((a, b) => a.average / a.max - b.average / b.max)[0];

  const getAssignmentTypeIcon = (type: string) => {
    switch (type) {
      case 'philosophical_text': return <BookOpen className="w-4 h-4" />;
      case 'quotation': return <Award className="w-4 h-4" />;
      case 'open_question': return <Target className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const formatDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : format(date, 'dd MMM yyyy', { locale: ar });
  };

  if (isLoading) {
    return (
      <div className="main-content animate-fadeIn">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          {[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="main-content animate-fadeIn">
      {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              مرحباً، {displayName} 👋
            </h1>
            <p className="text-text-muted mt-1">
              تابع تقدمك في الفلسفة وحسّن مهاراتك الكتابية
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="badge badge-info">{levelShort(currentLevel)}</span>
              <span className="badge">{streamLabel(currentStream)}</span>
              <span className="text-text-muted">· المنهجية المغربية</span>
            </div>
          </div>
          <Button onClick={handleNewCorrection} leftIcon={<PlusCircle className="w-5 h-5" />}>
            تصحيح جديد
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card hoverable>
            <CardContent className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-text-primary">{stats.totalAssignments}</p>
                <p className="text-sm text-text-muted">إجمالي المقالات</p>
              </div>
            </CardContent>
          </Card>

          <Card hoverable>
            <CardContent className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-success" />
              </div>
              <div>
                <p className="text-2xl font-bold text-text-primary">{stats.completedAssignments}</p>
                <p className="text-sm text-text-muted">مقالات مصححة</p>
              </div>
            </CardContent>
          </Card>

          <Card hoverable>
            <CardContent className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-warning" />
              </div>
              <div>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.completedAssignments > 0 ? `${stats.averageGrade.toFixed(1)}/20` : '—'}
                </p>
                <p className="text-sm text-text-muted">المعدل العام</p>
              </div>
            </CardContent>
          </Card>

          <Card hoverable>
            <CardContent className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center">
                <Award className="w-6 h-6 text-accent" />
              </div>
              <div>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.completedAssignments > 0 ? `${stats.bestGrade.toFixed(1)}/20` : '—'}
                </p>
                <p className="text-sm text-text-muted">أعلى تقدير</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          {/* Grade Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>توزيع التقديرات</CardTitle>
              <CardDescription>نظرة عامة على درجات مقالاتك المصححة</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  { label: 'ممتاز (16-20)', range: [16, 20], color: 'progress-fill-excellent' },
                  { label: 'جيد (12-15.9)', range: [12, 15.9], color: 'progress-fill-good' },
                  { label: 'مقبول (10-11.9)', range: [10, 11.9], color: 'progress-fill-average' },
                  { label: 'غير كافٍ (<10)', range: [0, 9.9], color: 'progress-fill-poor' },
                ].map((item, index) => {
                  const count = assignments.filter(a => 
                    typeof a.overallGrade === 'number' && 
                    a.overallGrade >= item.range[0] && 
                    a.overallGrade <= item.range[1]
                  ).length;
                  const percentage = stats.completedAssignments > 0 
                    ? (count / stats.completedAssignments) * 100 
                    : 0;
                  
                  return (
                    <div key={index} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-text-secondary">{item.label}</span>
                        <span className="font-medium text-text-primary">{count} ({percentage.toFixed(0)}%)</span>
                      </div>
                      <div className="progress-bar">
                        <div 
                          className={`progress-fill ${item.color}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Skills Progress */}
          <Card>
            <CardHeader>
              <CardTitle>المهارات الفلسفية</CardTitle>
              <CardDescription>
                {weakestSkill
                  ? `مبني على ${completedAssignments.length} تصحيح مكتمل · أضعف مهارة: ${weakestSkill.label}`
                  : 'ستظهر المؤشرات بعد أول تصحيح مكتمل'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {completedAssignments.length === 0 ? (
                <p className="py-8 text-center text-text-muted">لا توجد نتائج حقيقية بعد.</p>
              ) : (
                <div className="space-y-5">
                  {skills.map((skill) => {
                    const percentage = skill.max > 0 ? (skill.average / skill.max) * 100 : 0;
                    const color = percentage >= 80
                      ? 'progress-fill-excellent'
                      : percentage >= 60
                        ? 'progress-fill-good'
                        : percentage >= 40
                          ? 'progress-fill-average'
                          : 'progress-fill-poor';
                    return (
                      <div key={skill.key} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium text-text-primary">{skill.label}</span>
                          <span className="text-text-secondary">{skill.average.toFixed(1)}/{skill.max}</span>
                        </div>
                        <div className="progress-bar">
                          <div
                            className={`progress-fill ${color}`}
                            style={{ width: `${Math.min(100, percentage)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Assignments */}
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>المقالات الأخيرة</CardTitle>
              <CardDescription>{assignments.length} مقال في المجموع</CardDescription>
            </div>
            <Link to="/my-corrections">
              <Button variant="ghost" size="sm" rightIcon={<ArrowLeft className="w-4 h-4" />}>
                عرض الكل
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {assignments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
                <FileText className="w-16 h-16 text-text-muted/50 mb-4" />
                <h3 className="text-lg font-medium text-text-primary mb-2">لا توجد مقالات بعد</h3>
                <p className="text-text-muted mb-6">ابدأ بتصحيح مقالك الفلسفي الأول</p>
                <Button onClick={handleNewCorrection} leftIcon={<PlusCircle className="w-4 h-4" />}>
                  تصحيح جديد
                </Button>
              </div>
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>العنوان / النوع</th>
                      <th className="hidden md:table-cell">الحالة</th>
                      <th className="hidden lg:table-cell">التقدير</th>
                      <th>التاريخ</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.slice(0, 10).map((assignment) => {
                      const statusInfo = STATUS_LABELS[assignment.status] || STATUS_LABELS.pending;
                      
                      return (
                        <tr key={assignment.id} className="cursor-pointer hover:bg-tertiary/50">
                          <td className="pr-4">
                            <Link to={`/correction/${assignment.id}`} className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                                {getAssignmentTypeIcon(assignment.assignmentType)}
                              </div>
                              <div>
                                <p className="font-medium text-text-primary truncate max-w-xs">
                                  {assignment.title || 'بدون عنوان'}
                                </p>
                                <p className="text-xs text-text-muted">
                                  {ASSIGNMENT_TYPE_LABELS[assignment.assignmentType] || assignment.assignmentType}
                                </p>
                              </div>
                            </Link>
                          </td>
                          <td className="hidden md:table-cell">
                            <span className={clsx('badge', statusInfo.className)}>
                              {statusInfo.icon}
                              <span className="ml-1">{statusInfo.label}</span>
                            </span>
                          </td>
                          <td className="hidden lg:table-cell">
                            {typeof assignment.overallGrade === 'number' ? (
                              <div className="grade-indicator" style={{ width: 48, height: 48, fontSize: '1.125rem' }}>
                                {assignment.overallGrade.toFixed(1)}
                              </div>
                            ) : (
                              <span className="text-text-muted">—</span>
                            )}
                          </td>
                          <td className="text-text-muted whitespace-nowrap">
                            {formatDate(assignment.createdAt)}
                          </td>
                          <td className="pl-4">
                            <Link 
                              to={`/correction/${assignment.id}`}
                              className="text-text-muted hover:text-primary transition-colors"
                              aria-label="عرض التفاصيل"
                            >
                              <ArrowLeft className="w-5 h-5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid gap-4 md:grid-cols-3 mt-8 animate-fadeIn">
          <Link to="/new-correction">
            <Card variant="outlined" hoverable className="text-center py-6">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <PlusCircle className="w-7 h-7 text-primary" />
              </div>
              <h3 className="font-semibold text-text-primary mb-1">تصحيح جديد</h3>
              <p className="text-sm text-text-muted">أرسل مقالاً فلسفياً للتصحيح</p>
            </Card>
          </Link>
          <Link to="/methodology">
            <Card variant="outlined" hoverable className="text-center py-6">
              <div className="w-14 h-14 rounded-xl bg-secondary/10 flex items-center justify-center mx-auto mb-4">
                <BookOpen className="w-7 h-7 text-secondary" />
              </div>
              <h3 className="font-semibold text-text-primary mb-1">المنهجية</h3>
              <p className="text-sm text-text-muted">تعلم طريقة كتابة المقال الفلسفي</p>
            </Card>
          </Link>
          <Link to="/knowledge-base">
            <Card variant="outlined" hoverable className="text-center py-6">
              <div className="w-14 h-14 rounded-xl bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <Award className="w-7 h-7 text-accent" />
              </div>
              <h3 className="font-semibold text-text-primary mb-1">قاعدة المعرفة</h3>
              <p className="text-sm text-text-muted">مفاهيم وفلاسفة ومراجع المنهج</p>
            </Card>
          </Link>
        </div>
    </div>
  );
}