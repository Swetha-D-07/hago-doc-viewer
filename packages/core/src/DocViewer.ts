import type { HagoDocViewerOptions, Renderer, RenderContext, LoadedDocument, ThemeMode, } from './types';
import { UnsupportedError, EncryptedError, EmptyFileError, FileTooLargeError } from './types';
import { limitFor, formatBytes } from './limits';
import { sniffMimeType, isUnknownMime } from './sniff';
import { resolveSource } from './source';
import { defaultRegistry } from './defaultRegistry';
import { fallbackRenderer } from './renderers/fallback-renderer';
import { PageViewer } from './shell/PageViewer';
import { MessageView, showLoading, type MessageKind } from './shell/MessageView';
import { PasswordView } from './shell/PasswordView';
import { Emitter } from './events';
import type { ViewerEventName, ViewerEvents } from './types';

export class HagoDocViewer {
  private container: HTMLElement;
  private options: HagoDocViewerOptions;
  private cleanup?: () => void;
  private theme: ThemeMode;
  private shell?: PageViewer;
  private message?: MessageView;
  private passwordView?: PasswordView;
  private rejectPassword?: (reason: Error) => void;
  private readonly emitter = new Emitter();


  static registerRenderer(renderer: Renderer): void {
    defaultRegistry.register(renderer);
  }

  constructor(container: HTMLElement, options: HagoDocViewerOptions) {
    this.container = container;
    this.options = { ...options };
    this.theme = options.theme ?? 'default';
    this.render();
  }

  /** Listen to an event. Returns a function that stops listening. */
  on<K extends ViewerEventName>(name: K, handler: (payload: ViewerEvents[K]) => void): () => void {
    return this.emitter.on(name, handler);
  }

  /** Used whenever the USER picks a theme (not when your app sets one) */
  private userTheme = (theme: ThemeMode): void => {
    this.theme = theme;
    this.emitter.emit('themeChange', { theme });
  };

  update(partial: Partial<HagoDocViewerOptions>): void {
    const prev = this.options;
    this.options = { ...prev, ...partial };

    if (partial.theme && partial.theme !== prev.theme) {
      this.theme = partial.theme;
      this.shell?.setTheme(partial.theme);
      this.message?.setTheme(partial.theme);
      this.passwordView?.setTheme(partial.theme);
    }

    const documentChanged = (['src', 'mimeType', 'fileName', 'height', 'password', 'maxFileSize'] as const).some(
      (k) => this.options[k] !== prev[k],
    );
    if (documentChanged) this.render();
  }

  destroy(): void {
    this.cleanup?.();
    this.cleanup = undefined;
    this.emitter.clear();
    this.container.replaceChildren();
  }

  private showMessage(el: HTMLElement, ctx: RenderContext, kind: MessageKind, detail?: unknown): void {
    this.message?.destroy();
    this.message = new MessageView(el, ctx, {
      kind,
      theme: this.theme,
      onThemeChange: this.userTheme,
      text: detail instanceof FileTooLargeError
        ? `This file is ${formatBytes(detail.size)}, and previews are limited to ${formatBytes(detail.limit)} so your browser stays responsive. Download the file to open it on your device.`
        : undefined,
    });
    this.emitter.emit('error', {
      kind,
      message: detail instanceof Error ? detail.message : 'Preview not available',
    });
  }

  private kindOf(e: unknown): MessageKind {
    return e instanceof FileTooLargeError ? 'tooLarge'
      : e instanceof EmptyFileError ? 'empty'
        : e instanceof EncryptedError ? 'encrypted'
          : e instanceof UnsupportedError ? 'unsupported'
            : 'error';
  }

