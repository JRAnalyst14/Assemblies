export function partName(label) {
  const escaped = label.replace(/[.*+?^$\u007b\u007d()|[\]\\]/g, '\\$&');
  return new RegExp('^(?:\\d+ )?' + escaped + '(?:[ ,]|$)');
}
