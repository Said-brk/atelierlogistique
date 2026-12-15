// Garde-fou contre les traducteurs automatiques (Google Traduction de Chrome, Edge) et certaines extensions :
// ils remplacent les nœuds texte de la page. React, qui croit encore les tenir, plante ensuite en les retirant
// (« Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node ») et l'écran
// devient blanc. Correctif connu (facebook/react#11538) : ignorer ces deux opérations quand le nœud a déjà
// changé de parent, au lieu de lever une erreur. Sans effet sur une page que personne n'a modifiée.

let installed = false;

export function installDomGuard(): void {
  if (installed || typeof Node === 'undefined' || !Node.prototype) return;
  installed = true;
  const proto = Node.prototype as Node & Record<string, unknown>;
  const removeChild = proto.removeChild;
  proto.removeChild = function guardedRemoveChild<T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child;
    return removeChild.call(this, child) as T;
  } as typeof proto.removeChild;
  const insertBefore = proto.insertBefore;
  proto.insertBefore = function guardedInsertBefore<T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (ref && ref.parentNode !== this) return insertBefore.call(this, node, null) as T;
    return insertBefore.call(this, node, ref) as T;
  } as typeof proto.insertBefore;
}
