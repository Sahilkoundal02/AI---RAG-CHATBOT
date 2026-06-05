'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';
import { setAuthToken, setUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export default function SignupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignup = async (data: { email: string; password: string; fullName?: string }) => {
    setLoading(true);
    try {
      const res = await authApi.signup(data);
      setAuthToken(res.data.accessToken);
      setUser(res.data.user);
      toast.success('Account created! Welcome 🎉');
      router.push('/chat');
    } catch (err: any) {
      const errMsg =
        err.response?.data?.errors?.[0]?.msg ||
        err.response?.data?.error ||
        'Signup failed';
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-4xl mb-3">🤖</div>
          <h1 className="text-2xl font-bold text-white">Create an account</h1>
          <p className="text-gray-400 mt-2">Start chatting with your documents</p>
        </div>
        <div className="card">
          <AuthForm mode="signup" onSubmit={handleSignup} loading={loading} />
          <p className="text-center text-gray-400 mt-6 text-sm">
            Already have an account?{' '}
            <Link href="/login" className="text-sky-400 hover:text-sky-300">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}