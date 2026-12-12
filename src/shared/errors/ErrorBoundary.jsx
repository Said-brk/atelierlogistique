// Filet de sécurité de l'interface : un écran qui plante affiche un message clair (recharger, revenir)
// au lieu d'une page blanche, et l'erreur est envoyée au suivi (report.ts).
// `resetKey` : quand il change (navigation), l'écran est réessayé. Bilingue sans dépendre des traductions
// (le plantage peut venir du fournisseur de langue lui-même).
import { Component } from 'react';
import { reportError } from './report';
import { isEnPath } from '../../seo/langPairs.js';

const TEXT = {
  fr: { title: 'Cet écran a rencontré une erreur', body: 'Rien n’est perdu : vos documents enregistrés sont intacts. Rechargez la page ; si le problème revient, écrivez-nous.', reload: 'Recharger la page', back: 'Retour à l’accueil' },
  en: { title: 'This screen ran into an error', body: 'Nothing is lost: your saved documents are safe. Reload the page; if it happens again, write to us.', reload: 'Reload the page', back: 'Back to home' },
};

export function ErrorFallback({ home = '/', full = false, lang }) {
  const l = lang ?? (typeof location !== 'undefined' && isEnPath(location.pathname) ? 'en' : 'fr');
  const t = TEXT[l] ?? TEXT.fr;
  return (
    <div role="alert" className={`flex items-center justify-center p-6 ${full ? 'min-h-screen bg-slate-50' : 'min-h-[60vh]'}`}>
      <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="font-bricolage font-bold text-xl text-slate-900">{t.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{t.body}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => location.reload()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">{t.reload}</button>
          <a href={home} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{t.back}</a>
        </div>
        <a href="mailto:contact@atelierlogistique.com" className="mt-4 inline-block text-xs text-slate-500 hover:text-slate-700">contact@atelierlogistique.com</a>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component {
  state = { error: null, key: undefined };

  static getDerivedStateFromError(error) { return { error }; }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.key) return { error: null, key: props.resetKey };
    return null;
  }

  componentDidCatch(error, info) {
    reportError(error, this.props.name ?? (info?.componentStack ?? '').trim().split('\n')[0]?.trim());
  }

  render() {
    if (this.state.error) return this.props.fallback ?? <ErrorFallback home={this.props.home} full={this.props.full} />;
    return this.props.children;
  }
}
