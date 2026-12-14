/**
 * Floating action pill that appears whenever the reader selects text in the
 * document, offering 1-tap Bookmark or Comment.
 *
 * On phones and tablets the pill docks neatly above the bottom status bar so
 * it never fights with Android's native Copy menu or selection handles.
 */

import { rangeTextOffset } from '../core/bookmarks.ts';
import { isMobileHost } from '../platform/runtime.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';

export interface TextSelectionSnapshot {
  quote: string;
  textOffset: number;
  scrollRatio: number;
}

export interface SelectionBubbleOptions {
  content: HTMLElement;
  scroller: HTMLElement | null;
  onQuickBookmark: (selection: TextSelectionSnapshot) => void;
  onCommentBookmark: (selection: TextSelectionSnapshot) => void;
}

export interface SelectionBubble {
  element: HTMLElement;
  hide(): void;
}

const SELECTION_DEBOUNCE = 110;

export function createSelectionBubble(options: SelectionBubbleOptions): SelectionBubble {
  let snapshot: TextSelectionSnapshot | null = null;
  let timer: number | undefined;

  function dismissSelection(): void {
    window.getSelection()?.removeAllRanges();
    hide();
  }

  const bookmarkButton = h(
    'button',
    {
      type: 'button',
      class: 'selection-bubble__btn selection-bubble__btn--primary',
      onpointerdown: (event: PointerEvent) => {
        event.preventDefault();
        if (!snapshot) return;
        const current = snapshot;
        dismissSelection();
        options.onQuickBookmark(current);
      },
    },
    [icon('bookmark', 15), h('span', { text: 'Bookmark' })],
  );

  const commentButton = h(
    'button',
    {
      type: 'button',
      class: 'selection-bubble__btn',
      onpointerdown: (event: PointerEvent) => {
        event.preventDefault();
        if (!snapshot) return;
        const current = snapshot;
        dismissSelection();
        options.onCommentBookmark(current);
      },
    },
    [icon('comment', 15), h('span', { text: 'Comment' })],
  );

  const element = h(
    'div',
    {
      class: 'selection-bubble',
      role: 'toolbar',
      'aria-label': 'Selection actions',
      hidden: true,
    },
    [bookmarkButton, commentButton],
  );

  function hide(): void {
    snapshot = null;
    element.hidden = true;
    element.classList.remove('selection-bubble--docked');
  }

  function currentScrollRatio(): number {
    const scroller = options.scroller;
    if (!scroller) return 0;
    const scrollable = scroller.scrollHeight - scroller.clientHeight;
    return scrollable <= 0 ? 0 : Math.min(1, Math.max(0, scroller.scrollTop / scrollable));
  }

  function positionBubble(rect: DOMRect): void {
    const touchLayout = isMobileHost() || window.innerWidth <= 760 || window.matchMedia('(pointer: coarse)').matches;

    if (touchLayout) {
      element.classList.add('selection-bubble--docked');
      element.style.removeProperty('--bubble-left');
      element.style.removeProperty('--bubble-top');
      return;
    }

    element.classList.remove('selection-bubble--docked');
    const margin = 12;
    const centerX = rect.left + rect.width / 2;
    const clampedX = Math.min(window.innerWidth - 120, Math.max(120, centerX));
    const preferTop = rect.top > 110;
    const top = preferTop ? rect.top - 48 : Math.min(window.innerHeight - 56, rect.bottom + 12);

    element.style.setProperty('--bubble-left', `${Math.max(margin, clampedX)}px`);
    element.style.setProperty('--bubble-top', `${Math.max(margin, top)}px`);
  }

  function syncSelection(): void {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      hide();
      return;
    }

    const range = sel.getRangeAt(0);
    if (!options.content.contains(range.commonAncestorContainer)) {
      hide();
      return;
    }

    const quote = sel.toString().replace(/\s+/g, ' ').trim();
    if (quote.length === 0) {
      hide();
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hide();
      return;
    }

    snapshot = {
      quote,
      textOffset: rangeTextOffset(options.content, range),
      scrollRatio: currentScrollRatio(),
    };

    positionBubble(rect);
    element.hidden = false;
  }

  document.addEventListener('selectionchange', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(syncSelection, SELECTION_DEBOUNCE);
  });

  options.scroller?.addEventListener('scroll', () => {
    if (!element.hidden && !element.classList.contains('selection-bubble--docked')) {
      syncSelection();
    }
  });

  return { element, hide };
}
