import { RendererRegistry } from './registry';
import { textRenderer } from './renderers/text-renderer';
import { imageRenderer } from './renderers/image-renderer';
import { pdfRenderer } from './renderers/pdf-renderer';
import { jsonRenderer } from './renderers/json-renderer';
import { tiffRenderer } from './renderers/tiff-renderer';
// import { zipRenderer } from './renderers/zip-renderer';
import { docxRenderer } from './renderers/docx-renderer';
import { xlsxRenderer } from './renderers/xlsx-renderer';

export const defaultRegistry = new RendererRegistry();

// General ones first...
defaultRegistry.register(textRenderer);   // text/*
defaultRegistry.register(imageRenderer);  // image/*
defaultRegistry.register(pdfRenderer);

// ...specific ones after, because the newest registration is checked first
defaultRegistry.register(jsonRenderer);   // must win over text/*
defaultRegistry.register(tiffRenderer);   // must win over image/*  (TIFF is also "image/...")
// defaultRegistry.register(zipRenderer);
defaultRegistry.register(docxRenderer);
defaultRegistry.register(xlsxRenderer);