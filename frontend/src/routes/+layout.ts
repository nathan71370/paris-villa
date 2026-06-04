// App temps reel cote client : pas besoin de rendu serveur (et le socket vit
// dans le navigateur). On desactive le SSR pour eviter toute execution serveur
// du code client.
export const ssr = false;
export const prerender = false;
