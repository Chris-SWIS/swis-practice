import data from '../../lib/flashcards.json';
import Cards, { type Card } from './Cards';

export const metadata = { title: 'Flashcards · SWIS Tests' };

export default function Flashcards() {
  const articles: Card[] = data.articles.map((a) => ({
    id: a.id, front: `Article ${a.number}`, back: a.term, categories: a.categories, source: a.source }));
  const definitions: Card[] = data.definitions.map((d) => ({
    id: d.id, front: d.term, back: 'Say the definition out loud, then check it in NEC Article 100.', categories: d.categories, source: d.source }));
  return <Cards decks={{ articles, definitions }} />;
}
