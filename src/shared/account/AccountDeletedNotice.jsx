// Message affiché une fois sur le site après la suppression du compte (drapeau posé par l'espace).
import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

const FLAG = 'al.account_deleted'; // même clé que src/espace/AccountPrivacy.jsx

export default function AccountDeletedNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { if (sessionStorage.getItem(FLAG)) { sessionStorage.removeItem(FLAG); setShow(true); } } catch { /* stockage indisponible */ }
  }, []);
  if (!show) return null;
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en';
  return (
    <div role="status" className="fixed bottom-4 left-4 right-4 sm:left-auto sm:w-96 z-50 rounded-lg border border-emerald-200 bg-white shadow-lg px-4 py-3 flex items-start gap-2 text-sm text-slate-700">
      <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
      <span className="flex-1">{en ? 'Your account has been deleted, along with your personal data.' : 'Votre compte a été supprimé, ainsi que vos données personnelles.'}</span>
      <button type="button" onClick={() => setShow(false)} aria-label={en ? 'Close' : 'Fermer'} className="text-slate-400 hover:text-slate-700"><X size={15} /></button>
    </div>
  );
}
