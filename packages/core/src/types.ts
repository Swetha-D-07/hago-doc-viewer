/** Anything we accept as a document. File extends Blob, so Files work too. */
export type DocSource = string | Blob | ArrayBuffer | ArrayBufferView;
export interface ViewerHandle {
  destroy(): void;
}

export interface HagoDocViewerOptions {
  /** URL string, Blob/File, ArrayBuffer or Uint8Array */
  src: DocSource;
  /** e.g. "application/pdf". Required for raw bytes unless fileName is given */
  mimeType?: string;
  /** e.g. "report.pdf". Used to guess the type and as the download name */
  fileName?: string;
  /** CSS height, e.g. "600px" */
  height?: string;
  /** 'default' follows the device's light/dark setting */
  theme?: ThemeMode;
  /** Optional: password for protected PDFs. If missing or wrong, the viewer asks the user */
  password?: string;
  /** Largest file (in bytes) the viewer will open. Default depends on the file type. Use Infinity for no limit */
  maxFileSize?: number;
  /** Force a text encoding (e.g. "windows-1252", "shift_jis"). Default: detected automatically */
  textEncoding?: string;
}

/** What every renderer receives: the same shape no matter what the input was */
export interface RenderContext {
  url: string;
  mimeType: string;
  fileName?: string;
  password?: string;
  viewportWidth: number;
  textEncoding?: string;
  getArrayBuffer(): Promise<ArrayBuffer>;
  /** Start a child viewer inside an element (the ZIP renderer uses this to preview entries) */
  createViewer(container: HTMLElement, options: HagoDocViewerOptions): ViewerHandle;
  /** Show the "preview not available" screen (icon, message, download button, toolbar) */
  showUnavailable(container: HTMLElement): void;
  /** Ask the user for a password. Resolves with what they typed; rejects if the viewer closes */
  requestPassword(reason: 'needed' | 'incorrect'): Promise<string>;
}

export interface LoadedDocument {
  pages: PageSpec[];
  /** false = open at 100% instead of shrinking to fit the width (spreadsheets) */
  autoFit?: boolean;
  destroy?(): void;
}

export interface Renderer {
  mimeTypes: string[];
  /** Normal route: supply pages and get the shared toolbar for free */
  load?(ctx: RenderContext): Promise<LoadedDocument>;
  /** Escape hatch: draw everything yourself, no shared toolbar (ZIP and fallback use this) */
  render?(container: HTMLElement, ctx: RenderContext): void | (() => void);
}

export interface PageSpec {
  /** Natural size in CSS pixels (what it looks like at 100%) */
  width: number;
  height: number;
  /** Shown under the sidebar thumbnail, e.g. "3" or a sheet name */
  label?: string;
  /** Build the page content. `quality` is a sharpness hint (zoom x screen density) */
  /** forThumb is true for sidebar thumbnails and print copies (no text layer needed) */
  render(quality: number, forThumb?: boolean): HTMLElement | Promise<HTMLElement>;
  /** Plain text of the page, for search. Leave out for pages with no text (images) */
  getText?(): Promise<string>;
  /** Re-render when the zoom changes, to stay sharp (PDF only) */
  redrawOnZoom?: boolean;
  /** Skip the picture in the sidebar and show only the label (big tables) */
  noThumb?: boolean;
}

export type ThemeMode = 'default' | 'light' | 'dark';

export class UnsupportedError extends Error { }
/** The file is encrypted and can't be previewed (Office files) */
export class EncryptedError extends UnsupportedError { }
/** The file has no content (0 bytes) */
export class EmptyFileError extends Error { }

export type MessageKindName = 'error' | 'unsupported' | 'encrypted' | 'empty' | 'tooLarge';

/** Every event and the information it carries */
export interface ViewerEvents {
  loaded: { pageCount: number; mimeType: string; fileName?: string };
  error: { kind: MessageKindName; message: string };
  pageChange: { page: number; pageCount: number }; // page starts at 1
  themeChange: { theme: ThemeMode };
}
export type ViewerEventName = keyof ViewerEvents;

/** The file is bigger than the viewer's limit */
export class FileTooLargeError extends Error {
  constructor(public readonly size: number, public readonly limit: number) {
    super(`File is ${size} bytes; the limit is ${limit} bytes`);
  }
}