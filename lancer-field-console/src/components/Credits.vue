<script setup lang="ts">
import badge from '../assets/powered-by-lancer.svg';
</script>

<template>
  <details class="sheet-credits">
    <summary>Credits &amp; licenses</summary>
    <img :src="badge" alt="Powered by Lancer" width="164" height="72">
    <p>Lancer Field Console is not an official Lancer product; it is a third party work, and is not affiliated with Massif Press. Lancer Field Console is published via the Lancer Third Party License.</p>
    <p>Lancer is copyright Massif Press. Thank you to Massif Press for the Lancer setting and system.</p>
    <p>COMP/CON by Massif Press and contributors informed this sheet's import support and interface. This software is licensed under GPL-3.0; imported game content and the Powered by Lancer badge retain their own terms.</p>
    <p>Badge, action and condition rules use references from Massif Press's @massif/lancer-data, distributed here under GPL version 3. Source revisions and attribution are recorded in THIRD_PARTY.md.</p>
    <p>Builds include dependency notices in THIRD_PARTY_NOTICES.txt and licenses/. The source and license information are available in the Lancer Field Console directory of the Beacon community repository.</p>
  </details>
</template>

<style scoped>
.sheet-credits { padding: 12px 26px; border-top: 1px solid var(--line); font-size: 12px; line-height: 1.6; }
.sheet-credits img { display: block; margin: 16px 0; background: #fff; object-fit: contain; }
.sheet-credits p { max-width: 80ch; margin: 10px 0; }
</style>
