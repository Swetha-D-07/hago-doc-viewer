import { EncryptedError } from '../types';
/** Show a plain message (loading / error) */
export function showMessage(container: HTMLElement, text: string, isError = false): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText =
        `padding:16px;font:14px system-ui,sans-serif;color:${isError ? '#b00020' : '#555'};`;
    container.replaceChildren(el);
}

/** A box that fills its parent and scrolls when content is bigger */
export function scrollBox(background = 'transparent'): HTMLDivElement {
    const box = document.createElement('div');
    box.style.cssText =
        `width:100%;height:100%;overflow:auto;box-sizing:border-box;background:${background};`;
    return box;
}

/** Monospace text block. textContent (not innerHTML) keeps it safe from injected HTML */
export function textBox(text: string): HTMLElement {
    const box = scrollBox();
    const pre = document.createElement('pre');
    pre.textContent = text;
    pre.style.cssText =
        'margin:0;padding:12px;font:13px/1.5 ui-monospace,Consolas,monospace;' +
        'white-space:pre-wrap;word-break:break-word;';
    box.appendChild(pre);
    return box;
}

/**
 * Runs async work for a renderer.
 * - shows "Loading..." first
 * - shows an error message if the work fails
 * - returns a cleanup function; after cleanup, alive() turns false so a slow
 *   task won't draw into a viewer that has already moved on to another file
 */
export function runAsync(
    container: HTMLElement,
    task: (alive: () => boolean) => Promise<void>,
): () => void {
    let alive = true;
    showMessage(container, 'Loading...');
    task(() => alive).catch((e: unknown) => {
        if (!alive) return;
        const msg = e instanceof Error ? e.message : String(e);
        showMessage(container, `Could not display this document: ${msg}`, true);
    });
    return () => {
        alive = false;
    };
}

/** Measure elements by placing them off-screen. Needed to know each page's size. */
export function measure(elements: HTMLElement[]): { width: number; height: number }[] {
    const holder = document.createElement('div');
    holder.style.cssText =
        'position:absolute;left:-100000px;top:0;visibility:hidden;width:max-content;';
    holder.append(...elements);
    document.body.appendChild(holder);
    const sizes = elements.map((e) => ({
        width: Math.ceil(e.offsetWidth),
        height: Math.ceil(e.offsetHeight),
    }));
    holder.remove();
    return sizes;
}

/** Copy a canvas, optionally smaller (used for sidebar thumbnails) */
export function copyCanvas(src: HTMLCanvasElement, quality: number): HTMLCanvasElement {
    const s = Math.min(1, quality);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(src.width * s));
    out.height = Math.max(1, Math.round(src.height * s));
    out.style.cssText = 'display:block;width:100%;height:100%;';
    out.getContext('2d')!.drawImage(src, 0, 0, out.width, out.height);
    return out;
}

/**
 * Password-protected Word/Excel files are stored in an old container ("D0 CF 11 E0")
 * that has a stream named "EncryptedPackage" (written in UTF-16). Find that name.
 */
export function assertNotEncrypted(buf: ArrayBuffer): void {
    const b = new Uint8Array(buf);
    if (!(b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0)) return;

    const name = 'EncryptedPackage';
    for (let i = 0; i + name.length * 2 <= b.length; i++) {
        if (b[i] !== 0x45 || b[i + 1] !== 0) continue; // quick skip: not "E\0"
        let ok = true;
        for (let k = 0; k < name.length; k++) {
            if (b[i + k * 2] !== name.charCodeAt(k) || b[i + k * 2 + 1] !== 0) {
                ok = false;
                break;
            }
        }
        if (ok) throw new EncryptedError('This Office file is password protected');
    }
}