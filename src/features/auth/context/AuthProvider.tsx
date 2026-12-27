import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { registerSessionAccessTokenFallback } from '../../../services/api/client';
import { getAccessTokenSync, primeAccessTokenInMemory } from '../../../services/storage/secureStorage';
import { onSessionEnded } from '../../../services/auth/endedSession';
import { decodeJwtPayload, isJwtExpired } from '../../../services/auth/jwt';

import {
  requestOtp as requestOtpApi,
  signInWithProvider as signInWithProviderApi,
  verifyOtp as verifyOtpApi,
} from '../api/authApi';
import { signInWithAnswer } from '../api/passkeyApi';
import { rememberPasskey } from '../../../services/storage/passkeyStorage';
import { pickPasskey } from '../utils/passkeys';
import type { AuthContextValue, AuthState, ProviderAccount, StoredUserProfile, VerifyOtpUserPayload } from '../types';
import { readProviderAnswer } from '../utils/providerAnswer';
import { mergeGuestCartIntoAccount } from '../../cart/utils/mergeGuestCartIntoAccount';
import { resolveBackendUserDocumentId } from '../utils/resolveBackendUserDocumentId';
import {
  clearAuthenticatedSession,
  loadAuthenticatedSession,
  saveAuthenticatedSession,
  updateStoredProfile,
} from '../../../services/auth/authSession';
import {
  clearGeoCooldown,
  clearStoredUserPricingInfo,
  getStoredUserPricingInfo,
} from '../../../services/storage/userPricingStorage';
import { ApiError } from '../../../services/api/errors';

