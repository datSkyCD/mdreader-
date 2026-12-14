/**
 * Exporting bookmarks to the clipboard and directly to Telegram.
 */

import { openUrl } from '@tauri-apps/plugin-opener';

import { formatBookmarksExport, type Bookmark } from '../core/bookmarks.ts';
import { isTauri } from './runtime.ts';

/**
 * Safe encoded URL budget for Android intents + Telegram's 4,096-char limit.
 */
const MAX_TELEGRAM_URL_LENGTH = 3600;

/** Copies plain text to the clipboard, with an Android WebView fallback. */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy.
    }
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    await openUrl(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export type TelegramExportResult = 'opened' | 'copied-too-long' | 'copied-fallback';

/**
 * Exports all bookmarks for a document directly into Telegram's chat picker.
 *
 * Always copies the full text to the clipboard first so long highlight lists
 * are never lost or truncated.
 */
export async function exportBookmarksToTelegram(
  docTitle: string,
  bookmarks: Bookmark[],
): Promise<TelegramExportResult> {
  const { header, body, full } = formatBookmarksExport(docTitle, bookmarks);

  await copyToClipboard(full);

  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(header)}&text=${encodeURIComponent(body)}`;

  if (shareUrl.length > MAX_TELEGRAM_URL_LENGTH) {
    try {
      await openExternalUrl('https://t.me/');
      return 'copied-too-long';
    } catch {
      return 'copied-fallback';
    }
  }

  try {
    await openExternalUrl(shareUrl);
    return 'opened';
  } catch {
    return 'copied-fallback';
  }
}
