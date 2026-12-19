import test from 'node:test';
import assert from 'node:assert/strict';
import { answerQuestion, normalise } from '../apps/delmar-web/src/lib/cm-companion.ts';
const topics = [
  { label: 'Produtos', href: '/catalogo', answer: 'Consulte o catálogo.', terms: ['pao', 'produtos'] },
  { label: 'Horários', href: '/lojas', answer: 'Consulte os horários.', terms: ['horario'] }
];
test('normaliza acentos e caixa', () => assert.equal(normalise(' PÃO '), 'pao'));
test('encontra tópico sem inventar stock', () => assert.deepEqual(answerQuestion('Há pão?', topics), { text: 'Consulte o catálogo.', links: [{ label: 'Produtos', href: '/catalogo' }] }));
test('não associa palavras parciais', () => assert.equal(answerQuestion('papao', topics).links.length, 2));
test('combina tópicos', () => assert.equal(answerQuestion('pão e horário', topics).links.length, 2));
test('pergunta desconhecida recebe fallback', () => assert.match(answerQuestion('Quanto custa?', topics).text, /Ainda não consigo/));