const initialState: AuthState = {
  user: null,
  role: null,
  fullAccess: false,
  isAuthenticated: false,
  isLoading: true,
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialState);
  /** Latest auth state for callbacks that must not change identity (e.g. logout). */
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    registerSessionAccessTokenFallback(() => state.user?.accessToken ?? null);
    primeAccessTokenInMemory(state.user?.accessToken);
  }, [state.user?.accessToken]);

  const refreshSession = useCallback(async () => {
    setState((current) => ({ ...current, isLoading: true }));
    try {
      let session = await loadAuthenticatedSession();
      if (!session) {
        session = await loadAuthenticatedSession();
      }

      if (session) {
        primeAccessTokenInMemory(session.user.accessToken);
        setState({
          user: session.user,
          role: session.role,
          fullAccess: session.fullAccess,
          isAuthenticated: true,
          isLoading: false,
        });
        return;
      }

      let shouldClearSession = true;
      setState((current) => {
        const fallbackToken =
          getAccessTokenSync()?.trim() || current.user?.accessToken?.trim() || '';
        const payload = fallbackToken ? decodeJwtPayload(fallbackToken) : null;
        if (fallbackToken && current.user && payload && !isJwtExpired(payload)) {
          shouldClearSession = false;
          primeAccessTokenInMemory(fallbackToken);
          return {
            ...current,
            user: { ...current.user, accessToken: fallbackToken },
            isAuthenticated: true,
            isLoading: false,
          };
        }

        return {
          user: null,
          role: null,
          fullAccess: false,
          isAuthenticated: false,
          isLoading: false,
        };
      });

      if (shouldClearSession) {
        await clearAuthenticatedSession();
      }
    } catch {
      setState((current) => {
        const fallbackToken =
          getAccessTokenSync()?.trim() || current.user?.accessToken?.trim() || '';
        const payload = fallbackToken ? decodeJwtPayload(fallbackToken) : null;
        if (fallbackToken && current.user && payload && !isJwtExpired(payload)) {
          primeAccessTokenInMemory(fallbackToken);
          return { ...current, isLoading: false };
        }
        return {
          user: null,
          role: null,
          fullAccess: false,
          isAuthenticated: false,
          isLoading: false,
        };
      });
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const requestOtp = useCallback(async (email: string) => {
    const response = await requestOtpApi(email);
    if (!response.success || !response.otpToken) {
      throw new ApiError(response.error || response.message || 'Sign-in request failed');
    }
    return { otpToken: response.otpToken };
  }, []);

  const startSession = useCallback(async (user: VerifyOtpUserPayload) => {
    const session = await saveAuthenticatedSession(user);
    primeAccessTokenInMemory(session.user.accessToken);
    registerSessionAccessTokenFallback(() => session.user.accessToken);
    const userId = resolveBackendUserDocumentId(session.user);

    if (userId) {
      try {
        const userInfo = await getStoredUserPricingInfo();
        await mergeGuestCartIntoAccount(userId, userInfo);
      } catch {
        // Cart merge should not block successful sign-in.
      }
    }

    setState({
      user: session.user,
      role: session.role,
      fullAccess: session.fullAccess,
      isAuthenticated: true,
      isLoading: false,
    });
  }, []);

  const verifyOtp = useCallback(async ({ otp, otpToken }: { otp: string; otpToken: string }) => {
    const response = await verifyOtpApi(otp, otpToken);
    if (!response.success || !response.user) {
      throw new ApiError(response.message || 'Invalid OTP', 400);
    }
    await startSession(response.user);
  }, [startSession]);

  const signInWithProvider = useCallback(async (account: ProviderAccount, afomaEmail?: string) => {
    const result = readProviderAnswer(account, await signInWithProviderApi(account, afomaEmail));
    if (result.kind === 'signedIn') {
      await startSession(result.user);
    }
    return result;
  }, [startSession]);

  const signInWithPasskey = useCallback(async () => {
    const picked = await pickPasskey();
    if (!picked) {
      return false;
    }
    let answer;
    try {
      answer = await signInWithAnswer(picked.response, picked.token);
    } catch (error) {
      if (error instanceof ApiError && error.data?.status === 'PASSKEY_UNKNOWN') {
        await rememberPasskey(false); // removed in My Account
      }
      throw error;
    }
    if (!answer.success || !answer.user) {
      throw new ApiError(answer.message || "Your passkey didn't work. Please sign in with your email.");
    }
    await rememberPasskey(true);
    await startSession(answer.user);
    return true;
  }, [startSession]);

  const logout = useCallback(async () => {
    // Stop this phone getting the signed-out account's notifications (it kept receiving them, e.g.
    // a seller's chat alerts while signed in as a buyer). Must run while the session is valid.
    const pushUserId = resolveBackendUserDocumentId(stateRef.current.user);
    if (pushUserId) {
      try {
        const { unregisterDevicePushToken } = await import('../../../services/push/pushNotifications');
        await Promise.race([
          unregisterDevicePushToken(pushUserId),
          new Promise((resolve) => setTimeout(resolve, 4000)),
        ]);
      } catch {
        // Never block sign-out; the server also moves the device to whoever signs in next.
      }
    }

    const { disconnectChatSocket } = await import('../../../services/socket/chatSocket');
    disconnectChatSocket();
    registerSessionAccessTokenFallback(() => null);
    primeAccessTokenInMemory(null);
    await clearAuthenticatedSession();
    await clearStoredUserPricingInfo();
    await clearGeoCooldown();
    setState({
      user: null,
      role: null,
      fullAccess: false,
      isAuthenticated: false,
      isLoading: false,
    });
  }, []);

  useEffect(
    () =>
      onSessionEnded(
        async () => {
          await logout();
          Alert.alert('Please Sign In Again', 'You were signed out on this phone.');
        },
        () => stateRef.current.user?.accessToken,
      ),
    [logout],
  );

  const patchUserProfile = useCallback(async (patch: Partial<StoredUserProfile>) => {
    let nextStoredProfile: StoredUserProfile | null = null;

    setState((current) => {
      if (!current.user) {
        return current;
      }

      const { accessToken, ...storedProfile } = current.user;
      nextStoredProfile = { ...storedProfile, ...patch };

      return {
        ...current,
        user: {
          ...nextStoredProfile,
          accessToken,
        },
      };
    });

    if (nextStoredProfile) {
      await updateStoredProfile(nextStoredProfile);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      requestOtp,
      verifyOtp,
      signInWithProvider,
      signInWithPasskey,
      logout,
      refreshSession,
      patchUserProfile,
    }),
    [state, requestOtp, verifyOtp, signInWithProvider, signInWithPasskey, logout, refreshSession, patchUserProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within AuthProvider');
  }
  return context;
}
