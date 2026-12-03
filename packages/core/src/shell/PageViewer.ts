import type { LoadedDocument, PageSpec, RenderContext, ThemeMode } from '../types';
import { extensionForMime } from '../mime';
import { icon, type IconName } from './icons';
import { injectStyles } from './styles';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;
const THUMB_BOX = 110; // thumbnails fit inside a 110 x 110 square
const GAP = 16;
const SCROLLBAR = 16;
const COMPACT_WIDTH = 800; // below this the layout is "compact" (keep in sync with the CSS)
const PRINT_W = 700; // printable width in CSS px (fits A4 and Letter with 12 mm margins)
const PRINT_H = 950; // printable height

type Mode = 'scroll' | 'paged';
type Rotation = 0 | 90 | 180 | 270;

/** A page frame: an outer box (sized to fit) holding a host (the content, scaled + rotated) */
interface Frame {
    spec: PageSpec;
    box: HTMLElement;
    host: HTMLElement;
    token: number; // newest draw request, so slow old ones get ignored
    drawn: number; // quality of what's currently drawn (0 = nothing)
    ready: Promise<void>;
}
interface Slot extends Frame {
    index: number;
    visible: boolean;
}
interface Thumb extends Frame {
    button: HTMLButtonElement;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (className) e.className = className;
    return e;
}

function iconButton(name: IconName, title: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', 'hdv-btn');
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.innerHTML = icon(name); // static string from icons.ts, no user input
    b.addEventListener('click', onClick);
    return b;
}

function makeFrame(spec: PageSpec, boxClass: string): Frame {
    const box = el('div', boxClass);
    const host = el('div', 'hdv-host');
    host.style.width = `${spec.width}px`;
    host.style.height = `${spec.height}px`;
    box.appendChild(host);
    return { spec, box, host, token: 0, drawn: 0, ready: Promise.resolve() };
}

/**
 * Size the box to the zoomed + rotated page, then rotate/scale the content to fill it exactly.
 * Because the box always matches the result, nothing overlaps and nothing is cut.
 */
function place(frame: Frame, zoom: number, rotation: Rotation): void {
    const { width: w, height: h } = frame.spec;
    const sideways = rotation === 90 || rotation === 270;
    frame.box.style.width = `${Math.ceil((sideways ? h : w) * zoom)}px`;
    frame.box.style.height = `${Math.ceil((sideways ? w : h) * zoom)}px`;
    // After rotating about the top-left corner the page lands off to one side; shift it back.
    const tx = rotation === 90 ? h * zoom : rotation === 180 ? w * zoom : 0;
    const ty = rotation === 180 ? h * zoom : rotation === 270 ? w * zoom : 0;
    frame.host.style.transform = `translate(${tx}px, ${ty}px) rotate(${rotation}deg) scale(${zoom})`;
}

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
const dpr = () => window.devicePixelRatio || 1;
const thumbZoom = (spec: PageSpec) => THUMB_BOX / Math.max(spec.width, spec.height);

function fileNameFromUrl(url: string): string | undefined {
    if (/^(blob|data):/i.test(url)) return undefined;
    try {
        const last = new URL(url, location.href).pathname.split('/').pop();
        return last ? decodeURIComponent(last) : undefined;
    } catch {
        return undefined;
    }
}

export class PageViewer {
    private readonly root = el('div', 'hdv-root');
    private readonly sidebar = el('div', 'hdv-sidebar');
    private readonly stage = el('div', 'hdv-stage');
    private readonly pagesEl = el('div', 'hdv-pages');

    private readonly slots: Slot[] = [];
    private readonly thumbs: Thumb[] = [];
    private readonly byBox = new Map<Element, Slot | Thumb>();
    private readonly pageObserver: IntersectionObserver;
    private readonly thumbObserver: IntersectionObserver;

    private readonly sidebarBtn: HTMLButtonElement;
    private readonly prevBtn: HTMLButtonElement;
    private readonly nextBtn: HTMLButtonElement;
    private readonly scrollBtn: HTMLButtonElement;
    private readonly pagedBtn: HTMLButtonElement;
    private readonly zoomOutBtn: HTMLButtonElement;
    private readonly zoomInBtn: HTMLButtonElement;
    private readonly zoomLabel: HTMLButtonElement;
    private readonly pageInput: HTMLInputElement;
    private readonly themeBtns = new Map<ThemeMode, HTMLButtonElement>();
    private readonly moreWrap = el('div', 'hdv-more');
    private readonly menu = el('div', 'hdv-menu');
    private readonly moreBtn: HTMLButtonElement;
    private readonly menuModeItems = new Map<Mode, HTMLButtonElement>();
    private readonly menuThemeItems = new Map<ThemeMode, HTMLButtonElement>();
    private readonly printBtn: HTMLButtonElement;
    private readonly hasText: boolean;
    private readonly searchBtn: HTMLButtonElement;
    private readonly searchBar = el('div', 'hdv-searchbar');
    private readonly searchInput = el('input', 'hdv-search-input');
    private readonly searchCount = el('span', 'hdv-search-count');

