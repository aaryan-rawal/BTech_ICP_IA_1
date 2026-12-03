'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, ArrowRight, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { ApiClientError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password is too long'),
  githubUsername: z
    .string()
    .trim()
    .regex(
      /^$|^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/,
      'Enter a valid GitHub username or leave blank',
    )
    .optional(),
});

type SignupFormValues = z.infer<typeof signupSchema>;

function SignupContent() {
  const { register: registerUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const prefilledUsername = searchParams.get('username') || '';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: '',
      password: '',
      githubUsername: prefilledUsername,
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setServerError(null);
    try {
      await registerUser(values.email, values.password, values.githubUsername || undefined);
      toast({
        title: 'Account created',
        description: 'Let’s generate your developer portfolio.',
        variant: 'success',
      });
      if (values.githubUsername) {
        router.replace(`/app/generate?username=${encodeURIComponent(values.githubUsername)}`);
      } else {
        router.replace('/app/generate');
      }
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Could not create account. Please try again.';
      setServerError(msg);
      toast({ title: 'Sign up failed', description: msg, variant: 'error' });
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
          <h1 className="text-2xl font-bold tracking-tight">Create your creator account</h1>
          <p className="text-sm text-slate-400">
            Turn your public GitHub repositories into a live portfolio and ATS resume.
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
              <label htmlFor="signup-email" className="block text-sm font-medium text-slate-200">
                Email address
              </label>
              <Input
                id="signup-email"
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
              <label htmlFor="signup-gh" className="block text-sm font-medium text-slate-200">
                GitHub username <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <Input
                id="signup-gh"
                type="text"
                placeholder="octocat"
                {...register('githubUsername')}
              />
              {errors.githubUsername && (
                <p className="text-xs text-[#EF4444]">{errors.githubUsername.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="signup-password" className="block text-sm font-medium text-slate-200">
                Password
              </label>
              <div className="relative">
                <Input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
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
              {isSubmitting ? 'Creating account...' : 'Create account'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link href="/login" className="text-[#A3E635] font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function SignupPage() {
  return (
    <AuthProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#0B0D12]" />}>
        <SignupContent />
      </Suspense>
    </AuthProvider>
  );
}
