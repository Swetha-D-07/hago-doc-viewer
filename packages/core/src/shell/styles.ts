const LIGHT = `
--hdv-bg:#e9ecef;--hdv-toolbar-bg:#fff;--hdv-border:#d0d5dd;--hdv-text:#222;--hdv-muted:#555;
--hdv-hover:#eef2f6;--hdv-pressed-bg:#dbeafe;--hdv-pressed-fg:#1d4ed8;--hdv-pressed-border:#bfdbfe;
--hdv-sidebar-bg:#f6f7f9;--hdv-input-bg:#fff;--hdv-input-border:#c5ccd6;
--hdv-thumb-active-bg:#e8f0fe;--hdv-thumb-active-border:#2563eb;color-scheme:light;`;

const DARK = `
--hdv-bg:#1b1e23;--hdv-toolbar-bg:#2b2f36;--hdv-border:#3d434d;--hdv-text:#e6e8eb;--hdv-muted:#a0a7b1;
--hdv-hover:#3a404a;--hdv-pressed-bg:#1e3a5f;--hdv-pressed-fg:#93c5fd;--hdv-pressed-border:#2f5a94;
--hdv-sidebar-bg:#24282e;--hdv-input-bg:#1f2227;--hdv-input-border:#4a515c;
--hdv-thumb-active-bg:#1e3a5f;--hdv-thumb-active-border:#3b82f6;color-scheme:dark;`;

