/**
 * AFOMA colours: the only place in the app where a colour code is written.
 * Approved by the client in December 2026. The website has the same list in
 * lib/theme/colors.js; change both together.
 *
 * Screens use `colors.<role>` below, never a code. `npm run check:colors` fails on a new code.
 */
const palette = {
  /** Buttons, links, selected items: anything you can tap. */
  primary: '#34408F',
  primaryDark: '#283273',
  primarySoft: '#EEF0FB',
  /** Titles and main text, prices included. */
  ink: '#1C1B2E',
  inkSoft: '#56566B',
  /** Behind everything. */
  page: '#FAF8F5',
  /** Cards, forms, sheets, header. */
  card: '#FFFFFF',
  highlight: '#F4EFE8',
  line: '#E7E0D6',
  /** Outline of inputs. */
  field: '#85808F',
  /** Sale label only: sale on saleSoft. */
  sale: '#B4481F',
  saleSoft: '#FCEFE8',
  star: '#E0A100',
  success: '#1B7A4B',
  successSoft: '#E9F6EE',
  warning: '#8A5300',
  warningSoft: '#FDF3DC',
  danger: '#B4182D',
  dangerSoft: '#FDECEE',
} as const;

export const colors = {
  primary: palette.primary,
  primaryPressed: palette.primaryDark,
  primaryHover: palette.primaryDark,
  primarySoft: palette.primarySoft,

  /** Dark text and dark panels. */
  brandBlue: palette.ink,

  /** Older names for a highlighted action; the same indigo as `primary`. */
  secondary: palette.primary,
  secondarySoft: palette.primary,
  secondaryMuted: palette.primarySoft,

  background: palette.page,
  surface: palette.card,
  /** Panel inside a card. */
  surfaceMuted: palette.page,
  /** Image placeholders, table headings, totals. */
  surfaceSecondary: palette.highlight,
  surfaceWhite: palette.card,
  surfaceGrey: palette.highlight,

  textPrimary: palette.ink,
  textSecondary: palette.inkSoft,
  textMuted: palette.inkSoft,
  textSubtle: palette.inkSoft,
  textInverse: palette.card,
  textLink: palette.primary,

  border: palette.line,
  borderStrong: palette.line,
  borderForm: palette.field,
  divider: palette.line,

  sale: palette.sale,
  saleSoft: palette.saleSoft,
  star: palette.star,

  success: palette.success,
  successSoft: palette.successSoft,
  successBg: palette.successSoft,
  warning: palette.warning,
  warningText: palette.warning,
  warningBg: palette.warningSoft,
  error: palette.danger,
  errorBg: palette.dangerSoft,
  errorBorder: palette.danger,

  disabled: palette.line,
  disabledText: palette.inkSoft,
  disabledBg: palette.line,

  /** Prices are always ink; a sale is shown by its "% off" label (priceSale). */
  price: palette.ink,
  priceSale: palette.sale,
  priceStrike: palette.inkSoft,

  overlay: 'rgba(28, 27, 46, 0.45)',
} as const;

export type ColorToken = keyof typeof colors;
