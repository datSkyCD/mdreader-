/**
 * Modal sheet for adding or editing a comment on a bookmarked quote.
 */

import { h } from './dom.ts';
import { icon } from './icons.ts';

export interface BookmarkModalDraft {
  quote: string;
  comment: string;
  mode: 'create' | 'edit';
  onSave: (comment: string) => void;
}

export interface BookmarkModal {
  element: HTMLElement;
  open(draft: BookmarkModalDraft): void;
  close(): void;
  readonly isOpen: boolean;
}

export function createBookmarkModal(): BookmarkModal {
  const title = h('h2', { class: 'bookmark-modal__title', id: 'bookmark-modal-title', text: 'Add bookmark' });
  const quoteBox = h('blockquote', { class: 'bookmark-modal__quote' });

  const textarea = h('textarea', {
    class: 'bookmark-modal__input',
    rows: '4',
    placeholder: 'Write a note or leave empty to save just the quote…',
    'aria-label': 'Bookmark comment',
  });

  let activeDraft: BookmarkModalDraft | null = null;

  function close(): void {
    element.hidden = true;
    scrim.hidden = true;
    activeDraft = null;
  }

  function submit(): void {
    if (!activeDraft) return;
    const handler = activeDraft.onSave;
    const comment = textarea.value;
    close();
    handler(comment);
  }

  const closeButton = h(
    'button',
    {
      type: 'button',
      class: 'icon-button bookmark-modal__close',
      'aria-label': 'Close',
      title: 'Close',
      onclick: close,
    },
    [icon('close')],
  );

  const cancelButton = h('button', {
    type: 'button',
    class: 'text-button',
    text: 'Cancel',
    onclick: close,
  });

  const saveButton = h('button', {
    type: 'button',
    class: 'primary-button bookmark-modal__save',
    onclick: submit,
  }, [icon('bookmark', 15), h('span', { text: 'Save' })]);

  textarea.addEventListener('keydown', (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });

  const card = h(
    'div',
    {
      class: 'bookmark-modal__card',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'bookmark-modal-title',
    },
    [
      closeButton,
      title,
      quoteBox,
      textarea,
      h('div', { class: 'bookmark-modal__actions' }, [cancelButton, saveButton]),
    ],
  );

  const scrim = h('div', { class: 'bookmark-modal__scrim', hidden: true });
  const element = h('div', { class: 'bookmark-modal', hidden: true }, [scrim, card]);

  scrim.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !element.hidden) {
      event.preventDefault();
      close();
    }
  });

  function open(draft: BookmarkModalDraft): void {
    activeDraft = draft;
    title.textContent = draft.mode === 'edit' ? 'Edit comment' : 'Bookmark & comment';
    quoteBox.textContent = `“${draft.quote}”`;
    textarea.value = draft.comment;
    element.hidden = false;
    scrim.hidden = false;
    window.requestAnimationFrame(() => textarea.focus());
  }

  return {
    element,
    open,
    close,
    get isOpen(): boolean {
      return !element.hidden;
    },
  };
}
