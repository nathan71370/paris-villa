<!-- File de notifications ponctuelles (recave, all-in, erreurs). -->
<script lang="ts">
  import { toasts } from "../stores/game";
  import { fly } from "svelte/transition";
  import type { ToastPayload } from "$shared/types";

  const tone: Record<ToastPayload["type"], string> = {
    error: "bg-danger text-white",
    rebuy: "bg-sage text-white",
    allin: "bg-accent text-white",
    info: "bg-ink text-cream",
  };
</script>

<div class="fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none">
  {#each $toasts as t (t.id)}
    <div
      in:fly={{ y: -16, duration: 200 }}
      out:fly={{ y: -16, duration: 150 }}
      class="max-w-md w-full sm:w-auto text-sm font-medium px-4 py-3 rounded-card shadow-card-lg {tone[t.type] || tone.info}"
    >
      {t.message}
    </div>
  {/each}
</div>
