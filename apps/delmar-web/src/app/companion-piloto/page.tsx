import { DelmarCompanion } from '@/components/DelmarCompanion';
export const metadata = { title: 'Assistente digital · piloto', robots: { index: false, follow: false } };
export default function CompanionPilotPage() {
  return <section className="mx-auto max-w-3xl px-6 py-16"><h1 className="text-3xl font-bold">Assistente digital Delmar</h1><p className="mt-4 text-stone-600">Experimente a orientação do catálogo e dos contactos. Abra a bolha no canto inferior direito.</p>{process.env.NEXT_PUBLIC_CM_COMPANION_ENABLED !== 'true' && <DelmarCompanion />}</section>;
}
