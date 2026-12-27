import project from '../../projekt.json';

/** Adresse des Projekts, steht an einer einzigen Stelle: `projekt.json`. Leer, solange es keine gibt. */
export const repository = project.repository.replace(/\/+$/, '');
/** Formular zum Melden. Es wird nichts aus Home Assistant angehängt, nur die Vorlage gewählt. */
export const issueUrl = (template: 'geraet' | 'fehler' | 'sprache', home = repository) => (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(home) ? `${home}/issues/new?template=${template}.yml` : home);
