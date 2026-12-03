import type { ViewerEventName, ViewerEvents } from './types';

type Handler<K extends ViewerEventName> = (payload: ViewerEvents[K]) => void;

export class Emitter {
    private handlers = new Map<ViewerEventName, Set<Handler<any>>>();

    /** Start listening. Returns a function that stops listening. */
    on<K extends ViewerEventName>(name: K, handler: Handler<K>): () => void {
        let set = this.handlers.get(name);
        if (!set) this.handlers.set(name, (set = new Set()));
        set.add(handler);
        return () => set!.delete(handler);
    }

    emit<K extends ViewerEventName>(name: K, payload: ViewerEvents[K]): void {
        this.handlers.get(name)?.forEach((handler) => {
            try {
                handler(payload);
            } catch (e) {
                // the app's listener crashed: log it, but never break the viewer
                console.error(`[hago-doc-viewer] "${name}" listener threw:`, e);
            }
        });
    }

    clear(): void {
        this.handlers.clear();
    }
}