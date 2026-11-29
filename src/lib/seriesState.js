// État d'une série de la bibliothèque, partagé par l'Accueil, le calendrier et le Profil.

// Au moins un épisode coché
export const hasCheckedEpisodes = (s, watchedEpisodes = {}) => Object.values(watchedEpisodes[s.tmdbId] || {}).some(Boolean);

// « En cours » : épisodes cochés, ni vue en entier, ni abandonnée
export const isInProgress = (s, watchedEpisodes = {}) => hasCheckedEpisodes(s, watchedEpisodes) && !s.watched && !s.dropped;

export const droppedSeries = (library = []) => library.filter(s => s.dropped);

// Nombre d'épisodes cochés (pour savoir si on vient d'en cocher un nouveau)
export const checkedCount = (eps = {}) => Object.values(eps).filter(Boolean).length;
