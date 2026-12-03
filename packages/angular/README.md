# @hago-doc-viewer/angular

Standalone Angular component wrapper for `@hago-doc-viewer/core` (`@angular/core >= 17`).

## Install

```bash
npm install @hago-doc-viewer/core @hago-doc-viewer/angular
```

## Usage

```ts
import { Component } from '@angular/core';
import { HagoDocViewerComponent } from '@hago-doc-viewer/angular';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [HagoDocViewerComponent],
  template: `
    <div style="height: 100vh">
      <hago-doc-viewer
        src="/sample.pdf"
        fileName="sample.pdf"
        theme="default"
        height="100%"
        (loaded)="onLoaded($event)"
        (pageChange)="onPageChange($event)"
        (themeChange)="onThemeChange($event)"
        (failed)="onError($event)"
      />
    </div>
  `,
})
export class AppComponent {
  onLoaded(e: unknown) { console.log(e); }
  onPageChange(e: unknown) { console.log(e); }
  onThemeChange(e: unknown) { console.log(e); }
  onError(e: unknown) { console.error(e); }
}
```

## License

MIT
