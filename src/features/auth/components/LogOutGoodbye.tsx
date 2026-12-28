import { useEffect, useState } from 'react';

import { onLogOut } from '../utils/logOut';
import { Goodbye } from './SignInMotion';

/** Above every screen, so it still covers the app while Home opens underneath. */
export function LogOutGoodbye() {
  const [firstName, setFirstName] = useState<string | null>(null);
  useEffect(() => onLogOut(setFirstName), []);
  return <Goodbye firstName={firstName} />;
}
