import { describe, it, expect } from 'vitest';
import { cleanName, displayName, nameFields, NAME_MAX } from './displayName';

const user = (user_metadata: Record<string, unknown> = {}, email = 'said.barko@walyconseil.com') => ({ email, user_metadata });

describe('prénom et nom du compte', () => {
  it('prénom et nom saisis, séparés par un espace', () => {
    expect(displayName(user({ first_name: 'Saïd', last_name: 'Barko' }))).toBe('Saïd Barko');
    expect(displayName(user({ first_name: '  Jean  Pierre ', last_name: ' de la Tour ' }))).toBe('Jean Pierre de la Tour');
  });
  it('un seul des deux : pas d’espace en trop', () => {
    expect([displayName(user({ first_name: 'Saïd', last_name: '' })), displayName(user({ last_name: 'Barko' }))]).toEqual(['Saïd', 'Barko']);
  });
  it('rien de saisi : nom Google / Microsoft, sinon début de l’e-mail', () => {
    expect(displayName(user({ full_name: 'Said Barko' }))).toBe('Said Barko');
    expect(displayName(user({ name: 'Said B.' }))).toBe('Said B.');
    expect([displayName(user()), displayName({ email: 'contact@x.fr' }), displayName(null)]).toEqual(['Said', 'Contact', '']);
  });
  it('le nom saisi passe avant celui de Google, qui revient à chaque connexion', () => {
    expect(displayName(user({ first_name: 'Saïd', last_name: 'Barko', full_name: 'said contact' }))).toBe('Saïd Barko');
  });
  it('formulaire : valeurs enregistrées, sinon proposition', () => {
    expect(nameFields(user({ first_name: 'Saïd', last_name: '', full_name: 'X Y' }))).toEqual({ firstName: 'Saïd', lastName: '' });
    expect(nameFields(user({ full_name: 'Marie Le Goff' }))).toEqual({ firstName: 'Marie', lastName: 'Le Goff' });
    expect(nameFields(user({ given_name: 'Ana Maria', family_name: 'Silva', full_name: 'Ana Maria Silva' }))).toEqual({ firstName: 'Ana Maria', lastName: 'Silva' });
    expect(nameFields(user())).toEqual({ firstName: '', lastName: '' });
  });
  it('longueur limitée, valeurs inattendues ignorées', () => {
    expect([cleanName('a'.repeat(200)).length, cleanName(null), cleanName(42)]).toEqual([NAME_MAX, '', '']);
  });
});
