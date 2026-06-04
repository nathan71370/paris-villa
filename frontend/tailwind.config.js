// Design system "marathon" : on reprend a l'identique les tokens du projet
// marathon-plan (couleurs creme/encre, accent orange, sage, typo, rayons,
// ombres) pour garder une coherence visuelle.
export default {
  content: ["./src/**/*.{html,js,svelte}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["'Instrument Serif'", "Georgia", "serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      colors: {
        cream: "#f7f5f0",
        "cream-deep": "#efeae0",
        ink: "#1a1614",
        "ink-soft": "#4a4340",
        "ink-mute": "#8a8076",
        accent: "#d85b3d",
        "accent-deep": "#b84527",
        sage: "#6b8e65",
        line: "#e5ddd0",
        // Ajouts specifiques paris-villa, dans la meme famille chromatique
        gold: "#c9a227",
        danger: "#b23a48",
      },
      boxShadow: {
        card: "0 1px 2px rgba(26,22,20,0.04), 0 4px 16px rgba(26,22,20,0.05)",
        "card-lg": "0 2px 4px rgba(26,22,20,0.05), 0 12px 32px rgba(26,22,20,0.08)",
      },
      borderRadius: { card: "16px", "card-lg": "22px" },
    },
  },
  plugins: [],
};