  private render(): void {
    this.cleanup?.();

    const { height = '100%' } = this.options;
    const source = resolveSource(this.options);
    // const renderer = defaultRegistry.find(source.mimeType) ?? fallbackRenderer;

    const wrapper = document.createElement('div');
    wrapper.className = 'hago-doc-viewer';
    wrapper.style.cssText = `width:100%;height:${height};min-height:240px;`;
    this.container.replaceChildren(wrapper);

    const ctx: RenderContext = {
      ...source,
      password: this.options.password,
      viewportWidth: wrapper.clientWidth || window.innerWidth,
      textEncoding: this.options.textEncoding,
      createViewer: (el, opts) => new HagoDocViewer(el, { theme: this.theme, ...opts }),
      showUnavailable: (el) => this.showMessage(el, ctx, 'unsupported'),
      requestPassword: (reason) => new Promise<string>((resolve, reject) => {
        this.passwordView?.destroy();
        this.rejectPassword = reject;
        this.passwordView = new PasswordView(wrapper, ctx, {
          reason,
          theme: this.theme,
          onThemeChange: this.userTheme,
          onSubmit: (pw) => {
            this.rejectPassword = undefined;
            this.passwordView = undefined;
            showLoading(wrapper, this.theme); // spinner while the file is opened
            resolve(pw);
          },
          onCancel: () => {
            cancelled = true;
            this.rejectPassword = undefined;
            this.passwordView?.destroy();
            this.passwordView = undefined;
            reject(new UnsupportedError('Password entry was cancelled'));
            this.showMessage(wrapper, ctx, 'unsupported', new UnsupportedError('Password entry was cancelled'));
          },
        });
      }),
    };

    let disposed = false;
    let cancelled = false;
    let doc: LoadedDocument | undefined;
    let stopCustom: void | (() => void);

    let renderer = defaultRegistry.find(source.mimeType) ?? fallbackRenderer;
    const needsSniff = isUnknownMime(source.mimeType) && !this.options.mimeType;

    const open = (r: Renderer) => {
      if (r.load) {
        r.load(ctx)
          .then((loaded) => {
            if (disposed) {
              loaded.destroy?.();
              return;
            }
            doc = loaded;
            this.shell = new PageViewer(
              wrapper, ctx, loaded, this.theme,
              this.userTheme,
              (page, pageCount) => this.emitter.emit('pageChange', { page, pageCount }),
            );
            this.emitter.emit('loaded', {
              pageCount: loaded.pages.length,
              mimeType: ctx.mimeType,
              fileName: ctx.fileName,
            });
          })
          .catch((e: unknown) => {
            if (disposed || cancelled) return;
            console.error('[hago-doc-viewer] could not open document:', e);
            const kind: MessageKind =
              e instanceof EmptyFileError ? 'empty'
                : e instanceof EncryptedError ? 'encrypted'
                  : e instanceof UnsupportedError ? 'unsupported'
                    : 'error';
            this.showMessage(wrapper, ctx, this.kindOf(e), e);
          });
      } else if (r.render) {
        stopCustom = r.render(wrapper, ctx);
      }
    };

    showLoading(wrapper, this.theme);

    // Step 1: look at the bytes. Empty file? Unknown label? Fix it here, once, for every renderer.
    source
      .getArrayBuffer()
      .then((buf) => {
        if (disposed) return;
        if (buf.byteLength === 0) throw new EmptyFileError('The file has 0 bytes');
        if (needsSniff) {
          const sniffed = sniffMimeType(buf);
          if (sniffed) {
            ctx.mimeType = sniffed;
            const limit = this.options.maxFileSize ?? limitFor(sniffed);
            if (buf.byteLength > limit) throw new FileTooLargeError(buf.byteLength, limit);
            renderer = defaultRegistry.find(sniffed) ?? fallbackRenderer;
          }
        }
        open(renderer);
      })
      .catch((e: unknown) => {
        if (disposed || cancelled) return;
        console.error('[hago-doc-viewer] could not open document:', e);
        this.showMessage(wrapper, ctx, this.kindOf(e), e);
      });

    this.cleanup = () => {
      disposed = true;
      this.rejectPassword?.(new Error('Viewer closed')); // lets pdf.js stop waiting
      this.rejectPassword = undefined;
      this.passwordView?.destroy();
      this.passwordView = undefined;
      this.shell?.destroy();
      this.shell = undefined;
      this.message?.destroy();
      this.message = undefined;
      doc?.destroy?.();
      if (typeof stopCustom === 'function') stopCustom();
      source.dispose();
    };
  }
}