/**
 * AFOMA colours: the only place in the app where a colour code is written.
 * Approved by the client in December 2026. The website has the same list in
 * lib/theme/colors.js; change both together.
 *
 * Screens use `colors.<role>` below, never a code. `npm run check:colors` fails on a new code.
 */
const palette = {
  /** Buttons, links, selected items: anything you can tap. */
  primary: '#1F628E',
  primaryDark: '#184E71',
  primarySoft: '#EBF4FA',
  /** Titles and main text, prices included. */
  ink: '#172554',
  inkSoft: '#475569',
  /** Behind everything. */
  page: '#FFF7ED',
  /** Cards, panels and order totals. */
  card: '#FFEDD5',
  /** Inputs, dropdowns and search boxes. The one being typed in is primarySoft, a locked one is page. */
  input: '#FFFFFF',
  /** Pop-ups, and text on a blue button. */
  white: '#FFFFFF',
  highlight: '#FFEDD5',
  line: '#FED7AA',
  /** Outline of inputs. */
  field: '#7C8798',
  /** Decoration only, never behind or as text. */
  accent: '#F16217',
  /** A price on sale and its "Sale" label. */
  sale: '#C2410C',
  star: '#FBBF24',
  success: '#047857',
  successSoft: '#ECFDF5',
  warning: '#92400E',
  warningSoft: '#FEF3C7',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
} as const;

export const colors = {
  primary: palette.primary,
  primaryPressed: palette.primaryDark,
  primaryHover: palette.primaryDark,
  primarySoft: palette.primarySoft,

  /** Dark text and dark panels. */
  brandBlue: palette.ink,

  /** Older names for a highlighted action; the same blue as `primary`. */
  secondary: palette.primary,
  secondarySoft: palette.primary,
  secondaryMuted: palette.primarySoft,

  background: palette.page,
  surface: palette.card,
  /** Panel inside a card. */
  surfaceMuted: palette.page,
  /** Image placeholders, totals; the same peach as a card. */
  surfaceSecondary: palette.highlight,
  surfaceWhite: palette.white,
  /** Inputs, dropdowns and search boxes. */
  inputBackground: palette.input,
  /** A field that can't be changed. */
  inputLocked: palette.page,
  surfaceGrey: palette.highlight,

  textPrimary: palette.ink,
  textSecondary: palette.inkSoft,
  textMuted: palette.inkSoft,
  textSubtle: palette.inkSoft,
  textInverse: palette.white,
  textLink: palette.primary,

  border: palette.line,
  borderStrong: palette.line,
  borderForm: palette.field,
  /** Outline of text boxes and dropdowns: the brand blue, as on the website. */
  fieldOutline: 'rgba(31, 98, 142, 0.7)',
  /** Around the text box being typed in. */
  fieldGlow: 'rgba(31, 98, 142, 0.2)',
  divider: palette.line,

  sale: palette.sale,
  accent: palette.accent,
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

  /** Prices are ink; a price on sale and its "% off" use priceSale. */
  price: palette.ink,
  priceSale: palette.sale,
  priceStrike: palette.inkSoft,

  overlay: 'rgba(23, 37, 84, 0.45)',
} as const;

export type ColorToken = keyof typeof colors;
