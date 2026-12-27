/**
 * What went wrong when the phone was asked for a passkey. iPhone and Android say it in their own words:
 * a code such as ERR_USER_CANCELLED, or a message such as "UserCancelled".
 */
export function passkeyProblem(error: unknown): 'closed' | 'none' | 'known' | 'other' {
  const { code = '', message = '' } = (error ?? {}) as { code?: string; message?: string };
  const said = `${code} ${message}`.replace(/[\s_]/g, '').toLowerCase();
  if (said.includes('usercancel')) {
    return 'closed';
  }
  if (said.includes('nocredential')) {
    return 'none';
  }
  return said.includes('invalidstateerror') ? 'known' : 'other';
}
