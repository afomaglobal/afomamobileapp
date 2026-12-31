/** What an affiliate or seller is about to share; `heading` is the sheet's title. */
export interface AffiliateShare {
  heading: string;
  title: string;
  url: string;
  /** A seller: the page's own address, with one of their coupons when the page is theirs. */
  isSeller?: boolean;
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
