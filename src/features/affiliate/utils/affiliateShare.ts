/** What an affiliate is about to share; `heading` is the sheet's title. */
export interface AffiliateShare {
  heading: string;
  title: string;
  url: string;
}

let show: ((share: AffiliateShare) => void) | null = null;

/** The one AffiliateShareSheet (App.tsx) listens here, so any page can open it. */
export function onAffiliateShare(listener: (share: AffiliateShare) => void): () => void {
  show = listener;
  return () => {
    if (show === listener) show = null;
  };
}

export const openAffiliateShare = (share: AffiliateShare): void => show?.(share);
