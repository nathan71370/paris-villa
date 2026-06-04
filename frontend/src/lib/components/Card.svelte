<!-- Carte de base — design system marathon. -->
<script lang="ts">
  type Variant = "white" | "ink" | "cream";
  export let variant: Variant = "white";
  export let padded = true;
  const skins: Record<Variant, string> = {
    white: "bg-white",
    ink: "bg-ink text-cream",
    cream: "bg-cream-deep",
  };
</script>

<div class="rounded-card-lg shadow-card {padded ? 'p-5' : ''} {skins[variant]}">
  <slot />
</div>
