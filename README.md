# Zenitude

Extension Chrome qui masque les spoilers d'Avengers: Doomsday et de Secret Wars sur tous les sites, avec vos propres mots-clés, et qui indique où regarder les Marvel en VOD dans les pays africains.

*English version below.*

## Ce qu'elle fait

- Elle floute tout bloc de page (paragraphe, titre, carte, vignette) qui contient un de vos mots-clés. Un clic sur le bloc l'affiche.
- Elle suit les pages qui chargent du contenu en continu, comme YouTube, X, Facebook ou Reddit.
- Sur un site de vidéo (YouTube, Dailymotion, Vimeo, Twitch, TikTok, Netflix, Prime Video, Disney+, Canal+, ou toute page qui contient une vidéo), quand elle détecte un spoiler, une fenêtre propose de flouter toute la page et met la vidéo en pause.
- La liste de mots-clés est à vous. Vous pouvez y mettre un autre film, une série ou un match.
- Vous pouvez la mettre en pause sur un site.
- L'onglet « Où regarder » montre, pour chacun des 54 pays africains, les offres légales que JustWatch recense pour Loki, Infinity War, Endgame, Shang-Chi, Thunderbolts*, Les 4 Fantastiques : Premiers pas et Doomsday.

L'extension n'envoie aucune donnée. Les réglages restent dans votre navigateur.

## Installation

1. Téléchargez ce dépôt (bouton « Code », puis « Download ZIP ») et décompressez-le.
2. Ouvrez `chrome://extensions` dans Chrome.
3. Activez le « Mode développeur ».
4. Cliquez sur « Charger l'extension non empaquetée » et choisissez le dossier.

## Limites

- Elle lit le texte de la page (titres, légendes, commentaires, texte alternatif des images). Elle ne lit pas ce qui est écrit dans une image ou dit dans une vidéo.
- Les données « Où regarder » sont un relevé de JustWatch à la date affichée dans l'extension. JustWatch ne couvre pas tous les pays et peut ignorer une offre locale. Pour les mettre à jour : `node tools/build-vod.mjs`.

---

## English

Chrome extension that hides Avengers: Doomsday and Secret Wars spoilers on every site, with your own keywords, and shows where to watch Marvel titles on VOD in African countries.

- It blurs any block of a page (paragraph, heading, card, thumbnail) that contains one of your keywords. Click a block to show it.
- It follows pages that keep loading content, such as YouTube, X, Facebook or Reddit.
- On a video site, or any page with a video, when it finds a spoiler, a small window offers to blur the whole page and pauses the video.
- The keyword list is yours, and a site can be paused.
- The "Where to watch" tab shows, for each of the 54 African countries, the legal offers JustWatch lists for seven Marvel titles.

No data leaves your browser.

To install it, download this repository, open `chrome://extensions`, turn on "Developer mode", click "Load unpacked" and pick the folder.

It reads the text of the page, not text inside an image or speech in a video. The "Where to watch" data is a JustWatch snapshot taken on the date shown in the extension. Refresh it with `node tools/build-vod.mjs`.
