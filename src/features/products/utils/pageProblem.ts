import { ApiError } from '../../../services/api/errors';

/** `missing`: the listing or shop no longer exists. `temporary`: it couldn't load just now. */
export type PageProblemKind = 'missing' | 'temporary';

/** Same wording as the website's missing page and temporary-problem page. No error codes. */
export const PAGE_PROBLEMS: Record<PageProblemKind, { heading: string; message: string; note: string }> = {
  missing: {
    heading: "Oops! We can't find that page.",
    message: "It looks like the page you're looking for is no longer available or may have moved.",
    note: "But there's plenty more to discover on AFOMA.",
  },
  temporary: {
    heading: "We're having a temporary problem.",
    message: "This page couldn't load just now.",
    note: 'Please check your connection and try again in a moment.',
  },
};

export function getPageProblemKind(error: unknown): PageProblemKind {
  return error instanceof ApiError && error.statusCode === 404 ? 'missing' : 'temporary';
}
