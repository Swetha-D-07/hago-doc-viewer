const SAFE_LINK = /^(https?:|mailto:|tel:|#)/i;
const SAFE_RESOURCE = /^(blob:|data:image\/)/i;

/** Only these address types may be opened as a document source */
export function isAllowedUrl(src: string): boolean {
    try {
        return ['http:', 'https:', 'blob:', 'data:'].includes(new URL(src, location.href).protocol);
    } catch {
        return false;
    }
}

/** A file name that is safe to hand to the browser's download */
export function safeFileName(name: string): string {
    const cleaned = name
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
        .replace(/^\.+/, '')
        .trim()
        .slice(0, 150);
    return cleaned || 'document';
}

/** Remove remote loads from CSS: @import is dropped, url() is kept only for blob:/data:image */
function cleanCss(css: string): string {
    return css
        .replace(/@import[^;]*;?/gi, '')
        .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (m, _q, u: string) =>
            SAFE_RESOURCE.test(u.trim()) ? m : 'none',
        );
}

/**
 * Clean HTML produced from an untrusted document (DOCX).
 * Removes active elements, event handlers, unsafe links and remote resources.
 */
export function sanitizeTree(root: HTMLElement): void {
    root
        .querySelectorAll('script, iframe, frame, object, embed, link, meta, base, form, foreignObject')
        .forEach((n) => n.remove());

    root.querySelectorAll('style').forEach((s) => {
        s.textContent = cleanCss(s.textContent ?? '');
    });

    root.querySelectorAll<HTMLElement>('*').forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
            const name = attr.name.toLowerCase();
            const value = attr.value.trim();
            if (name.startsWith('on')) {
                el.removeAttribute(attr.name); // onclick, onerror, ...
            } else if (name === 'style') {
                el.setAttribute('style', cleanCss(attr.value));
            } else if (name === 'href' || name === 'xlink:href') {
                if (!SAFE_LINK.test(value)) el.removeAttribute(attr.name);
            } else if (name === 'src' || name === 'srcset' || name === 'poster' || name === 'background') {
                if (!SAFE_RESOURCE.test(value)) el.removeAttribute(attr.name); // blocks tracking pixels
            } else if (name === 'action' || name === 'formaction') {
                el.removeAttribute(attr.name);
            }
        }
        if (el.tagName === 'A') {
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer nofollow');
        }
    });
}