<!-- Pastille / etiquette en majuscules — design system marathon. -->
<script lang="ts">
  type Variant = "default" | "accent" | "sage" | "gold" | "danger" | "ink";
  export let variant: Variant = "default";
  const styles: Record<Variant, string> = {
    default: "bg-cream-deep text-ink-soft",
    accent: "bg-accent/10 text-accent-deep",
    sage: "bg-sage/10 text-sage",
    gold: "bg-gold/15 text-[#8a6d10]",
    danger: "bg-danger/10 text-danger",
    ink: "bg-ink text-cream",
  };
</script>

<span
  class="inline-block text-[10px] uppercase tracking-[2px] font-semibold px-3 py-1.5 rounded-full {styles[variant]}"
>
  <slot />
</span>
