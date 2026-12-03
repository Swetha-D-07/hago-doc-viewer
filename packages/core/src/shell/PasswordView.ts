import type { RenderContext, ThemeMode } from '../types';
import { icon, type IconName } from './icons';
import { injectStyles } from './styles';
import { downloadDocument } from './download';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
}

export interface PasswordOptions {
    reason: 'needed' | 'incorrect';
    theme: ThemeMode;
    onSubmit(password: string): void;
    onThemeChange?(theme: ThemeMode): void;
    onCancel?(): void;

}

export class PasswordView {
    private readonly root = el('div', 'hdv-root');
    private readonly themeBtns = new Map<ThemeMode, HTMLButtonElement>();
    private theme: ThemeMode;

    constructor(
        container: HTMLElement,
        ctx: RenderContext,
        private readonly opts: PasswordOptions,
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
        const downloadGroup = el('div', 'hdv-group');
        downloadGroup.appendChild(button('download', 'Download', () => void downloadDocument(ctx)));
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
        const right = el('div', 'hdv-side hdv-side-end');
        right.append(downloadGroup, el('div', 'hdv-sep'), themeGroup);
        const toolbar = el('div', 'hdv-toolbar');
        toolbar.setAttribute('role', 'toolbar');
        toolbar.append(el('div', 'hdv-side'), right);

        // body: lock icon, title, text, form
        const body = el('div', 'hdv-empty');
        const pic = el('div', 'hdv-empty-icon');
        pic.innerHTML = icon('lock'); // static string
        const title = el('div', 'hdv-empty-title');
        title.textContent = 'This document is password protected';
        const text = el('div', 'hdv-empty-text');
        text.textContent = 'Enter the password to view it.';

        const form = el('form', 'hdv-form');
        const input = el('input', 'hdv-input');
        input.type = 'password';
        input.autocomplete = 'off';
        input.placeholder = 'Password';
        input.setAttribute('aria-label', 'Password');
        const unlock = el('button', 'hdv-primary');
        unlock.type = 'submit';
        unlock.disabled = true;
        unlock.innerHTML = `${icon('lock')}<span></span>`; // static string
        unlock.querySelector('span')!.textContent = 'Unlock';
        form.append(input, unlock);

        const error = el('div', 'hdv-form-error');
        error.setAttribute('role', 'alert');
        if (opts.reason === 'incorrect') {
            error.textContent = 'Incorrect password. Please try again.';
            input.setAttribute('aria-invalid', 'true');
        }

        const later = el('button', 'hdv-link');
        later.type = 'button';
        later.textContent = 'Download instead';
        later.addEventListener('click', () => void downloadDocument(ctx));

        const cancel = el('button', 'hdv-link');
        cancel.type = 'button';
        cancel.textContent = 'Cancel';
        cancel.addEventListener('click', () => opts.onCancel?.());

        const links = el('div', 'hdv-links');
        links.append(cancel, later);

        input.addEventListener('input', () => {
            unlock.disabled = input.value.length === 0;
            input.removeAttribute('aria-invalid');
            error.textContent = '';
        });
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!input.value) return;
            unlock.disabled = true; // stop double submits
            opts.onSubmit(input.value);
        });

        body.append(pic, title, text, form, error, links);
        this.root.append(toolbar, body);
        container.replaceChildren(this.root);
        this.refresh();
        input.focus();
        this.root.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') opts.onCancel?.();
        });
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