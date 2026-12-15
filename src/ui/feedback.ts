import { storageKeys } from './storage-keys';
const storageKey = storageKeys.feedback;

export function connectFeedback(button: HTMLButtonElement) {
  let enabled = true;
  try {
    enabled = localStorage.getItem(storageKey) !== 'off';
  } catch {
    // Feedback still works for this session.
  }
  let context: AudioContext | undefined;
  let output: GainNode | undefined;

  function render() {
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('feedback-muted', !enabled);
    if (output) output.gain.value = enabled ? 0.08 : 0;
  }

  function vibrate(pattern: number | number[]) {
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch {
      // Haptics are optional.
    }
  }

  window.addEventListener('pointerdown', () => {
    if (!enabled || typeof AudioContext !== 'function') return;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = 0.08;
        output.connect(context.destination);
      }
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      // Audio is optional.
    }
  }, { capture: true, passive: true });

  button.addEventListener('click', () => {
    enabled = !enabled;
    render();
    if (!enabled) vibrate(0);
    try {
      localStorage.setItem(storageKey, enabled ? 'on' : 'off');
    } catch {
      // Keep the current choice for this session.
    }
  });
  render();

  function note(frequency: number, length: number, delay = 0) {
    if (!enabled || !context || context.state !== 'running' || !output) return;
    const start = context.currentTime + delay;
    const end = start + length;
    const tone = context.createOscillator();
    const envelope = context.createGain();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.linearRampToValueAtTime(0.65, start + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    tone.connect(envelope).connect(output);
    tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
    tone.start(start);
    tone.stop(end);
  }

  return {
    placement(valid: boolean) {
      if (!enabled) return;
      vibrate(valid ? 12 : [8, 40, 8]);
      if (valid) note(760, 0.06);
      else note(125, 0.09);
    },
    complete() {
      note(523.25, 0.15, 0.07);
      note(659.25, 0.16, 0.25);
      note(783.99, 0.22, 0.43);
    },
  };
}
