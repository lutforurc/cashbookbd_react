/**
 * Fetch the Bangla font before the user asks for it.
 *
 * NikoshBAN is declared with a unicode-range, so the browser downloads it only
 * when the first Bangla glyph is painted -- 800 KB, at the very moment the user
 * presses the switcher. Until it arrives the text is set in a fallback face and
 * then swaps (`font-display: swap`), so the whole screen reflowed a second
 * time: the "jump". Loading it ahead means the switch is one paint.
 */
let warmed = false;

export const warmLocalFont = (code: string | null | undefined): void => {
  if (warmed || code !== 'bn') return;
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  warmed = true;

  const load = () => {
    // 'অ' is inside the face's unicode-range, which is what triggers the fetch.
    document.fonts.load("16px 'NikoshBAN'", 'অ').catch(() => {
      warmed = false;
    });
  };

  const idle = (window as any).requestIdleCallback as ((cb: () => void) => void) | undefined;
  if (idle) idle(load);
  else setTimeout(load, 1500);
};
