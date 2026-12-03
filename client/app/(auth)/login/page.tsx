'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Github, ArrowRight, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { API_BASE_URL, ApiClientError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginContent() {
  const { login, setTokenAndRefresh } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  // Handle JWT token returned from optional GitHub OAuth callback
  useEffect(() => {
    const oauthToken =
      new URLSearchParams(window.location.hash.slice(1)).get('token') ||
      searchParams.get('token');
    if (!oauthToken) return;
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    );
    setTokenAndRefresh(oauthToken).then((me) => {
      if (me?.user) {
        toast({ title: 'Signed in with GitHub', variant: 'success' });
        router.replace(me.user.role === 'ADMIN' ? '/admin' : '/app');
      } else {
        setServerError('GitHub OAuth session could not be verified.');
      }
    }).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'GitHub sign-in failed.';
      setServerError(message);
      toast({ title: 'GitHub sign-in failed', description: message, variant: 'error' });
    });
  }, [searchParams, setTokenAndRefresh, router, toast]);

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      toast({ title: 'Welcome back', description: `Signed in as ${user.email}`, variant: 'success' });
      const nextPath = searchParams.get('next');
      if (nextPath && nextPath.startsWith('/')) {
        router.replace(nextPath);
      } else {
        router.replace(user.role === 'ADMIN' ? '/admin' : '/app');
      }
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to sign in right now. Please try again.';
      setServerError(msg);
      toast({ title: 'Sign in failed', description: msg, variant: 'error' });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#A3E635] hover:underline"
          >
            <Sparkles className="h-4 w-4" />
            GH Portfolio
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Sign in to your workspace</h1>
          <p className="text-sm text-slate-400">
            Manage your GitHub-powered developer portfolio and resume.
          </p>
        </div>

        <Card className="bg-[#151922] border border-slate-800 p-6 space-y-5">
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-sm text-red-200"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-200">
                Email address
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-[#EF4444]">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-200">
                Password
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#4F46E5] rounded p-0.5"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-[#EF4444]">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full justify-center gap-2">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#151922] px-2 text-slate-400">Or continue with</span>
            </div>
          </div>

          <a
            href={`${API_BASE_URL}/auth/github`}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0B0D12] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70 transition focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
          >
            <Github className="h-4 w-4" />
            Sign in with GitHub
          </a>

          <p className="text-center text-sm text-slate-400">
            New here?{' '}
            <Link href="/signup" className="text-[#A3E635] font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#0B0D12]" />}>
        <LoginContent />
      </Suspense>
    </AuthProvider>
  );
}
