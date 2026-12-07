import { expect, it, vi } from 'vitest';
import { sharePage } from './share';

const url = 'https://example.test/#lesson';
const title = 'Lesson';
const mockClipboard = () => ({ writeText: vi.fn().mockResolvedValue(undefined) }) as unknown as Clipboard;

it('uses native sharing when available', async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  const clipboard = mockClipboard();
  expect(await sharePage(url, title, { share, clipboard })).toBe('shared');
  expect(share).toHaveBeenCalledWith({ title, url });
  expect(clipboard.writeText).not.toHaveBeenCalled();
});

it('copies the page URL when native sharing is unavailable or fails', async () => {
  const clipboard = mockClipboard();
  expect(await sharePage(url, title, { clipboard })).toBe('copied');
  const share = vi.fn().mockRejectedValue(new Error('Unavailable'));
  expect(await sharePage(url, title, { share, clipboard })).toBe('copied');
  expect(clipboard.writeText).toHaveBeenCalledWith(url);
});

it('respects cancelled native sharing and reports missing clipboard support', async () => {
  const clipboard = mockClipboard();
  const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
  expect(await sharePage(url, title, { share, clipboard })).toBe('cancelled');
  expect(clipboard.writeText).not.toHaveBeenCalled();
  await expect(sharePage(url, title, {})).rejects.toThrow('Clipboard unavailable');
});
