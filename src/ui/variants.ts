import type { Variant } from '../engine/snap';

export function mountVariants(panel: HTMLElement, variants: readonly Variant[], change: (variant?: Variant) => void) {
  const choices = panel.querySelector<HTMLElement>('.variant-buttons')!;
  const description = panel.querySelector<HTMLElement>('.variant-description')!;
  const status = panel.querySelector<HTMLElement>('.variant-status')!;
  const options = [undefined, ...variants];
  let announcement: number | undefined;
  const buttons = options.map((variant) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = variant?.label ?? 'Original';
    button.addEventListener('click', () => {
      if (active === variant) return;
      render(variant);
      change(variant);
      announcement = window.setTimeout(() => { status.textContent = 'Output updated'; }, 0);
    });
    return button;
  });
  let active: Variant | undefined;
  function render(variant?: Variant) {
    clearTimeout(announcement);
    active = variant;
    for (const [index, button] of buttons.entries()) {
      button.setAttribute('aria-pressed', String(options[index] === active));
    }
    description.textContent = variant?.description ?? '';
    description.hidden = !variant;
    status.textContent = '';
  }
  if (variants.length) choices.append(...buttons);
  render();
  return {
    show(complete: boolean) { panel.hidden = !complete || !variants.length; },
    reset: render,
    destroy() {
      panel.hidden = true;
      choices.replaceChildren();
      render();
    },
  };
}
