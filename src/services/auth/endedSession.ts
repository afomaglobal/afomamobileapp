import axios from 'axios';

import { env } from '../../app/config/env';

let signOut: (() => Promise<void>) | null = null;
let currentToken: () => string | null | undefined = () => null;
let checked = '';

/** AuthProvider says how to sign out here, and which token is in use. */
export function onSessionEnded(handler: () => Promise<void>, token: () => string | null | undefined): () => void {
  signOut = handler;
  currentToken = token;
  return () => {
    signOut = null;
  };
}

/**
 * After a 401: has this session ended (it ran out, or the password was changed on another device)? Then sign
 * out here too. A 401 can have other reasons, so the server decides.
 */
export async function checkSessionEnded(): Promise<void> {
  const token = currentToken()?.trim();
  if (!token || !signOut || checked === token) {
    return;
  }
  checked = token; // many requests fail at once: ask once
  try {
    const { status, data } = await axios.get(`${env.apiUrl}/users/password`, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    if (status === 401 && data?.code === 'SIGNED_OUT') {
      if (currentToken()?.trim() === token) {
        await signOut?.();
      }
      return;
    }
  } catch {
    // no connection: ask again next time
  }
  checked = '';
}
