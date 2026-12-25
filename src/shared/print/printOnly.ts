// Impression d'une seule feuille quand plusieurs existent sur la page (fiche de palettisation + étiquettes SSCC,
// fiche de chargement + liste de colisage…). Chaque feuille est un enfant direct de <body> ; pendant l'impression,
// <html data-al-print="clé"> indique laquelle garder (les autres et la page sont masquées par printCss).
//
// Sans cet arbitrage, chaque feuille masquait toutes les autres : page blanche dès que deux feuilles coexistaient.
// Android : window.print() rend la main tout de suite ; la clé n'est retirée qu'à « afterprint ».

export type PrintKey = 'load' | 'pallets' | 'sscc' | 'packing' | 'waybill';

/** `title` : nom proposé pour le PDF (titre de la page pendant l'impression). */
export function printOnly(key: PrintKey, title = ''): void {
  const html = document.documentElement;
  const before = document.title;
  html.dataset.alPrint = key;
  if (title) document.title = title;
  const done = () => {
    if (title && document.title === title) document.title = before;
    if (html.dataset.alPrint === key) delete html.dataset.alPrint;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

/**
 * CSS d'impression d'une feuille. `pageDefault` : la feuille est aussi imprimée par Ctrl+P / le menu du navigateur
 * (fiches de chargement et de palettisation, une seule par page) ; sinon seulement via printOnly(key).
 */
export function printCss(key: PrintKey, rootClass: string, pageDefault = false): string {
  const when = pageDefault ? `html:not([data-al-print]) body>*:not(.${rootClass}),` : '';
  return `@media print{${when}html[data-al-print="${key}"] body>*:not(.${rootClass}){display:none!important}`
    + `html[data-al-print]:not([data-al-print="${key}"]) .${rootClass}{display:none!important}}`;
}
