import type { RenderContext, ThemeMode } from '../types';
import { icon, type IconName } from './icons';
import { injectStyles } from './styles';
import { downloadDocument } from './download';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
}

/** Centered spinner, themed */
export function showLoading(container: HTMLElement, theme: ThemeMode): void {
    injectStyles();
    const root = el('div', 'hdv-root');
    root.dataset.theme = theme;
    const box = el('div', 'hdv-loading');
    box.setAttribute('role', 'status');
    const spinner = el('div', 'hdv-spinner');
    const text = el('div', 'hdv-loading-text');
    text.textContent = 'Loading document…';
    box.append(spinner, text);
    root.appendChild(box);
    container.replaceChildren(root);
}

export type MessageKind = 'unsupported' | 'error' | 'encrypted' | 'empty' | 'tooLarge';

const TEXT: Record<MessageKind, { title: string; text: string }> = {
    unsupported: {
        title: 'Preview not available',
        text: "This document can't be previewed here. You can download it and open it on your device.",
    },
    error: {
        title: "We couldn't open this document",
        text: 'Something went wrong while loading it. You can still download the original file.',
    },
    encrypted: {
        title: 'This document is password protected',
        text: "Preview isn't available for protected Office files. Download it and open it with your password.",
    },
    empty: {
        title: 'This file is empty',
        text: 'There is nothing to preview because the document has no content. Please check the file or contact the person who shared it.',
    },
    tooLarge: {
        title: 'This file is too large to preview',
        text: 'Previews are limited so your browser stays responsive. Download the file to open it on your device.',
    },
};

export interface MessageOptions {
    kind: MessageKind;
    theme: ThemeMode;
    text?: string;
    onThemeChange?: (theme: ThemeMode) => void;
}

export class MessageView {
    private readonly root = el('div', 'hdv-root');
    private readonly themeBtns = new Map<ThemeMode, HTMLButtonElement>();
    private theme: ThemeMode;

    constructor(
        container: HTMLElement,
        private readonly ctx: RenderContext,
        private readonly opts: MessageOptions,
    ) {
        injectStyles();
        this.theme = opts.theme;
        this.root.dataset.theme = opts.theme;

        const button = (name: IconName, title: string, run: () => void) => {
            const b = el('button', 'hdv-btn');
            b.type = 'button';
            b.title = title;
            b.setAttribute('aria-label', title);
            b.innerHTML = icon(name); // static string, no user input
            b.addEventListener('click', run);
            return b;
        };

        // toolbar: download + theme at the right
        const right = el('div', 'hdv-side hdv-side-end');
        const downloadGroup = el('div', 'hdv-group');
        if (opts.kind !== 'empty') {
            downloadGroup.appendChild(button('download', 'Download', () => void downloadDocument(ctx)));
        }
        const sep = el('div', 'hdv-sep');
        const themeGroup = el('div', 'hdv-group');
        const themes: [ThemeMode, IconName, string][] = [
            ['default', 'monitor', 'Theme: default (follows your device)'],
            ['light', 'sun', 'Theme: light'],
            ['dark', 'moon', 'Theme: dark'],
        ];
        for (const [mode, name, title] of themes) {
            const b = button(name, title, () => this.setTheme(mode, true));
            this.themeBtns.set(mode, b);
            themeGroup.appendChild(b);
        }
        if (opts.kind === 'empty') right.append(themeGroup);
        else right.append(downloadGroup, sep, themeGroup);
        const toolbar = el('div', 'hdv-toolbar');
        toolbar.setAttribute('role', 'toolbar');
        toolbar.append(el('div', 'hdv-side'), right);

        // body: icon, title, text, download button
        const copy = TEXT[opts.kind];
        const body = el('div', 'hdv-empty');
        const pic = el('div', 'hdv-empty-icon');
        pic.innerHTML = icon(opts.kind === 'encrypted' ? 'lock' : 'file'); // static string
        const title = el('div', 'hdv-empty-title');
        title.textContent = copy.title;
        const text = el('div', 'hdv-empty-text');
        text.textContent = opts.text ?? copy.text;
        const dl = el('button', 'hdv-primary');
        dl.type = 'button';
        dl.innerHTML = `${icon('download')}<span></span>`; // static string
        dl.querySelector('span')!.textContent = 'Download document';
        dl.addEventListener('click', () => void downloadDocument(ctx));
        if (opts.kind === 'empty') body.append(pic, title, text);
        else body.append(pic, title, text, dl);

        this.root.append(toolbar, body);
        container.replaceChildren(this.root);
        this.refresh();
    }

    setTheme(mode: ThemeMode, fromUser = false): void {
        this.theme = mode;
        this.root.dataset.theme = mode;
        this.refresh();
        if (fromUser) this.opts.onThemeChange?.(mode);
    }

    destroy(): void {
        this.root.remove();
    }

    private refresh(): void {
        this.themeBtns.forEach((b, m) => b.setAttribute('aria-pressed', String(m === this.theme)));
    }
}