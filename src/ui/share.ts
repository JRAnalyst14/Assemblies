type ShareTarget = Pick<Navigator, 'share' | 'clipboard'>;

export async function sharePage(
  url: string, title: string, target: Partial<ShareTarget>,
): Promise<'shared' | 'copied' | 'cancelled'> {
  if (target.share) {
    try {
      await target.share({ title, url });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
    }
  }
  if (!target.clipboard?.writeText) throw new Error('Clipboard unavailable.');
  await target.clipboard.writeText(url);
  return 'copied';
}
