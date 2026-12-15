import { describe, it, expect } from 'vitest';
import { installDomGuard } from './domGuard';

// Mini-DOM : removeChild / insertBefore lèvent une erreur comme le navigateur quand le nœud n'est pas un enfant.
class FakeNode {
  parentNode: FakeNode | null = null;
  childNodes: FakeNode[] = [];
  removeChild(c: FakeNode) {
    const i = this.childNodes.indexOf(c);
    if (i < 0) throw new Error('NotFoundError');
    this.childNodes.splice(i, 1); c.parentNode = null; return c;
  }
  insertBefore(n: FakeNode, ref: FakeNode | null) {
    n.parentNode?.removeChild(n);
    const i = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    if (i < 0) throw new Error('NotFoundError');
    this.childNodes.splice(i, 0, n); n.parentNode = this; return n;
  }
  appendChild(n: FakeNode) { return this.insertBefore(n, null); }
}
(globalThis as unknown as { Node: unknown }).Node = FakeNode;

describe('garde-fou DOM (traducteurs automatiques)', () => {
  it('retirer un nœud déjà déplacé ne plante plus ; insérer avant un nœud déplacé ajoute à la fin', () => {
    installDomGuard();
    const a = new FakeNode(); const b = new FakeNode(); const t = new FakeNode();
    a.appendChild(t);
    b.appendChild(t); // le traducteur a remplacé le texte
    expect(() => a.removeChild(t)).not.toThrow();
    expect(t.parentNode).toBe(b);
    const n = new FakeNode();
    expect(() => a.insertBefore(n, t)).not.toThrow();
    expect(n.parentNode).toBe(a);
    a.removeChild(n);
    expect(a.childNodes.length).toBe(0);
  });
});
