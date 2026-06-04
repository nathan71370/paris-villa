<!-- Pastille d'initiales coloree de facon deterministe selon le pseudo. -->
<script lang="ts">
  export let name = "?";
  export let size = 40;
  export let dimmed = false;

  // Couleur stable derivee du nom (dans la palette marathon).
  const palette = ["#d85b3d", "#6b8e65", "#c9a227", "#b23a48", "#4a4340", "#b84527"];
  $: hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  $: color = palette[hash % palette.length];
  $: initials = name.trim().slice(0, 2).toUpperCase();
</script>

<span
  class="inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 {dimmed ? 'opacity-40' : ''}"
  style="width:{size}px;height:{size}px;background:{color};font-size:{size * 0.38}px"
>
  {initials}
</span>