const CSS = `
.hdv-root{${LIGHT}container-type:inline-size;container-name:hdv;display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;background:var(--hdv-bg);font:14px system-ui,sans-serif;color:var(--hdv-text);box-sizing:border-box}
.hdv-root[data-theme="dark"]{${DARK}}
@media (prefers-color-scheme: dark){.hdv-root[data-theme="default"]{${DARK}}}

.hdv-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:6px max(8px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left));background:var(--hdv-toolbar-bg);border-bottom:1px solid var(--hdv-border);flex:none}
.hdv-side{flex:1 1 0;display:flex;align-items:center;gap:2px;min-width:max-content}
.hdv-side-end{justify-content:flex-end}
.hdv-center{flex:none;display:flex;align-items:center;gap:2px}
.hdv-group{display:flex;align-items:center;gap:2px}
.hdv-sep{width:1px;align-self:stretch;margin:2px 6px;background:var(--hdv-border)}
.hdv-btn{display:inline-flex;align-items:center;justify-content:center;min-width:32px;height:32px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font:inherit}
.hdv-btn:hover:not(:disabled){background:var(--hdv-hover)}
.hdv-btn:disabled{opacity:.35;cursor:default}
.hdv-btn[aria-pressed="true"]{background:var(--hdv-pressed-bg);color:var(--hdv-pressed-fg);border-color:var(--hdv-pressed-border)}
.hdv-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.hdv-zoom-label{padding:0 8px;min-width:56px;font-size:13px}
.hdv-page-input{width:52px;height:28px;text-align:center;border:1px solid var(--hdv-input-border);border-radius:6px;background:var(--hdv-input-bg);color:inherit;font:inherit;box-sizing:border-box}
.hdv-total{padding:0 6px;font-size:13px;color:var(--hdv-muted);white-space:nowrap}

.hdv-body{position:relative;display:flex;flex:1;min-height:0}
.hdv-sidebar{position:relative;width:150px;flex:none;overflow:auto;overscroll-behavior:contain;background:var(--hdv-sidebar-bg);border-right:1px solid var(--hdv-border);padding:8px;box-sizing:border-box}
.hdv-sidebar[hidden]{display:none}
.hdv-thumb{display:block;width:100%;margin:0 0 8px;padding:6px;border:2px solid transparent;border-radius:6px;background:transparent;cursor:pointer;text-align:center;font:inherit;color:inherit;box-sizing:border-box}
.hdv-thumb[aria-current="true"]{border-color:var(--hdv-thumb-active-border);background:var(--hdv-thumb-active-bg)}
.hdv-thumb-box{position:relative;margin:0 auto 4px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);overflow:hidden}
.hdv-thumb-label{font-size:12px;word-break:break-word}
.hdv-stage{position:relative;flex:1;min-width:0;overflow:auto;overscroll-behavior:contain}
.hdv-pages{position:relative;display:flex;flex-direction:column;min-width:100%;width:max-content;box-sizing:border-box;padding:16px 16px 0}
.hdv-paged .hdv-pages{min-height:100%;justify-content:center;padding-bottom:16px}
.hdv-slot{position:relative;flex:none;margin:0 auto 16px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.25);overflow:hidden}
.hdv-paged .hdv-slot{margin-bottom:0}
.hdv-slot[hidden]{display:none}
.hdv-host{position:absolute;left:0;top:0;transform-origin:0 0}
.hdv-error{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:16px;box-sizing:border-box;color:#b00020;font-size:13px;text-align:center;background:#fff}
.hdv-error button{height:32px;padding:0 14px;border:1px solid #d0d5dd;border-radius:6px;background:#fff;color:#222;font:inherit;cursor:pointer}
.hdv-error button:hover{background:#eef2f6}
.hdv-more{display:none;position:relative}
.hdv-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:20;min-width:210px;padding:6px;background:var(--hdv-toolbar-bg);border:1px solid var(--hdv-border);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.hdv-menu[hidden]{display:none}
.hdv-menu-item{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.hdv-menu-item:hover{background:var(--hdv-hover)}
.hdv-menu-item[aria-pressed="true"]{background:var(--hdv-pressed-bg);color:var(--hdv-pressed-fg)}
.hdv-menu-item svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.hdv-menu-sep{height:1px;margin:4px 0;background:var(--hdv-border)}
.hdv-menu-title{padding:6px 10px 2px;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--hdv-muted)}
.hdv-loading,.hdv-empty{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;box-sizing:border-box}
.hdv-spinner{width:40px;height:40px;border:4px solid var(--hdv-border);border-top-color:var(--hdv-thumb-active-border);border-radius:50%;animation:hdv-spin .8s linear infinite}
@keyframes hdv-spin{to{transform:rotate(360deg)}}
.hdv-loading-text{font-size:13px;color:var(--hdv-muted)}
.hdv-empty-icon{color:var(--hdv-muted)}
.hdv-empty-icon svg{width:72px;height:72px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.hdv-empty-title{font-size:18px;font-weight:600}
.hdv-empty-text{max-width:360px;line-height:1.5;color:var(--hdv-muted)}
.hdv-primary{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 18px;border:0;border-radius:6px;background:var(--hdv-thumb-active-border);color:#fff;font:inherit;cursor:pointer}
.hdv-primary:hover{filter:brightness(1.1)}
.hdv-primary svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-reduced-motion:reduce){.hdv-spinner{animation-duration:2s}}
.hdv-form{display:flex;gap:8px;width:100%;max-width:340px}
.hdv-input{flex:1;min-width:0;height:40px;padding:0 12px;border:1px solid var(--hdv-input-border);border-radius:6px;background:var(--hdv-input-bg);color:inherit;font:16px system-ui,sans-serif;box-sizing:border-box}
.hdv-input[aria-invalid="true"]{border-color:#d92d20}
.hdv-form-error{min-height:18px;font-size:13px;color:#d92d20}
.hdv-primary:disabled{opacity:.5;cursor:default;filter:none}
.hdv-link{padding:4px;border:0;background:none;color:var(--hdv-thumb-active-border);font:inherit;font-size:13px;text-decoration:underline;cursor:pointer}
.hdv-print-root{display:none}
@media print{
  @page{margin:12mm}
  body.hdv-printing{background:#fff !important}
  body.hdv-printing > *:not(.hdv-print-root){display:none !important}
  body.hdv-printing .hdv-print-root{display:block;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hdv-print-page{position:relative;overflow:hidden;margin:0 auto;background:#fff;break-after:page;page-break-after:always;break-inside:avoid}
  .hdv-print-page:last-child{break-after:auto;page-break-after:auto}
}
.hdv-links{display:flex;gap:16px;justify-content:center}
.hdv-stage{touch-action:pan-x pan-y}
.hdv-searchbar{position:absolute;top:8px;right:16px;z-index:15;display:flex;align-items:center;gap:6px;max-width:calc(100% - 32px);padding:6px 8px;background:var(--hdv-toolbar-bg);border:1px solid var(--hdv-border);border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.2);box-sizing:border-box}
.hdv-searchbar[hidden]{display:none}
.hdv-search-input{flex:1;min-width:0;width:220px;max-width:360px;height:32px;padding:0 10px;border:1px solid var(--hdv-input-border);border-radius:6px;background:var(--hdv-input-bg);color:inherit;font:inherit;box-sizing:border-box}
.hdv-search-count{font-size:13px;color:var(--hdv-muted);white-space:nowrap;min-width:64px}
::highlight(hdv-search){background-color:rgba(255,213,0,.5)}
::highlight(hdv-search-current){background-color:rgba(255,128,0,.7)}
.textLayer{position:absolute;inset:0;overflow:clip;line-height:1;text-align:initial;-webkit-text-size-adjust:none;forced-color-adjust:none;transform-origin:0 0;z-index:1}
.textLayer :is(span,br){color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0 0}
.textLayer span.markedContent{top:0;height:0}
.textLayer ::selection{background:rgba(37,99,235,.35)}

/* Touch screens: bigger targets; 16px input text stops iOS zooming in on focus */
@media (pointer:coarse){
  .hdv-btn{min-width:40px;height:40px}
  .hdv-btn svg{width:20px;height:20px}
  .hdv-page-input{width:56px;height:36px;font-size:16px}
  .hdv-search-input{height:36px;font-size:16px}
}

/* Narrow viewer (phone, tablet portrait, side panel). Keep 799 in sync with COMPACT_WIDTH. */
@container hdv (max-width:799px){
  .hdv-toolbar{padding-top:4px;padding-bottom:4px;gap:4px}
  .hdv-left,.hdv-right{flex:0 0 auto;min-width:0}
  .hdv-center{flex:1 1 auto;min-width:0;justify-content:center}
  .hdv-center .hdv-group{margin:0 2px}
  .hdv-root .hdv-wide-only{display:none}
  .hdv-more{display:block}
  .hdv-btn{min-width:36px;height:36px}
  .hdv-page-input{width:48px;height:32px}
  .hdv-sidebar{position:absolute;z-index:5;top:0;bottom:0;left:0;width:min(240px,80%);box-shadow:2px 0 12px rgba(0,0,0,.35)}
}
/* Very narrow: drop the "%" label so everything stays on one row */
@container hdv (max-width:419px){
  .hdv-zoom-label{display:none}
}
`;

export function injectStyles(): void {
  if (document.getElementById('hago-doc-viewer-styles')) return;
  const style = document.createElement('style');
  style.id = 'hago-doc-viewer-styles';
  style.textContent = CSS;
  document.head.appendChild(style);
}