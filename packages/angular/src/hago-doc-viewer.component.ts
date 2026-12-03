import {
  Component, ElementRef, Input, OnChanges, OnDestroy,
  AfterViewInit, SimpleChanges, ViewChild, EventEmitter, Output
} from '@angular/core';
import { HagoDocViewer, type DocSource, type ThemeMode, type ViewerEvents } from '@hago-doc-viewer/core';

@Component({
  selector: 'hago-doc-viewer',
  standalone: true,
  styles: [':host{display:block;width:100%;height:100%}'],
  template: '<div #host style="width:100%;height:100%"></div>'
})
export class HagoDocViewerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) src!: DocSource;
  @Input() mimeType?: string;
  @Input() height?: string;
  @Input() fileName?: string;
  @Input() theme?: ThemeMode;
  @Input() maxFileSize?: number;
  @Input() textEncoding?: string;
  @Output() loaded = new EventEmitter<ViewerEvents['loaded']>();
  @Output() failed = new EventEmitter<ViewerEvents['error']>();
  @Output() pageChange = new EventEmitter<ViewerEvents['pageChange']>();
  @Output() themeChange = new EventEmitter<ViewerEvents['themeChange']>();

  @ViewChild('host', { static: true }) host!: ElementRef<HTMLElement>;
  private viewer?: HagoDocViewer;

  ngAfterViewInit() {
    this.viewer = new HagoDocViewer(this.host.nativeElement, { src: this.src, mimeType: this.mimeType, fileName: this.fileName, height: this.height, theme: this.theme, maxFileSize: this.maxFileSize, textEncoding: this.textEncoding });
    this.viewer.on('loaded', (e) => this.loaded.emit(e));
    this.viewer.on('error', (e) => this.failed.emit(e));
    this.viewer.on('pageChange', (e) => this.pageChange.emit(e));
    this.viewer.on('themeChange', (e) => this.themeChange.emit(e));
  }

  ngOnChanges(_: SimpleChanges) {
    this.viewer?.update({ src: this.src, mimeType: this.mimeType, fileName: this.fileName, height: this.height, theme: this.theme, maxFileSize: this.maxFileSize, textEncoding: this.textEncoding });
  }

  ngOnDestroy() {
    this.viewer?.destroy();
  }
}