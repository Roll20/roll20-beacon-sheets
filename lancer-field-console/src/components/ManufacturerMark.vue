<script setup lang="ts">
import { computed } from 'vue';
import gms from '../assets/manufacturers/GMS_logo.svg';
import ipsn from '../assets/manufacturers/IPS-N_logo.svg';
import ssc from '../assets/manufacturers/SSC_logo.svg';
import horus from '../assets/manufacturers/HORUS_logo.svg';
import ha from '../assets/manufacturers/HA_logo.svg';

const props = defineProps<{ manufacturer?: string }>();
const logos: Record<string, { name: string; url: string }> = {
  GMS: { name: 'GMS', url: gms },
  IPSN: { name: 'IPS-N', url: ipsn },
  SSC: { name: 'SSC', url: ssc },
  HORUS: { name: 'HORUS', url: horus },
  HA: { name: 'Harrison Armory', url: ha },
};
const aliases: Record<string, string> = {
  GENERALMASSIVESYSTEMS: 'GMS', INTERPLANETARYSHIPPINGNORTHSTAR: 'IPSN',
  SMITHSHIMANOCORPRO: 'SSC', HARRISONARMORY: 'HA',
};
const logo = computed(() => {
  const key = String(props.manufacturer || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return logos[aliases[key] || key];
});
</script>

<template>
  <img v-if="logo" class="manufacturer-mark" :src="logo.url" :alt="`${logo.name} logo`" :title="logo.name" width="48" height="48">
  <span v-else class="brand-mark" aria-hidden="true">//</span>
</template>

<style scoped>
.manufacturer-mark { display: block; width: 48px; height: 48px; flex: 0 0 48px; object-fit: contain; }
@media (max-width: 650px) { .manufacturer-mark { width: 40px; height: 40px; flex-basis: 40px; } }
</style>
