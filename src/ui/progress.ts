export function mountProgressBar(bar: HTMLElement, text: HTMLElement, total: number) {
  const segments = Array.from({ length: total }, () => document.createElement('span'));
  bar.replaceChildren(...segments);
  bar.setAttribute('aria-valuemax', String(total));
  return (complete: number) => {
    bar.setAttribute('aria-valuenow', String(complete));
    text.textContent = `${complete} of ${total} steps complete`;
    for (const [index, segment] of segments.entries()) {
      segment.classList.toggle('filled', index < complete);
    }
  };
}
