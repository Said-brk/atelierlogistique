import { describe, it, expect } from 'vitest';
import { checkInvoice, parseQuickLines } from './invoice';

const S = {
  a: { id: 'a', code: 'CH-0001', carrier_cost: 500, summary: { ldm: 6 }, carrier_quote: { basis: 'ldm' } },
  b: { id: 'b', code: 'CH-0002', carrier_cost: 300, summary: { ldm: 3 }, carrier_quote: { basis: 'ldm' } },
};

describe('contrôle d’une facture transporteur', () => {
  it('relevé mensuel conforme : transport + gazole face au théorique', () => {
    const r = checkInvoice({ shipments: S, totalHt: 810, lines: [
      { kind: 'transport', shipment_id: 'a', amount: 450, qty: 6 }, { kind: 'fuel', shipment_id: 'a', amount: 55 },
      { kind: 'transport', shipment_id: 'b', amount: 305 },
    ] });
    expect(r.rows.map((x) => x.flag)).toEqual(['ok', 'ok']);
    expect(r.total).toBe(810);
    expect(r.alerts[0].text).toMatch(/conforme/);
  });
  it('écarts : au-dessus de la grille, MPL gonflés, total faux, frais annexes, doublons', () => {
    const r = checkInvoice({ shipments: S, totalHt: 1000, elsewhere: { b: ['F-12'] }, uninvoiced: [{ code: 'CH-0003' }], lines: [
      { kind: 'transport', shipment_id: 'a', amount: 600, qty: 7 }, { kind: 'waiting', shipment_id: 'a', amount: 45 },
      { kind: 'transport', shipment_id: 'b', amount: 300 }, { kind: 'transport', shipment_id: 'b', amount: 300 },
    ] });
    const a = r.rows.find((x) => x.shipment_id === 'a')!;
    expect(a.flag).toBe('over'); expect(a.qtyOver).toBe(true); expect(a.extras).toBe(45); expect(a.billed).toBe(600);
    const txt = r.alerts.map((x) => x.text).join(' | ');
    expect(txt).toMatch(/CH-0002 déjà facturé sur la facture F-12/);
    expect(txt).toMatch(/facturé deux fois.*CH-0002/);
    expect(txt).toMatch(/≠ total annoncé/);
    expect(txt).toMatch(/frais annexes/);
    expect(txt).toMatch(/pas encore facturé.*CH-0003/);
  });
  it('collage simplifié sans en-tête, ou avec en-tête', () => {
    expect(parseQuickLines('CH-0001\t685,40\t6,8\nCH-0002;300').lines).toEqual([
      { ref: 'CH-0001', amount: 685.4, qty: 6.8, line: 1 }, { ref: 'CH-0002', amount: 300, qty: null, line: 2 }]);
    expect(parseQuickLines('Référence;Montant;MPL\nCH-0001;685,40;6,8').lines[0]).toMatchObject({ ref: 'CH-0001', amount: 685.4, qty: 6.8 });
    expect(parseQuickLines('n’importe quoi').errors.length).toBe(1);
  });
});
