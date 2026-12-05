import { ref } from 'vue';

// Shared across cards: opening a badge dismisses the previously open tooltip.
export const activeRulesTooltip = ref<string | null>(null);