    private searchPrev!: HTMLButtonElement;
    private searchNext!: HTMLButtonElement;
    private texts: (string | undefined)[] = [];
    private matches: { page: number; nth: number }[] = [];
    private active = -1;
    private query = '';
    private searchToken = 0;
    private searchTimer: number | undefined;
    private currentRange?: Range;
    private pinch?: { dist: number; zoom: number };
    private pinchTarget = 1;
    private pinchQueued = false;
    private printing = false;
    private stopPrint?: () => void;
    private zoom = 1;
    private rotation: Rotation = 0;
    private mode: Mode = 'scroll';
    private current = 0;
    private destroyed = false;
    private ignoreNextScroll = false;
    private scrollQueued = false;
    private zoomTimer: number | undefined;
    private theme: ThemeMode;
    private autoFit = true;          // true until the user zooms by hand
    private fitCap = 1;              // auto-fit never enlarges past 100% (until "fit" is clicked)
    private wasCompact = false;
    private resizeQueued = false;
    private resizeObserver?: ResizeObserver;
    private lastPage = 0; // starts at 0 so opening on page 1 doesn't ring the bell


    constructor(
        container: HTMLElement,
        private readonly ctx: RenderContext,
        doc: LoadedDocument,
        theme: ThemeMode = 'default',
        private readonly onThemeChange?: (theme: ThemeMode) => void,
        private readonly onPageChange?: (page: number, pageCount: number) => void,
    ) {
        injectStyles();
        this.theme = theme;
        this.root.dataset.theme = theme;
        const count = doc.pages.length;
        this.hasText = doc.pages.some((p) => !!p.getText);
        this.searchBtn = iconButton('search', 'Search (Ctrl+F)', () => this.toggleSearch());
        this.root.tabIndex = -1; // lets the viewer receive Ctrl+F once clicked
        // ---------- toolbar ----------
        this.sidebarBtn = iconButton('sidebar', 'Toggle sidebar', () => this.toggleSidebar());
        this.prevBtn = iconButton('prev', 'Previous page', () => this.goTo(this.current - 1));
        this.nextBtn = iconButton('next', 'Next page', () => this.goTo(this.current + 1));
        this.scrollBtn = iconButton('scroll', 'Scroll view (all pages)', () => this.setMode('scroll'));
        this.pagedBtn = iconButton('paged', 'Page view (one page at a time)', () => this.setMode('paged'));
        this.zoomOutBtn = iconButton('zoomOut', 'Zoom out', () => this.setZoom(this.zoom / ZOOM_STEP));
        this.zoomInBtn = iconButton('zoomIn', 'Zoom in', () => this.setZoom(this.zoom * ZOOM_STEP));
        const rotateBtn = iconButton('rotate', 'Rotate clockwise', () => this.rotate());
        const downloadBtn = iconButton('download', 'Download', () => void this.download());

        this.zoomLabel = el('button', 'hdv-btn hdv-zoom-label');
        this.zoomLabel.type = 'button';
        this.zoomLabel.title = 'Fit to screen';
        this.zoomLabel.addEventListener('click', () => this.fitToScreen());
        this.printBtn = iconButton('print', 'Print', () => void this.print());
        this.pageInput = el('input', 'hdv-page-input');
        this.pageInput.type = 'number';
        this.pageInput.min = '1';
        this.pageInput.max = String(count);
        this.pageInput.setAttribute('aria-label', 'Page number');
        this.pageInput.addEventListener('change', () => {
            const n = Number(this.pageInput.value);
            if (Number.isFinite(n)) this.goTo(Math.round(n) - 1);
            else this.updateUi();
        });
        const total = el('span', 'hdv-total');
        total.textContent = `/ ${count}`;

        const group = (...children: HTMLElement[]) => {
            const g = el('div', 'hdv-group');
            g.append(...children);
            return g;
        };
        const sep = () => el('div', 'hdv-sep');
        /** Marks something as "full toolbar only": hidden on narrow screens (it lives in the menu there) */
        const wideOnly = <T extends HTMLElement>(node: T): T => {
            node.classList.add('hdv-wide-only');
            return node;
        };

        // theme switcher for the full toolbar: default (device) / light / dark
        const themeGroup = el('div', 'hdv-group');
        const themes: [ThemeMode, IconName, string][] = [
            ['default', 'monitor', 'Theme: default (follows your device)'],
            ['light', 'sun', 'Theme: light'],
            ['dark', 'moon', 'Theme: dark'],
        ];
        for (const [mode, name, title] of themes) {
            const b = iconButton(name, title, () => this.setTheme(mode, true));
            this.themeBtns.set(mode, b);
            themeGroup.appendChild(b);
        }

        // ---------- the three-dots menu (narrow screens) ----------
        this.menu.hidden = true;
        this.menu.setAttribute('role', 'menu');
        const menuItem = (name: IconName, label: string, run: () => void) => {
            const b = el('button', 'hdv-menu-item');
            b.type = 'button';
            b.setAttribute('role', 'menuitem');
            b.innerHTML = `${icon(name)}<span></span>`; // static icon string, no user input
            b.querySelector('span')!.textContent = label;
            b.addEventListener('click', () => {
                this.closeMenu();
                run();
            });
            return b;
        };

        const scrollItem = menuItem('scroll', 'Scroll view', () => this.setMode('scroll'));
        const pagedItem = menuItem('paged', 'Page view', () => this.setMode('paged'));
        this.menuModeItems.set('scroll', scrollItem);
        this.menuModeItems.set('paged', pagedItem);

        const themeTitle = el('div', 'hdv-menu-title');
        themeTitle.textContent = 'Theme';
        this.menu.append(
            scrollItem,
            pagedItem,
            el('div', 'hdv-menu-sep'),
            menuItem('rotate', 'Rotate', () => this.rotate()),
            menuItem('fit', 'Fit to screen', () => this.fitToScreen()),
            el('div', 'hdv-menu-sep'),
            ...(this.hasText ? [menuItem('search', 'Search', () => this.openSearch())] : []),
            menuItem('print', 'Print', () => void this.print()),
            menuItem('download', 'Download', () => void this.download()),
            el('div', 'hdv-menu-sep'),
            themeTitle,
        );
        for (const [mode, name] of themes) {
            const label = mode === 'default' ? 'Default' : mode === 'light' ? 'Light' : 'Dark';
            const item = menuItem(name, label, () => this.setTheme(mode, true));
            this.menuThemeItems.set(mode, item);
            this.menu.appendChild(item);
        }

        this.moreBtn = iconButton('more', 'More options', () => this.toggleMenu());
        this.moreBtn.setAttribute('aria-haspopup', 'menu');
        this.moreBtn.setAttribute('aria-expanded', 'false');
        this.moreWrap.append(this.moreBtn, this.menu);

        // ---------- toolbar zones ----------
        const toolbar = el('div', 'hdv-toolbar');
        toolbar.setAttribute('role', 'toolbar');

        const left = el('div', 'hdv-side hdv-left');
        left.append(this.sidebarBtn);

        const center = el('div', 'hdv-center');
        center.append(
            group(this.prevBtn, this.pageInput, total, this.nextBtn),
            wideOnly(sep()),
            wideOnly(group(this.scrollBtn, this.pagedBtn)),
            wideOnly(sep()),
            group(this.zoomOutBtn, this.zoomLabel, this.zoomInBtn, wideOnly(rotateBtn)),
        );

        const right = el('div', 'hdv-side hdv-side-end hdv-right');
        right.append(
            wideOnly(group(...(this.hasText ? [this.searchBtn] : []), this.printBtn, downloadBtn)),
            wideOnly(sep()),
            wideOnly(themeGroup),
            this.moreWrap, // visible only on narrow screens
        );

        toolbar.append(left, center, right);

        // ---------- pages + sidebar thumbnails ----------
        this.pageObserver = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    const slot = this.byBox.get(e.target) as Slot | undefined;
                    if (!slot) continue;
                    slot.visible = e.isIntersecting;
                    if (e.isIntersecting) void this.draw(slot, this.zoom * dpr(), !!slot.spec.redrawOnZoom);
                }
            },
            { root: this.stage, rootMargin: '800px 0px' },
        );
        this.thumbObserver = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    const thumb = this.byBox.get(e.target) as Thumb | undefined;
                    if (thumb && e.isIntersecting) void this.draw(thumb, thumbZoom(thumb.spec) * dpr(), true, true);
                }
            },
            { root: this.sidebar, rootMargin: '300px 0px' },
        );

        doc.pages.forEach((spec, index) => {
            const slot: Slot = { ...makeFrame(spec, 'hdv-slot'), index, visible: false };
            this.slots.push(slot);
            this.byBox.set(slot.box, slot);
            this.pagesEl.appendChild(slot.box);

            const button = el('button', 'hdv-thumb');
            button.type = 'button';
            button.title = `Go to ${spec.label ?? `page ${index + 1}`}`;
            button.addEventListener('click', () => {
                this.goTo(index);
                if (this.isCompact()) this.setSidebarOpen(false); // overlay sidebar: close after choosing
            });
            const thumb: Thumb = { ...makeFrame(spec, 'hdv-thumb-box'), button };
            const label = el('div', 'hdv-thumb-label');
            label.textContent = spec.label ?? String(index + 1);
            if (!spec.noThumb) {
                button.appendChild(thumb.box);
                this.byBox.set(thumb.box, thumb);
            }
            button.appendChild(label);
            this.thumbs.push(thumb);
            this.sidebar.appendChild(button);
        });

        // ---------- assemble ----------
        this.stage.appendChild(this.pagesEl);
        const body = el('div', 'hdv-body');
        body.append(this.sidebar, this.stage, this.searchBar);
        this.buildSearchBar();
        this.root.append(toolbar, body);
        container.replaceChildren(this.root); // attach first, so we can measure

        this.autoFit = doc.autoFit !== false;
        this.wasCompact = this.isCompact();
        this.setSidebarOpen(count > 1 && !this.wasCompact);
        this.zoom = this.autoFit ? Math.min(this.fitCap, this.fitZoom()) : 1;
        this.applyLayout();

        this.stage.addEventListener('scroll', this.onScroll, { passive: true });
        this.stage.addEventListener('wheel', this.onWheel, { passive: false });
        this.stage.addEventListener('touchstart', this.onTouchStart, { passive: true });
        this.stage.addEventListener('touchmove', this.onTouchMove, { passive: false });
        this.stage.addEventListener('touchend', this.onTouchEnd);
        this.stage.addEventListener('touchcancel', this.onTouchEnd);
        this.root.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && this.hasText) {
                e.preventDefault();
                this.openSearch();
            }
        });
        for (const s of this.slots) this.pageObserver.observe(s.box);
        for (const t of this.thumbs) if (!t.spec.noThumb) this.thumbObserver.observe(t.box);
        // Tap the page area to dismiss the overlay sidebar on small screens
        this.stage.addEventListener('click', () => {
            if (this.isCompact() && !this.sidebar.hidden) this.setSidebarOpen(false);
        });
        // Re-fit whenever the viewer's size changes (window resize, phone rotation, sidebar toggle)
        this.resizeObserver = new ResizeObserver(this.onResize);
        this.resizeObserver.observe(this.stage);
        this.updateUi();
    }

    destroy(): void {
        this.destroyed = true;
        window.clearTimeout(this.zoomTimer);
        this.pageObserver.disconnect();
        this.thumbObserver.disconnect();
        this.resizeObserver?.disconnect();
        window.clearTimeout(this.searchTimer);
        this.clearHighlights();
        this.stopPrint?.();
        this.closeMenu();
        this.root.remove();
    }
    // ---------------- zoom gestures ----------------

    private onWheel = (e: WheelEvent): void => {
        if (!e.ctrlKey && !e.metaKey) return; // plain wheel keeps scrolling
        e.preventDefault();
        const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        this.setZoom(this.zoom * Math.exp(Math.max(-0.3, Math.min(0.3, -dy * 0.01))));
    };

    private touchDist(e: TouchEvent): number {
        const [a, b] = [e.touches[0], e.touches[1]];
        return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }

    private onTouchStart = (e: TouchEvent): void => {
        const d = e.touches.length === 2 ? this.touchDist(e) : 0;
        this.pinch = d > 0 ? { dist: d, zoom: this.zoom } : undefined;
    };

    private onTouchMove = (e: TouchEvent): void => {
        if (!this.pinch || e.touches.length !== 2) return;
        e.preventDefault();
        this.pinchTarget = (this.pinch.zoom * this.touchDist(e)) / this.pinch.dist;
        if (this.pinchQueued) return;
        this.pinchQueued = true;
        requestAnimationFrame(() => {
            this.pinchQueued = false;
            if (!this.destroyed) this.setZoom(this.pinchTarget);
        });
    };

    private onTouchEnd = (e: TouchEvent): void => {
        if (e.touches.length < 2) this.pinch = undefined;
    };

    // ---------------- search ----------------

    private buildSearchBar(): void {
        this.searchBar.hidden = true;
        this.searchBar.setAttribute('role', 'search');
        this.searchInput.type = 'text';
        this.searchInput.placeholder = 'Search in document';
        this.searchInput.setAttribute('aria-label', 'Search in document');
        this.searchInput.autocomplete = 'off';
        this.searchInput.addEventListener('input', () => {
            this.query = this.searchInput.value;
            window.clearTimeout(this.searchTimer);
            this.searchTimer = window.setTimeout(() => void this.runSearch(), 250);
        });
        this.searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.stepMatch(e.shiftKey ? -1 : 1);
            } else if (e.key === 'Escape') {
                this.closeSearch();
            }
        });
        this.searchPrev = iconButton('up', 'Previous match', () => this.stepMatch(-1));
        this.searchNext = iconButton('down', 'Next match', () => this.stepMatch(1));
        const close = iconButton('close', 'Close search', () => this.closeSearch());
        this.searchBar.append(this.searchInput, this.searchCount, this.searchPrev, this.searchNext, close);
        this.updateSearchUi();
    }

    private toggleSearch(): void {
        if (this.searchBar.hidden) this.openSearch();
        else this.closeSearch();
    }

    private openSearch(): void {
        this.searchBar.hidden = false;
        this.searchBtn.setAttribute('aria-pressed', 'true');
        this.searchInput.focus();
        this.searchInput.select();
    }

    private closeSearch(): void {
        const hadFocus = this.searchBar.contains(document.activeElement);
        this.searchBar.hidden = true;
        this.searchBtn.setAttribute('aria-pressed', 'false');
        if (hadFocus) this.root.focus({ preventScroll: true });
        this.searchToken++;
        this.matches = [];
        this.active = -1;
        this.clearHighlights();
        this.updateSearchUi();
    }

    private async runSearch(): Promise<void> {
        const token = ++this.searchToken;
        const needle = this.query.toLowerCase();
        if (!needle) {
            this.matches = [];
            this.active = -1;
            this.clearHighlights();
            this.updateSearchUi();
            return;
        }
        this.searchCount.textContent = 'Searching…';

        const found: { page: number; nth: number }[] = [];
        for (let i = 0; i < this.slots.length && found.length < 5000; i++) {
            const spec = this.slots[i].spec;
            if (!spec.getText) continue;
            let text = this.texts[i];
            if (text === undefined) {
                try {
                    text = await spec.getText();
                } catch {
                    text = '';
                }
                this.texts[i] = text;
                if (token !== this.searchToken || this.destroyed) return; // a newer search replaced this one
            }
            const hay = text.toLowerCase();
            let from = 0;
            let nth = 0;
            for (; ;) {
                const at = hay.indexOf(needle, from);
                if (at < 0) break;
                found.push({ page: i, nth: nth++ });
                from = at + needle.length;
            }
        }

        this.matches = found;
        // start from the first match on or after the page the user is on
        const start = found.findIndex((m) => m.page >= this.current);
        this.active = found.length ? (start >= 0 ? start : 0) : -1;
        this.updateSearchUi();
        void this.showMatch();
    }

    private stepMatch(delta: number): void {
        if (!this.matches.length) return;
        this.active = (this.active + delta + this.matches.length) % this.matches.length;
        this.updateSearchUi();
        void this.showMatch();
    }

    private async showMatch(): Promise<void> {
        const m = this.matches[this.active];
        if (!m) {
            this.clearHighlights();
            return;
        }
        const token = this.searchToken;
        this.goTo(m.page);
        const slot = this.slots[m.page];
        await this.draw(slot, this.zoom * dpr(), !!slot.spec.redrawOnZoom);
        if (token !== this.searchToken || this.destroyed) return;
        this.applyHighlights();
        const r = this.currentRange;
        if (!r) return;
        const rect = r.getBoundingClientRect();
        if (!rect.width && !rect.height) return;
        const box = this.stage.getBoundingClientRect();
        this.stage.scrollTop += rect.top - box.top - this.stage.clientHeight / 2 + rect.height / 2;
        this.stage.scrollLeft += rect.left - box.left - this.stage.clientWidth / 2 + rect.width / 2;
    }

    private updateSearchUi(): void {
        const n = this.matches.length;
        this.searchCount.textContent = n ? `${this.active + 1} / ${n}` : this.query ? 'No results' : '';
        this.searchPrev.disabled = this.searchNext.disabled = n === 0;
    }

    private clearHighlights(): void {
        const reg = (CSS as any).highlights;
        reg?.delete('hdv-search');
        reg?.delete('hdv-search-current');
        this.currentRange = undefined;
    }

    /** Paint every match on pages that are currently drawn; the active one in orange */
    private applyHighlights(): void {
        const reg = (CSS as any).highlights;
        const Highlight = (window as any).Highlight;
        if (!reg || !Highlight) return; // older browser: matches are counted and scrolled to, not painted
        const needle = this.query.toLowerCase();
        const cur = this.matches[this.active];
        const others: Range[] = [];
        let current: Range | undefined;

        const pages = new Set(this.matches.map((m) => m.page));
        for (const i of pages) {
            const slot = this.slots[i];
            if (!slot.drawn) continue;
            this.rangesIn(slot.host, needle).forEach((r, k) => {
                if (cur && cur.page === i && cur.nth === k) current = r;
                else others.push(r);
            });
        }
        reg.set('hdv-search', new Highlight(...others));
        if (current) reg.set('hdv-search-current', new Highlight(current));
        else reg.delete('hdv-search-current');
        this.currentRange = current;
    }

    private rangesIn(root: HTMLElement, needle: string): Range[] {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes: { node: Text; start: number }[] = [];
        let full = '';
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            nodes.push({ node: n as Text, start: full.length });
            full += (n as Text).data;
        }
        const hay = full.toLowerCase();
        const find = (pos: number) => {
            let lo = 0;
            let hi = nodes.length - 1;
            while (lo < hi) {
                const mid = (lo + hi + 1) >> 1;
                if (nodes[mid].start <= pos) lo = mid;
                else hi = mid - 1;
            }
            return nodes[lo];
        };
        const out: Range[] = [];
        let from = 0;
        while (out.length < 2000) {
            const at = hay.indexOf(needle, from);
            if (at < 0) break;
            const end = at + needle.length;
            const s = find(at);
            const e = find(end - 1);
            const r = new Range();
            r.setStart(s.node, at - s.start);
            r.setEnd(e.node, end - e.start);
            out.push(r);
            from = end;
        }
        return out;
    }

    // ---------------- drawing ----------------

    private draw(frame: Frame, wanted: number, adaptive: boolean, thumb = false): Promise<void> {
        const q = adaptive ? Math.round(wanted * 100) / 100 : 1;
        if (frame.drawn === q) return frame.ready;
        frame.drawn = q;
        const token = ++frame.token;
        frame.ready = (async () => {
            try {
                const content = await frame.spec.render(q, thumb);
                if (this.destroyed || token !== frame.token) return;
                frame.host.replaceChildren(content);
                if (!thumb && this.matches.length) this.applyHighlights(); // redraws wipe highlights
            } catch (e) {
                if (this.destroyed || token !== frame.token) return;
                console.error('[hago-doc-viewer] page failed to draw:', e);
                frame.drawn = 0;
                const box = el('div', 'hdv-error');
                const msg = el('div');
                msg.textContent = 'This page could not be displayed.';
                const retry = el('button');
                retry.type = 'button';
                retry.textContent = 'Try again';
                retry.addEventListener('click', () => {
                    msg.textContent = 'Loading…';
                    retry.disabled = true;
                    void this.draw(frame, wanted, adaptive, thumb);
                });
                box.append(msg, retry);
                frame.host.replaceChildren(box);
            }
        })();
        return frame.ready;
    }
    private async print(): Promise<void> {
        if (this.printing) return;
        this.printing = true;
        this.printBtn.disabled = true;

        const root = el('div', 'hdv-print-root');
        let cleaned = false;
        const clean = () => {
            if (cleaned) return;
            cleaned = true;
            window.removeEventListener('afterprint', clean);
            document.body.classList.remove('hdv-printing');
            root.remove();
            this.stopPrint = undefined;
        };
        this.stopPrint = clean;

        try {
            const sideways = this.rotation === 90 || this.rotation === 270;
            for (const slot of this.slots) {
                const spec = slot.spec;
                const w = sideways ? spec.height : spec.width;
                const h = sideways ? spec.width : spec.height;
                const scale = Math.min(1, PRINT_W / w, PRINT_H / h);

                const frame = makeFrame(spec, 'hdv-print-page');
                place(frame, scale, this.rotation);

                // sharper drawing for pages that support it (PDF), normal for the rest
                const content = await spec.render(spec.redrawOnZoom ? 2 : 1, true)
                if (this.destroyed || cleaned) return;
                if (content instanceof HTMLImageElement) await content.decode().catch(() => { });
                frame.host.replaceChildren(content);
                root.appendChild(frame.box);
            }

            document.body.appendChild(root);
            document.body.classList.add('hdv-printing');
            window.addEventListener('afterprint', clean);
            await new Promise<void>((r) => requestAnimationFrame(() => r())); // let layout settle
            window.print();
        } catch (e) {
            console.error('[hago-doc-viewer] could not prepare print:', e);
            clean();
        } finally {
            this.printing = false;
            this.printBtn.disabled = false;
        }
    }

    private applyLayout(): void {
        for (const s of this.slots) place(s, this.zoom, this.rotation);
        for (const t of this.thumbs) place(t, thumbZoom(t.spec), this.rotation);
    }

    private scheduleRedraw(): void {
        window.clearTimeout(this.zoomTimer);
        this.zoomTimer = window.setTimeout(() => {
            for (const s of this.slots) {
                if (s.visible && s.spec.redrawOnZoom) void this.draw(s, this.zoom * dpr(), true);
            }
        }, 180);
    }

    /** Keep roughly the same part of the document in view while sizes change */
    private keepView(change: () => void): void {
        const s = this.stage;
        const fx = s.scrollWidth ? (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth : 0;
        const fy = s.scrollHeight ? (s.scrollTop + s.clientHeight / 2) / s.scrollHeight : 0;
        change();
        s.scrollLeft = fx * s.scrollWidth - s.clientWidth / 2;
        s.scrollTop = fy * s.scrollHeight - s.clientHeight / 2;
    }

    // ---------------- actions ----------------

    private isCompact(): boolean {
        return this.root.clientWidth < COMPACT_WIDTH;
    }

    private onResize = (): void => {
        if (this.resizeQueued) return;
        this.resizeQueued = true;
        requestAnimationFrame(() => {
            this.resizeQueued = false;
            if (this.destroyed) return;
            const compact = this.isCompact();
            if (!compact) this.closeMenu();
            if (compact && !this.wasCompact) this.setSidebarOpen(false); // went narrow: hide the sidebar
            this.wasCompact = compact;
            this.refit();
        });
    };

    /** If the user hasn't zoomed by hand, keep the page fitted */
    private refit(): void {
        if (this.autoFit) this.setZoom(Math.min(this.fitCap, this.fitZoom()), true);
    }

    private fitZoom(): number {
        const availW = this.stage.clientWidth - GAP * 2 - SCROLLBAR;
        if (availW <= 0) return 1;
        const sideways = this.rotation === 90 || this.rotation === 270;
        let widest = 1;
        let tallest = 1;
        for (const s of this.slots) {
            widest = Math.max(widest, sideways ? s.spec.height : s.spec.width);
            tallest = Math.max(tallest, sideways ? s.spec.width : s.spec.height);
        }
        let z = availW / widest;
        if (this.mode === 'paged') {
            // page view: the WHOLE page must fit, so height counts too
            const availH = this.stage.clientHeight - GAP * 2;
            if (availH > 0) z = Math.min(z, availH / tallest);
        }
        return clampZoom(Math.floor(z * 100) / 100); // round down so it never overflows by a pixel
    }

    private setZoom(value: number, auto = false): void {
        if (!auto) this.autoFit = false; // the user took control
        const z = clampZoom(value);
        if (z === this.zoom) return;
        this.keepView(() => {
            this.zoom = z;
            this.applyLayout();
        });
        this.updateUi();
        this.scheduleRedraw();
    }

    private rotate(): void {
        this.keepView(() => {
            this.rotation = ((this.rotation + 90) % 360) as Rotation;
            this.applyLayout();
        });
        this.refit(); // a rotated page has swapped width and height
    }

    private setMode(mode: Mode): void {
        if (mode === this.mode) return;
        this.mode = mode;
        this.root.classList.toggle('hdv-paged', mode === 'paged');
        for (const s of this.slots) s.box.hidden = mode === 'paged' && s.index !== this.current;
        this.refit(); // page view fits the whole page; scroll view fits the width
        if (mode === 'paged') {
            this.stage.scrollTop = 0;
            this.stage.scrollLeft = 0;
        } else {
            this.scrollToSlot(this.current);
        }
        this.updateUi();
    }

    private goTo(index: number): void {
        const target = Math.min(this.slots.length - 1, Math.max(0, index));
        if (this.mode === 'paged') {
            this.slots[this.current].box.hidden = true;
            this.current = target;
            this.slots[target].box.hidden = false;
            this.stage.scrollTop = 0;
            this.stage.scrollLeft = 0;
        } else {
            this.current = target;
            this.scrollToSlot(target);
        }
        this.updateUi();
    }

    private scrollToSlot(index: number): void {
        const max = this.stage.scrollHeight - this.stage.clientHeight;
        const target = Math.min(max, Math.max(0, this.slots[index].box.offsetTop - GAP));
        if (Math.abs(target - this.stage.scrollTop) > 1) {
            this.ignoreNextScroll = true; // our own scroll must not re-pick the current page
            this.stage.scrollTop = target;
        }
    }

    private setSidebarOpen(open: boolean): void {
        this.sidebar.hidden = !open;
        this.sidebarBtn.setAttribute('aria-pressed', String(open));
    }

    private toggleSidebar(): void {
        this.setSidebarOpen(this.sidebar.hidden);
        this.revealThumb();
    }

    private async download(): Promise<void> {
        const { ctx } = this;
        const name =
            ctx.fileName ??
            fileNameFromUrl(ctx.url) ??
            `document.${extensionForMime(ctx.mimeType) ?? 'bin'}`;
        const save = (href: string, revoke: boolean) => {
            const a = document.createElement('a');
            a.href = href;
            a.download = name;
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            a.remove();
            if (revoke) setTimeout(() => URL.revokeObjectURL(href), 10_000);
        };
        try {
            const bytes = await ctx.getArrayBuffer();
            save(URL.createObjectURL(new Blob([bytes], { type: ctx.mimeType })), true);
        } catch {
            save(ctx.url, false); // e.g. the server blocks fetch (CORS): let the browser try directly
        }
    }

    // ---------------- keeping the toolbar honest ----------------

    private onScroll = (): void => {
        if (this.ignoreNextScroll) {
            this.ignoreNextScroll = false;
            return;
        }
        if (this.mode !== 'scroll' || this.scrollQueued) return;
        this.scrollQueued = true;
        requestAnimationFrame(() => {
            this.scrollQueued = false;
            if (!this.destroyed) this.syncCurrentFromScroll();
        });
    };

    private syncCurrentFromScroll(): void {
        const y = this.stage.scrollTop + this.stage.clientHeight * 0.35;
        let lo = 0;
        let hi = this.slots.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (this.slots[mid].box.offsetTop <= y) lo = mid;
            else hi = mid - 1;
        }
        if (lo !== this.current) {
            this.current = lo;
            this.updateUi();
        }
    }

    private revealThumb(): void {
        if (this.sidebar.hidden) return;
        const b = this.thumbs[this.current]?.button;
        if (!b) return;
        const sb = this.sidebar;
        if (b.offsetTop < sb.scrollTop) sb.scrollTop = b.offsetTop - 8;
        else if (b.offsetTop + b.offsetHeight > sb.scrollTop + sb.clientHeight) {
            sb.scrollTop = b.offsetTop + b.offsetHeight - sb.clientHeight + 8;
        }
    }

    private updateUi(): void {
        if (this.current !== this.lastPage) {
            this.lastPage = this.current;
            this.onPageChange?.(this.current + 1, this.slots.length);
        }
        const last = this.slots.length - 1;
        this.pageInput.value = String(this.current + 1);
        this.prevBtn.disabled = this.current <= 0;
        this.nextBtn.disabled = this.current >= last;
        this.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
        this.zoomOutBtn.disabled = this.zoom <= MIN_ZOOM + 1e-6;
        this.zoomInBtn.disabled = this.zoom >= MAX_ZOOM - 1e-6;
        this.scrollBtn.setAttribute('aria-pressed', String(this.mode === 'scroll'));
        this.pagedBtn.setAttribute('aria-pressed', String(this.mode === 'paged'));
        this.thumbs.forEach((t, i) => {
            if (i === this.current) t.button.setAttribute('aria-current', 'true');
            else t.button.removeAttribute('aria-current');
        });
        this.themeBtns.forEach((b, m) => b.setAttribute('aria-pressed', String(m === this.theme)));
        this.menuModeItems.forEach((b, m) => b.setAttribute('aria-pressed', String(m === this.mode)));
        this.menuThemeItems.forEach((b, m) => b.setAttribute('aria-pressed', String(m === this.theme)));
        this.revealThumb();
    }
    private fitToScreen(): void {
        this.autoFit = true;
        this.fitCap = Infinity; // an explicit "fit" may enlarge the page to fill the screen
        this.setZoom(this.fitZoom(), true);
    }

    private toggleMenu(): void {
        if (this.menu.hidden) this.openMenu();
        else this.closeMenu();
    }

    private openMenu(): void {
        this.menu.hidden = false;
        this.moreBtn.setAttribute('aria-expanded', 'true');
        document.addEventListener('pointerdown', this.onOutsideTap, true);
        document.addEventListener('keydown', this.onMenuKey);
    }

    private closeMenu(): void {
        if (this.menu.hidden) return;
        this.menu.hidden = true;
        this.moreBtn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', this.onOutsideTap, true);
        document.removeEventListener('keydown', this.onMenuKey);
    }

    /** Tapping anywhere outside the menu closes it */
    private onOutsideTap = (e: Event): void => {
        if (!this.moreWrap.contains(e.target as Node)) this.closeMenu();
    };

    private onMenuKey = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') {
            this.closeMenu();
            this.moreBtn.focus();
        }
    };
    setTheme(mode: ThemeMode, fromUser = false): void {
        this.theme = mode;
        this.root.dataset.theme = mode;
        this.updateUi();
        if (fromUser) this.onThemeChange?.(mode); // tell DocViewer so the choice survives file changes
    }
}