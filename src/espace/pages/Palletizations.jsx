import { useCallback } from 'react';
import { useEspace } from '../useEspace';
import { pagePalletizations, statusCounts, SOURCE } from '../data';

const STATUSES = ['new', 'in_progress', 'validated', 'sent', 'partially_loaded', 'loaded'];
import DocList from '../DocList';
import { DocChip } from '../ui';
import { t as tr, N_, numLocale } from '../../shared/i18n/core';
import { fmtWeight } from '../../shared/units/units';

export default function Palletizations() {
  const { org } = useEspace();
  const fetchPage = useCallback((o) => pagePalletizations(org.id, o), [org.id]);
  const fetchCounts = useCallback(() => statusCounts('palletizations', org.id, STATUSES), [org.id]);
  return (
    <DocList title={tr('Palettisations')} subtitle={tr('Articles et colis conditionnés → palettes complètes et mixtes, puis « Charger le camion »')} docTitle={tr('Palettisations')}
      newLabel={tr('Nouvelle palettisation')} newPath="/app/palettisations/nouveau" basePath="/app/palettisations" fetchPage={fetchPage} fetchCounts={fetchCounts}
      columns={[
        { h: N_('Origine'), cell: (r) => SOURCE[r.source] ?? r.source },
        { h: N_('Palettes'), cell: (r) => r.result?.summary?.pallets ?? '—' },
        { h: N_('Poids'), cell: (r) => (r.result?.summary ? fmtWeight(r.result.summary.weight) : '—') },
        { h: N_('Chargement'), cell: (r) => (r.shipments?.code ? <DocChip kind="shipment" to={`/app/chargements/${r.shipments.code}`} code={r.shipments.code} /> : '—') },
      ]} />
  );
}
