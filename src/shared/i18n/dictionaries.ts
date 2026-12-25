// Dictionnaires anglais, un fichier par module (chaque module garde ses textes à côté de lui).
import { registerDictionary } from './core';
import importEn from '../import/i18n.en';
import loadEn from '../../outils/optimiseur-chargement/i18n.en';
import palletEn from '../../outils/palettisation/i18n.en';
import accountEn from '../account/i18n.en';
import espaceEn from '../../espace/i18n.en';
import landingEn from '../../components/landing/i18n.en';
import freightEn from '../../outils/classe-fret/i18n.en';
import feedbackEn from '../../espace/feedback/i18n.en';
import ssccEn from '../../outils/etiquette-sscc/i18n.en';
import waybillEn from '../../espace/waybill/i18n.en';

registerDictionary('en', { ...importEn, ...loadEn, ...palletEn, ...accountEn, ...espaceEn, ...landingEn, ...freightEn, ...feedbackEn, ...ssccEn, ...waybillEn });
