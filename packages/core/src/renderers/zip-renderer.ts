import type { Renderer, ViewerHandle } from '../types';
import { runAsync } from './utils';

const MAX_TOTAL_BYTES = 200 * 1024 * 1024; // refuse zips that unpack to more than 200 MB

export const zipRenderer: Renderer = {
    mimeTypes: ['application/zip', 'application/x-zip-compressed'],
    render(container, ctx) {
        let child: ViewerHandle | undefined;
        let resizer: ResizeObserver | undefined;

        const stop = runAsync(container, async (alive) => {
            const [{ unzipSync }, buf] = await Promise.all([import('fflate'), ctx.getArrayBuffer()]);
            if (!alive()) return;

            let total = 0;
            const files = unzipSync(new Uint8Array(buf), {
                filter: (f) => {
                    if (f.name.endsWith('/')) return false; // skip folder entries
                    total += f.originalSize;
                    if (total > MAX_TOTAL_BYTES) throw new Error('ZIP is too large to preview');
                    return true;
                },
            });

            const names = Object.keys(files).sort();
            if (!names.length) throw new Error('This ZIP is empty');

            const root = document.createElement('div');
            root.style.cssText = 'display:flex;width:100%;height:100%;font:14px system-ui,sans-serif;';
            const list = document.createElement('div');
            list.style.cssText = 'width:240px;flex:none;overflow:auto;border-right:1px solid #ddd;';
            const pane = document.createElement('div');
            pane.style.cssText = 'flex:1;min-width:0;height:100%;min-height:0;';
            root.append(list, pane);
            const layout = () => {
                const narrow = root.clientWidth < 640;
                root.style.flexDirection = narrow ? 'column' : 'row';
                list.style.width = narrow ? '100%' : '240px';
                list.style.height = narrow ? '30%' : 'auto';
                list.style.maxHeight = narrow ? '160px' : 'none';
                list.style.borderRight = narrow ? '0' : '1px solid #ddd';
                list.style.borderBottom = narrow ? '1px solid #ddd' : '0';
            };

            const buttons = new Map<string, HTMLButtonElement>();

            const open = (name: string) => {
                child?.destroy();
                buttons.forEach((b, n) => (b.style.background = n === name ? '#e8f0fe' : 'transparent'));
                child = ctx.createViewer(pane, {
                    src: files[name],
                    fileName: name.split('/').pop(),
                    height: '100%',
                });
            };

            for (const name of names) {
                const b = document.createElement('button');
                b.textContent = name;
                b.title = name;
                b.style.cssText =
                    'display:block;width:100%;text-align:left;padding:6px 10px;border:0;' +
                    'background:transparent;cursor:pointer;word-break:break-all;font:inherit;';
                b.addEventListener('click', () => open(name));
                buttons.set(name, b);
                list.appendChild(b);
            }

            container.replaceChildren(root);
            layout();
            resizer = new ResizeObserver(layout);
            resizer.observe(root);
            open(names[0]);
        });

        return () => {
            resizer?.disconnect();
            stop();
            child?.destroy();
        };
    },
};