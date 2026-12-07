export const colors = {
  paper: '#F7F3EA',
  ink: '#1F1E24',
  mutedInk: '#625D61',
  line: '#827A74',
  accent: '#FF6B5B',
};

export const spacing = [4, 8, 16, 24, 32] as const;
export const radius = 8;
export const strokeWidth = 2;
export const typography = { title: '2rem', heading: '1.125rem', body: '1rem', caption: '0.875rem', code: '0.8125rem' };
export const motion = {
  snap: 0.3, return: 0.32, shake: 0.18, reduced: 0.12, settle: 0.38,
  steamIn: 0.2, steamRise: 0.94, steamOut: 0.74, crossfade: 0.26,
  connector: 0.35, packet: 2, packetPulse: 0.18,
} as const;

export function applyTokens(style: CSSStyleDeclaration) {
  for (const [name, value] of Object.entries(colors)) style.setProperty(`--${name}`, value);
  for (const size of spacing) style.setProperty(`--space-${size}`, `${size}px`);
  for (const [name, size] of Object.entries(typography)) style.setProperty(`--type-${name}`, size);
  style.setProperty('--radius', `${radius}px`);
  style.setProperty('--stroke-width', `${strokeWidth}px`);
}
