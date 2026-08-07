/**
 * Colours and style objects for the payment dialog.
 *
 * Inline styles rather than `className`, for exactly the reason
 * `order/components/product-modal.tsx` gives: a styled component rendered
 * inside a dialog overlay crashes in react-native-css (`path.split` on an
 * undefined `nativeStyleMapping` entry) — see AGENTS.md. Values mirror the
 * light-theme tokens in `src/global.css`, so like that dialog this one does
 * **not** follow dark mode.
 *
 * **Every style in this module is a module-level constant, here or at the top
 * of the file that uses it.** A `style={{ ... }}` literal allocates a new
 * object on every render, and a new object is never `Object.is`-equal to the
 * last one — so a memoised child receiving it re-renders every single time and
 * the `memo` around it does nothing but cost a comparison. Hoisting is what
 * makes the memoisation in this module real rather than decorative.
 *
 * `success` has no token in `global.css` yet. A paid tender needs a green that
 * is not `--primary`, so one is named here; move it into the theme when the
 * dialog stops being a mockup.
 */
export const C = {
  card: '#FFFFFF',
  foreground: '#0A0A0A',
  muted: '#737373',
  border: '#E5E5E5',
  secondary: '#F5F5F5',
  destructive: '#E7000B',
  primary: '#171717',
  primaryForeground: '#FAFAFA',
  success: '#16803C',
  successSurface: '#F0FDF4',
} as const;

/** 44pt tap target — the height the product dialog's fields already use. */
export const TAP = 44;

/** The right column, whichever panel is in it. */
export const PANEL = { flex: 1, padding: 20 } as const;

export const LABEL = {
  fontSize: 12,
  fontWeight: '500',
  color: C.muted,
  textTransform: 'uppercase',
  letterSpacing: 0.6,
} as const;

export const SECTION_TITLE = {
  fontSize: 14,
  fontWeight: '500',
  color: C.foreground,
} as const;

export const HINT = { fontSize: 11, color: C.muted } as const;

export const BODY_MUTED = { fontSize: 12, color: C.muted } as const;

export const DIVIDER = { height: 1, backgroundColor: C.border } as const;

export const ROW_BETWEEN = {
  flexDirection: 'row',
  justifyContent: 'space-between',
} as const;
