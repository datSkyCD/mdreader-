/**
 * The side panel: document outline (headings) and saved bookmarks/comments.
 */

import type { Bookmark } from '../core/bookmarks.ts';
import type { OutlineEntry } from '../core/markdown.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';

export type SidePanelTab = 'outline' | 'bookmarks';

export interface OutlinePanelOptions {
  onSelectHeading: (entry: OutlineEntry) => void;
  onSelectBookmark: (bookmark: Bookmark) => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmark: Bookmark) => void;
  onExportTelegram: () => void;
  onCopyBookmarks: () => void;
}

export interface OutlinePanel {
  element: HTMLElement;
  renderOutline(entries: OutlineEntry[]): void;
  renderBookmarks(bookmarks: Bookmark[]): void;
  setTab(tab: SidePanelTab): void;
}

export function createOutlinePanel(options: OutlinePanelOptions): OutlinePanel {
  let activeTab: SidePanelTab = 'outline';

  const outlineList = h('nav', { class: 'outline__list', 'aria-label': 'Document outline' });
  const bookmarksWrap = h('div', { class: 'bookmarks', hidden: true });
  const bookmarksList = h('div', { class: 'bookmarks__list', 'aria-label': 'Document bookmarks' });
  const bookmarksCount = h('span', { class: 'outline__badge', hidden: true });

  const exportBar = h('div', { class: 'bookmarks__export', hidden: true }, [
    h(
      'button',
      {
        type: 'button',
        class: 'primary-button bookmarks__telegram',
        title: 'Export all bookmarks to Telegram',
        onclick: () => options.onExportTelegram(),
      },
      [icon('send', 14), h('span', { text: 'Send to Telegram' })],
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'icon-button icon-button--small',
        title: 'Copy all bookmarks',
        'aria-label': 'Copy all bookmarks',
        onclick: () => options.onCopyBookmarks(),
      },
      [icon('copy', 15)],
    ),
  ]);

  bookmarksWrap.append(exportBar, bookmarksList);

  const outlineTabBtn = h('button', {
    type: 'button',
    class: 'segmented__option',
    'data-active': 'true',
    text: 'Outline',
    onclick: () => setTab('outline'),
  });

  const bookmarksTabBtn = h(
    'button',
    {
      type: 'button',
      class: 'segmented__option outline__tab-bookmarks',
      'data-active': 'false',
      onclick: () => setTab('bookmarks'),
    },
    [h('span', { text: 'Bookmarks' }), bookmarksCount],
  );

  const element = h('aside', { class: 'outline', id: 'outline' }, [
    h('div', { class: 'outline__header' }, [
      h('div', { class: 'segmented outline__tabs' }, [outlineTabBtn, bookmarksTabBtn]),
    ]),
    outlineList,
    bookmarksWrap,
  ]);

  function setTab(tab: SidePanelTab): void {
    activeTab = tab;
    outlineTabBtn.dataset.active = String(tab === 'outline');
    bookmarksTabBtn.dataset.active = String(tab === 'bookmarks');
    outlineList.hidden = tab !== 'outline';
    bookmarksWrap.hidden = tab !== 'bookmarks';
  }

  function renderOutline(entries: OutlineEntry[]): void {
    outlineList.replaceChildren();

    if (entries.length === 0) {
      outlineList.append(
        h('p', { class: 'outline__empty', text: 'This document has no headings yet.' }),
      );
      return;
    }

    const smallest = Math.min(...entries.map((entry) => entry.level));

    for (const entry of entries) {
      const depth = Math.max(0, entry.level - smallest);
      const link = h(
        'button',
        {
          type: 'button',
          class: 'outline__item',
          style: `--outline-depth: ${depth}`,
          onclick: () => options.onSelectHeading(entry),
        },
        [h('span', { class: 'outline__item-text', text: entry.text })],
      );
      outlineList.append(h('div', { class: 'outline__row' }, [link]));
    }
  }

  function renderBookmarks(bookmarks: Bookmark[]): void {
    bookmarksList.replaceChildren();

    bookmarksCount.textContent = String(bookmarks.length);
    bookmarksCount.hidden = bookmarks.length === 0;
    exportBar.hidden = bookmarks.length === 0;

    if (bookmarks.length === 0) {
      bookmarksList.append(
        h('p', {
          class: 'outline__empty',
          text: 'Select any text in the document to bookmark or add a comment.',
        }),
      );
      return;
    }

    for (const bookmark of bookmarks) {
      const percent = Math.round(bookmark.scrollRatio * 100);

      const jumpButton = h(
        'button',
        {
          type: 'button',
          class: 'bookmark-card__body',
          onclick: () => options.onSelectBookmark(bookmark),
        },
        [
          h('span', { class: 'bookmark-card__quote', text: `“${bookmark.quote}”` }),
          bookmark.comment
            ? h('span', { class: 'bookmark-card__comment', text: bookmark.comment })
            : null,
        ],
      );

      const footer = h('div', { class: 'bookmark-card__footer' }, [
        h('span', { class: 'bookmark-card__pos', text: `${percent}%` }),
        h('div', { class: 'bookmark-card__actions' }, [
          h(
            'button',
            {
              type: 'button',
              class: 'icon-button icon-button--small',
              title: 'Edit comment',
              'aria-label': 'Edit comment',
              onclick: () => options.onEditBookmark(bookmark),
            },
            [icon('edit', 14)],
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'icon-button icon-button--small',
              title: 'Delete bookmark',
              'aria-label': 'Delete bookmark',
              onclick: () => options.onDeleteBookmark(bookmark),
            },
            [icon('trash', 14)],
          ),
        ]),
      ]);

      bookmarksList.append(h('article', { class: 'bookmark-card' }, [jumpButton, footer]));
    }

    setTab(activeTab);
  }

  return { element, renderOutline, renderBookmarks, setTab };
}
