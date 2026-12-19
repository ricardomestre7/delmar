export type CompanionTopic = { label: string; href: string; answer: string; terms: string[] };
export type CompanionAnswer = { text: string; links: { label: string; href: string }[] };
export function normalise(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
export function answerQuestion(question: string, topics: CompanionTopic[]): CompanionAnswer {
  const words = new Set(normalise(question).split(/[^a-z0-9]+/).filter(Boolean));
  const matches = topics.filter(topic => topic.terms.some(term => normalise(term).split(/\s+/).every(word => words.has(word))));
  if (matches.length === 0) return { text: 'Ainda não consigo responder a essa pergunta. Consulte uma destas áreas ou contacte a loja para confirmar.', links: topics.map(({label, href}) => ({label, href})) };
  return { text: matches.map(topic => topic.answer).join(' '), links: matches.map(({label, href}) => ({label, href})) };
}
