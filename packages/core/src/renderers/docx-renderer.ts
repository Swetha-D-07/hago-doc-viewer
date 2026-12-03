import type { LoadedDocument, PageSpec, Renderer } from '../types';
import { UnsupportedError } from '../types';
import { assertNotEncrypted } from './utils';
import { sanitizeTree } from '../security';

export const docxRenderer: Renderer = {
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'],
    async load(ctx): Promise<LoadedDocument> {
        const [{ renderAsync }, buf] = await Promise.all([
            import('docx-preview'),
            ctx.getArrayBuffer(),
        ]);
        assertNotEncrypted(buf);

        const head = new Uint8Array(buf, 0, 2);
        if (!(head[0] === 0x50 && head[1] === 0x4b)) {
            throw new UnsupportedError('Old .doc format (not .docx) cannot be previewed');
        }

        // docx-preview needs real DOM to lay the document out. We render into a hidden
        // holder, then treat each <section> (= one Word page) as a page.
        const holder = document.createElement('div');
        holder.style.cssText =
            'position:absolute;left:-100000px;top:0;visibility:hidden;width:max-content;';
        document.body.appendChild(holder);

        try {
            await renderAsync(buf, holder, undefined, { inWrapper: false, renderAltChunks: false, });
            sanitizeTree(holder);
        } catch (e) {
            holder.remove();
            throw e;
        }

        const sections = Array.from(holder.querySelectorAll<HTMLElement>('section'));
        if (!sections.length) {
            holder.remove();
            throw new Error('This document has no pages');
        }

        const pages: PageSpec[] = sections.map((section, i) => ({
            width: Math.ceil(section.offsetWidth),
            height: Math.ceil(section.offsetHeight),
            label: String(i + 1),
            render: () => section.cloneNode(true) as HTMLElement,
            getText: async () => section.textContent ?? '',
        }));

        return { pages, destroy: () => holder.remove() };
    },
};