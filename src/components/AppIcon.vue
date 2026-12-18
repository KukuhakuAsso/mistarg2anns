<script setup>
// 统一图标集：全部为内联 SVG 线稿，不使用 emoji。
import { computed } from "vue";

const ICONS = {
    desktop: [
        "M3.5 3.5h7v7h-7z",
        "M13.5 3.5h7v7h-7z",
        "M3.5 13.5h7v7h-7z",
        "M13.5 13.5h7v7h-7z",
    ],
    folder: [
        "M3.5 7a2 2 0 0 1 2-2h3.2l2 2h6.8a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2z",
    ],
    board: ["M4 5.5h16v13H4z", "M15 5.5v13"],
    lock: ["M6.5 10.5h11v9h-11z", "M9.5 10.5V8a2.5 2.5 0 0 1 5 0v2.5"],
    doc: ["M6.5 3.5h7l4 4v13h-11z", "M13.5 3.5v4h4"],
    bookmark: ["M7 3.5h10v17l-5-4.2-5 4.2z"],
    check: ["M5 12.5l4.5 4.5L19 7"],
    close: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
    reset: ["M20 12a8 8 0 1 1-2.4-5.7", "M20.5 3.5V9H15"],
    sun: [
        "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
        "M12 2.5v2.2",
        "M12 19.3v2.2",
        "M2.5 12h2.2",
        "M19.3 12h2.2",
        "M5.2 5.2l1.6 1.6",
        "M17.2 17.2l1.6 1.6",
        "M18.8 5.2l-1.6 1.6",
        "M6.8 17.2l-1.6 1.6",
    ],
    moon: ["M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"],
    monitor: ["M3.5 5.5h17v10h-17z", "M9 19.5h6", "M12 15.5v4"],
    arrange: [
        "M4 5h5v5H4z",
        "M4 14h5v5H4z",
        "M13.5 5.5h6.5",
        "M13.5 12h6.5",
        "M13.5 18.5h6.5",
    ],
    trash: ["M5.5 7.5h13", "M9.5 7.5V5.5h5v2", "M7.5 7.5l1 12h7l1-12"],
    upload: [
        "M12 15.5V4.5",
        "M8 8.5L12 4.5l4 4",
        "M4.5 15.5v2a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2",
    ],
    back: ["M19 12H5", "M11 6l-6 6 6 6"],
    plus: ["M12 6v12", "M6 12h12"],
    user: [
        "M12 12a3.8 3.8 0 1 0-3.8-3.8A3.8 3.8 0 0 0 12 12z",
        "M5.5 19.5a6.5 6.5 0 0 1 13 0",
    ],
    chat: [
        "M5.5 6.5h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10l-4.5 3v-3H5.5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z",
    ],
    wrench: [
        "M14.5 6.5a4 4 0 0 0-5.6 5.5L4 17.2l2.8 2.8 4.8-5 1.6 1.6 5-5.1a4 4 0 0 0-3.7-5.9z",
        "M8.5 15.5l-3 3",
    ],
    minimize: ["M5 12h14"],
    maximize: ["M5.5 5.5h13v13h-13z"],
    restore: ["M8.5 8.5h10v10h-10z", "M5.5 15.5v-10h10"],
    users: [
        "M9 11.5a3.2 3.2 0 1 0 0-6.4a3.2 3.2 0 0 0 0 6.4z",
        "M3.5 19.5a5.5 5.5 0 0 1 11 0",
        "M16.5 5.6a2.9 2.9 0 0 1 0 5.7",
        "M17.5 14.5a4.6 4.6 0 0 1 3 4.5",
    ],
    flag: ["M6.5 21V4", "M6.5 5h11l-2.2 3.5L17.5 12h-11"],
    search: [
        "M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z",
        "M20 20l-4.2-4.2",
    ],
    clock: [
        "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z",
        "M12 7.5v5l3.2 2",
    ],
    hourglass: [
        "M7 4h10",
        "M7 20h10",
        "M8 4c0 3.8 4 4.5 4 8s-4 4.2-4 8",
        "M16 4c0 3.8-4 4.5-4 8s4 4.2 4 8",
    ],
    megaphone: [
        "M4 10v4h3l8 4V6l-8 4H4z",
        "M18 10.5a2.5 2.5 0 0 1 0 3",
    ],
    shield: [
        "M12 3.5l7 2.5v5c0 4.5-3.2 7.6-7 9.5c-3.8-1.9-7-5-7-9.5V6z",
        "M9 12l2.2 2.2L15 10.5",
    ],
    key: [
        "M14.5 9.5a4 4 0 1 0-4 4l-6.5 6.5v1.5h2.5v-2h2v-2h2l1.5-1.5",
    ],
    "chevron-left": ["M14.5 6l-6 6 6 6"],
    "chevron-right": ["M9.5 6l6 6-6 6"],
    alert: ["M12 4.5l8.5 15h-17z", "M12 10v4.2", "M12 16.6h.01"],
};

const props = defineProps({
    name: { type: String, required: true },
    size: { type: [Number, String], default: 18 },
});

const paths = computed(() => ICONS[props.name] ?? []);
</script>

<template>
    <svg
        class="app-icon"
        :width="size"
        :height="size"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        <path v-for="(d, index) in paths" :key="index" :d="d" />
    </svg>
</template>

<style scoped>
.app-icon {
    display: block;
    flex: none;
}
</style>
