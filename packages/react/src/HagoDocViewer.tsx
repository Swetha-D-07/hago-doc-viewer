import { useEffect, useRef } from 'react';
import {
  HagoDocViewer as CoreViewer,
  type HagoDocViewerOptions,
  type ViewerEvents,
} from '@hago-doc-viewer/core';

export interface HagoDocViewerProps extends HagoDocViewerOptions {
  onLoaded?: (e: ViewerEvents['loaded']) => void;
  onError?: (e: ViewerEvents['error']) => void;
  onPageChange?: (e: ViewerEvents['pageChange']) => void;
  onThemeChange?: (e: ViewerEvents['themeChange']) => void;
}

export function HagoDocViewer(props: HagoDocViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<CoreViewer | null>(null);
  const latest = useRef(props);
  latest.current = props; // always the newest listeners, so no stale values

  useEffect(() => {
    const viewer = new CoreViewer(hostRef.current!, props);
    viewer.on('loaded', (e) => latest.current.onLoaded?.(e));
    viewer.on('error', (e) => latest.current.onError?.(e));
    viewer.on('pageChange', (e) => latest.current.onPageChange?.(e));
    viewer.on('themeChange', (e) => latest.current.onThemeChange?.(e));
    viewerRef.current = viewer;
    return () => viewer.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    viewerRef.current?.update(props);
  }, [props.src, props.mimeType, props.fileName, props.height, props.theme, props.password, props.maxFileSize, props.textEncoding]);

  return <div ref={hostRef} style={{ width: '100%', height: '100%' }} />;
}