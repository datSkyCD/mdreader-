/**
 * Per-document bookmarks and comments, persisted locally in `localStorage`.
 */

import { readJson, writeJson } from './storage.ts';

const BOOKMARKS_KEY = 'md-reader.bookmarks.v1';

export interface Bookmark {
  id: string;
  /** Stable identifier for the document (path on disk, or fallback name). */
  docKey: string;
  docName: string;
  quote: string;
  comment: string;
  /** Character offset inside `#content.textContent` for exact jump-back. */
  textOffset: number;
  /** 0..1 scroll ratio fallback if the file has been edited since bookmarking. */
  scrollRatio: number;
  createdAt: number;
}

export interface NewBookmarkInput {
  docKey: string;
  docName: string;
  quote: string;
  comment: string;
  textOffset: number;
  scrollRatio: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function documentBookmarkKey(doc: { path: string | null; name: string }): string {
  return doc.path ?? `name:${doc.name}`;
}

function readAllBookmarks(): Bookmark[] {
  const raw = readJson(BOOKMARKS_KEY);
  if (!Array.isArray(raw)) return [];

  const result: Bookmark[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (
      typeof item.id !== 'string' ||
      typeof item.docKey !== 'string' ||
      typeof item.docName !== 'string' ||
      typeof item.quote !== 'string'
    ) {
      continue;
    }

    result.push({
      id: item.id,
      docKey: item.docKey,
      docName: item.docName,
      quote: item.quote,
      comment: typeof item.comment === 'string' ? item.comment : '',
      textOffset: typeof item.textOffset === 'number' && Number.isFinite(item.textOffset) ? item.textOffset : 0,
      scrollRatio: typeof item.scrollRatio === 'number' && Number.isFinite(item.scrollRatio) ? item.scrollRatio : 0,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    });
  }

  return result;
}

function writeAllBookmarks(bookmarks: Bookmark[]): void {
  writeJson(BOOKMARKS_KEY, bookmarks);
}

function sortByReadingOrder(items: Bookmark[]): Bookmark[] {
  return [...items].sort((a, b) => a.textOffset - b.textOffset || a.createdAt - b.createdAt);
}

/** Returns all bookmarks for one document, ordered from top to bottom. */
export function listBookmarks(docKey: string): Bookmark[] {
  return sortByReadingOrder(readAllBookmarks().filter((entry) => entry.docKey === docKey));
}

export function addBookmark(input: NewBookmarkInput): { bookmark: Bookmark; list: Bookmark[] } {
  const quote = input.quote.replace(/\s+/g, ' ').trim();
  const bookmark: Bookmark = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    docKey: input.docKey,
    docName: input.docName,
    quote,
    comment: input.comment.trim(),
    textOffset: Math.max(0, input.textOffset),
    scrollRatio: Math.min(1, Math.max(0, input.scrollRatio)),
    createdAt: Date.now(),
  };

  const all = [...readAllBookmarks(), bookmark];
  writeAllBookmarks(all);

  return {
    bookmark,
    list: sortByReadingOrder(all.filter((entry) => entry.docKey === input.docKey)),
  };
}

export function updateBookmarkComment(docKey: string, id: string, comment: string): Bookmark[] {
  const trimmed = comment.trim();
  const all = readAllBookmarks().map((entry) =>
    entry.id === id ? { ...entry, comment: trimmed } : entry,
  );
  writeAllBookmarks(all);
  return sortByReadingOrder(all.filter((entry) => entry.docKey === docKey));
}

export function removeBookmark(docKey: string, id: string): Bookmark[] {
  const all = readAllBookmarks().filter((entry) => entry.id !== id);
  writeAllBookmarks(all);
  return sortByReadingOrder(all.filter((entry) => entry.docKey === docKey));
}

/** Builds the header + body pair used by both clipboard and Telegram export. */
export function formatBookmarksExport(
  docTitle: string,
  bookmarks: Bookmark[],
): { header: string; body: string; full: string } {
  const count = bookmarks.length;
  const header = `📖 ${docTitle} (${count} ${count === 1 ? 'bookmark' : 'bookmarks'})`;

  const body = bookmarks
    .map((entry, index) => {
      const lines = [`${index + 1}. “${entry.quote}”`];
      if (entry.comment) lines.push(`💬 ${entry.comment}`);
      return lines.join('\n');
    })
    .join('\n\n');

  return {
    header,
    body,
    full: `${header}\n\n${body}`,
  };
}

/**
 * Computes the character offset of a DOM Range's start inside `root`.
 */
export function rangeTextOffset(root: HTMLElement, range: Range): number {
  try {
    const prefix = document.createRange();
    prefix.selectNodeContents(root);
    prefix.setEnd(range.startContainer, range.startOffset);
    return prefix.toString().length;
  } catch {
    return 0;
  }
}

/**
 * Finds the best DOM block element corresponding to a saved bookmark.
 */
export function findBookmarkTarget(root: HTMLElement, bookmark: Bookmark): HTMLElement | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let cursor = 0;
  let offsetMatch: HTMLElement | null = null;
  let quoteMatch: HTMLElement | null = null;

  const snippet = bookmark.quote.slice(0, 32).toLowerCase();

  let node = walker.nextNode();
  while (node !== null) {
    const text = node.nodeValue ?? '';
    const nextCursor = cursor + text.length;
    const block =
      node.parentElement?.closest<HTMLElement>(
        'p, li, blockquote, h1, h2, h3, h4, h5, h6, pre, td, th, figcaption',
      ) ?? node.parentElement;

    if (!offsetMatch && bookmark.textOffset >= cursor && bookmark.textOffset <= nextCursor) {
      offsetMatch = block;
    }

    if (!quoteMatch && snippet.length >= 3 && text.toLowerCase().includes(snippet)) {
      quoteMatch = block;
    }

    cursor = nextCursor;
    node = walker.nextNode();
  }

  return quoteMatch ?? offsetMatch;
}
