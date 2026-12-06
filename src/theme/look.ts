/**
 * The three looks, and how the two controls in the user menu move between them.
 *
 * New design / classic Light / classic Dark -- one at a time (owner,
 * 2026-12-03). The new design has no dark form in the menu: while it is on the
 * colour mode is light, and the mode in use before it is kept in `before` so
 * switching the design off again goes back to it.
 *
 * Pure on purpose -- no window, no storage, no imports -- so
 * `node scripts/check-look.mjs` can run it. theme/design.ts does the storing
 * and the painting.
 */
export type Design = 'classic' | 'brand';
export type ColorMode = 'light' | 'dark';
/** What the three-way mode control shows. `off` is the new design. */
export type ModeChoice = 'off' | ColorMode;

export type Look = {
  design: Design;
  /** What `color-theme` holds and whether <html> wears `dark`. Light while the design is brand. */
  mode: ColorMode;
  /** The mode to return to when the new design is switched off. */
  before: ColorMode;
};

/**
 * Make stored values into a look that can exist.
 *
 * Brand with dark was possible before the looks became exclusive; it lands on
 * the new design, and dark becomes the mode to go back to.
 */
export const settle = (design: Design, mode: ColorMode, before: ColorMode): Look =>
  design === 'brand'
    ? { design, mode: 'light', before: mode === 'dark' ? 'dark' : before }
    : { design, mode, before: mode };

/** The "New design" switch. */
export const withDesign = (look: Look, design: Design): Look => {
  if (design === look.design) return look;
  return design === 'brand'
    ? { design, mode: 'light', before: look.mode }
    : { design, mode: look.before, before: look.before };
};

/** The Off / Light / Dark control. Off is the new design; the other two leave it. */
export const withMode = (look: Look, choice: ModeChoice): Look =>
  choice === 'off'
    ? withDesign(look, 'brand')
    : { design: 'classic', mode: choice, before: choice };

/** Which segment of the mode control is lit. */
export const choiceOf = (look: Look): ModeChoice => (look.design === 'brand' ? 'off' : look.mode);
