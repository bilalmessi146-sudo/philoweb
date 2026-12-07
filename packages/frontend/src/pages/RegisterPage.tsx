import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { LogoMark, LogoWordmark } from '../components/brand/Logo';
import { Select } from '../components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Eye, EyeOff, Mail, Lock, User, Shield } from 'lucide-react';
import type { AcademicStream, GradeLevel } from '../types';
import { GRADE_LEVELS, STREAMS_BY_LEVEL, saveProfile } from '../constants/curriculum';

export function RegisterPage() {
  const { register } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState<{
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    gradeLevel: GradeLevel | '';
    academicStream: AcademicStream | '';
  }>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    gradeLevel: '',
    academicStream: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.fullName.trim()) newErrors.fullName = 'الاسم الكامل مطلوب';
    else if (formData.fullName.trim().length < 2) newErrors.fullName = 'الاسم يجب أن يكون حرفين على الأقل';
    if (!formData.email) newErrors.email = 'البريد الإلكتروني مطلوب';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'بريد إلكتروني غير صالح';
    if (!formData.password) newErrors.password = 'كلمة المرور مطلوبة';
    else if (formData.password.length < 8) newErrors.password = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
    if (!formData.confirmPassword) newErrors.confirmPassword = 'تأكيد كلمة المرور مطلوب';
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'كلمتا المرور غير متطابقتين';
    if (!formData.gradeLevel) newErrors.gradeLevel = 'يجب اختيار المستوى الدراسي';
    if (!formData.academicStream) newErrors.academicStream = 'يجب اختيار الشعبة الدراسية';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      await register({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName.trim(),
        academicStream: formData.academicStream as AcademicStream,
        gradeLevel: formData.gradeLevel as GradeLevel,
      });
      saveProfile(formData.gradeLevel as GradeLevel, formData.academicStream as AcademicStream);
      success('مرحباً بك!', 'تم إنشاء حسابك بنجاح');
      navigate('/dashboard');
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { error?: string } } };
      error('فشل التسجيل', axiosError.response?.data?.error || 'حدث خطأ غير متوقع');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    if (field === 'gradeLevel') {
      const level = value as GradeLevel;
      setFormData((prev) => ({
        ...prev,
        gradeLevel: level,
        academicStream: STREAMS_BY_LEVEL[level][0].value,
      }));
      setErrors((prev) => ({ ...prev, gradeLevel: '', academicStream: '' }));
      return;
    }
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-bg-primary">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8 animate-fadeIn">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-4">
            <LogoMark size={48} />
            <LogoWordmark size="lg" />
          </Link>
          <p className="text-text-muted">مصحح المقالات الفلسفية بالذكاء الاصطناعي</p>
        </div>

        {/* Register Card */}
        <Card className="animate-slideUp">
          <CardHeader className="text-center">
            <CardTitle>إنشاء حساب جديد</CardTitle>
            <CardDescription>انضم إلى آلاف طلاب البكالوريا لتحسين مقالاتهم الفلسفية</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="الاسم الكامل"
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                error={errors.fullName}
                placeholder="محمد العلوي"
                leftIcon={<User className="w-5 h-5" />}
                autoComplete="name"
                required
              />
              <Input
                label="البريد الإلكتروني"
                type="email"
                name="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                error={errors.email}
                placeholder="example@email.com"
                leftIcon={<Mail className="w-5 h-5" />}
                autoComplete="email"
                required
              />
              <Select
                label="المستوى الدراسي"
                name="gradeLevel"
                value={formData.gradeLevel}
                onChange={(e) => handleChange('gradeLevel', e.target.value)}
                error={errors.gradeLevel}
                options={GRADE_LEVELS.map((item) => ({ value: item.value, label: item.label }))}
                placeholder="اختر مستواك"
                required
              />
              <Select
                label="الشعبة الدراسية"
                name="academicStream"
                value={formData.academicStream}
                onChange={(e) => handleChange('academicStream', e.target.value)}
                error={errors.academicStream}
                options={formData.gradeLevel ? STREAMS_BY_LEVEL[formData.gradeLevel as GradeLevel] : []}
                placeholder={formData.gradeLevel ? 'اختر شعبتك' : 'اختر المستوى أولاً'}
                disabled={!formData.gradeLevel}
                required
              />
              <Input
                label="كلمة المرور"
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={(e) => handleChange('password', e.target.value)}
                error={errors.password}
                placeholder="••••••••"
                leftIcon={<Lock className="w-5 h-5" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-text-muted hover:text-text-primary"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
                autoComplete="new-password"
                required
                helperText="8 أحرف على الأقل"
              />
              <Input
                label="تأكيد كلمة المرور"
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={(e) => handleChange('confirmPassword', e.target.value)}
                error={errors.confirmPassword}
                placeholder="••••••••"
                leftIcon={<Lock className="w-5 h-5" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="text-text-muted hover:text-text-primary"
                    aria-label={showConfirmPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                }
                autoComplete="new-password"
                required
              />
            </form>
          </CardContent>
          <CardFooter className="flex-col gap-4">
            <Button type="submit" fullWidth isLoading={isLoading} className="w-full">
              <Shield className="w-4 h-4" />
              إنشاء الحساب
            </Button>
            <p className="text-sm text-text-muted text-center">
              لديك حساب بالفعل؟{' '}
              <Link to="/login" className="text-primary hover:underline font-medium">
                تسجيل الدخول
              </Link>
            </p>
          </CardFooter>
        </Card>

        {/* Info */}
        <div className="mt-6 p-4 bg-tertiary/50 rounded-lg border border-border/50 text-center animate-fadeIn">
          <p className="text-sm text-text-muted">
            <strong className="text-text-secondary">ملاحظة:</strong> يتم تصحيح المقالات عبر نموذج Gemini من الخادم، ولا تُحفظ مفاتيح API في الواجهة.
          </p>
        </div>
      </div>
    </div>
  );
}