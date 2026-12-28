import { GOODBYE_MS } from '../../../constants/auth';

type Show = (firstName: string | null) => void;

let show: Show | undefined;
let leaving = false;

/** For LogOutGoodbye, which sits above every screen: who is leaving, or null when it is over. */
export function onLogOut(listener: Show): () => void {
  show = listener;
  return () => {
    if (show === listener) {
      show = undefined;
    }
  };
}

/**
 * The Log Out button, as on the website: says goodbye, clears the account and opens Home.
 * The goodbye stays its full time with less motion too: then it is a still picture.
 */
export async function logOutToHome(
  { firstName, logout, goHome }: { firstName?: string; logout: () => Promise<void>; goHome: () => void },
  ms = GOODBYE_MS,
): Promise<void> {
  if (leaving) {
    return;
  }
  leaving = true;
  show?.(firstName?.trim() ?? '');
  try {
    await Promise.all([logout(), new Promise((resolve) => setTimeout(resolve, ms))]);
    goHome(); // still covered, so the signed-out account page never shows
  } finally {
    leaving = false;
    show?.(null);
  }
}
