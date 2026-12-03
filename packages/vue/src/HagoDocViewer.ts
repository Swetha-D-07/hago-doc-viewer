import { defineComponent, h, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { HagoDocViewer as CoreViewer, type DocSource, type ThemeMode } from '@hago-doc-viewer/core';

export default defineComponent({
    name: 'HagoDocViewer',
    props: {
        src: { type: [String, Object] as PropType<DocSource>, required: true },
        mimeType: String,
        fileName: String,
        height: String,
        theme: String as PropType<ThemeMode>,
        maxFileSize: Number,
        textEncoding: String,
    },
    emits: ['loaded', 'error', 'pageChange', 'themeChange'],
    setup(props, { emit }) {
        const host = ref<HTMLElement | null>(null);
        let viewer: CoreViewer | undefined;

        const current = () => ({
            src: props.src,
            mimeType: props.mimeType,
            fileName: props.fileName,
            height: props.height,
            theme: props.theme,
            maxFileSize: props.maxFileSize,
            textEncoding: props.textEncoding,
        });

        onMounted(() => {
            viewer = new CoreViewer(host.value!, current());
            viewer.on('loaded', (e) => emit('loaded', e));
            viewer.on('error', (e) => emit('error', e));
            viewer.on('pageChange', (e) => emit('pageChange', e));
            viewer.on('themeChange', (e) => emit('themeChange', e));
        });

        watch(() => [props.src, props.mimeType, props.fileName, props.height, props.theme, props.maxFileSize, props.textEncoding], () => {
            viewer?.update(current());
        });

        onBeforeUnmount(() => viewer?.destroy());

        return () => h('div', { ref: host, style: 'width:100%;height:100%' });
    },
});