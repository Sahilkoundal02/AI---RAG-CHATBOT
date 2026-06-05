import Cookies from 'js-cookie';
import { User } from '@/types';

export const setAuthToken = (token: string) => {
  Cookies.set('accessToken', token, {
    expires: 1 / 96, // 15 minutes
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  });
};

export const removeAuthToken = () => {
  Cookies.remove('accessToken');
};

export const getAuthToken = () => Cookies.get('accessToken');

export const setUser = (user: User) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('user', JSON.stringify(user));
  }
};

export const getUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
};

export const clearAuth = () => {
  removeAuthToken();
  if (typeof window !== 'undefined') {
    localStorage.removeItem('user');
  }
};

export const isAuthenticated = (): boolean => {
  return !!getAuthToken() && !!getUser();
};