import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../lib/api';
import { disconnectSocketClient } from '../lib/socket';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      organization: null,
      token: null,
      loading: true,

      login: async (email, password) => {
        try {
          const res = await api.post('/auth/login', { email, password });
          const { user, token } = res.data.data;
          set({ user, token, loading: false });
          await get().fetchMe();
          return user;
        } catch (error) {
          set({ loading: false });
          throw error;
        }
      },

      register: async (
        name,
        practiceName,
        email,
        password,
        invitationToken,
        accountType = 'provider',
        category = ''
      ) => {
        try {
          const res = await api.post('/auth/register', {
            name,
            practiceName,
            email,
            password,
            invitation: invitationToken || undefined,
            accountType,
            category: category || undefined,
          });
          const { user, token } = res.data.data;
          set({ user, token, loading: false });
          await get().fetchMe();
          return user;
        } catch (error) {
          set({ loading: false });
          throw error;
        }
      },

      completeGoogleLogin: (token) => {
        set({ user: null, token, loading: true });
      },

      initiateGoogleOAuth: async (intent = 'login', accountType = 'provider') => {
        const clientOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;
        const res = await api.get('/auth/google/url', {
          params: { intent, accountType, clientOrigin },
        });
        const url = res.data?.data?.url;
        if (!url) {
          throw new Error('The server did not return a Google sign-in URL.');
        }
        window.location.href = url;
      },

      fetchMe: async () => {
        try {
          const res = await api.get('/auth/me');
          if (res.data?.data?.user) {
            set({
              user: res.data.data.user,
              organization: res.data.data.organization || null,
              loading: false,
            });
            return res.data.data.user;
          }
        } catch (error) {
          set({ user: null, organization: null, token: null, loading: false });
        }
        return null;
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch (e) {
          // Ignore network errors during logout
        }
        if (typeof window !== 'undefined') {
          localStorage.removeItem('auth-storage');
        }
        disconnectSocketClient();
        set({ user: null, organization: null, token: null, loading: false });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);
