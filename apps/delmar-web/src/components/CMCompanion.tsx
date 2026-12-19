'use client';
import { useEffect, useRef, useState } from 'react';
import { answerQuestion, type CompanionTopic, type CompanionAnswer } from '@/lib/cm-companion';

type Props = { storeName: string; avatar?: string; topics: CompanionTopic[] };

export function CMCompanion({ storeName, avatar, topics }: Props) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<CompanionAnswer | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;
    const synth = window.speechSynthesis;
    const check = () => setVoiceAvailable(synth.getVoices().some(v => v.lang.toLowerCase() === 'pt-pt' && v.localService));
    check();
    synth.addEventListener('voiceschanged', check);
    return () => { synth.removeEventListener('voiceschanged', check); synth.cancel(); };
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  function stopVoice() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }
  function close() { stopVoice(); setOpen(false); trigger.current?.focus(); }
  function ask(value: string) {
    if (!value.trim()) return;
    stopVoice();
    setAnswer(answerQuestion(value.slice(0, 250), topics));
    setQuestion('');
  }
  function speak() {
    if (!voiceAvailable || !answer) return;
    if (speaking) { stopVoice(); return; }
    const utterance = new SpeechSynthesisUtterance(answer.text);
    utterance.lang = 'pt-PT';
    const voice = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase() === 'pt-pt' && v.localService);
    if (!voice) return;
    utterance.voice = voice;
    utterance.onend = utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }
  return (
    <aside className="fixed bottom-5 right-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-3" aria-label="Assistente digital">
      {open && <section id="cm-companion-panel" role="region" aria-label={'Assistente digital de ' + storeName}
        onKeyDown={e => { if (e.key === 'Escape') close(); }}
        className="flex max-h-[65dvh] w-[22rem] max-w-full flex-col overflow-auto rounded-3xl border border-stone-200 bg-white p-4 text-stone-900 shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-stone-200 pb-3">
          <div><h2 className="font-bold">{storeName}</h2><p className="text-xs text-stone-600">Assistente digital · piloto de orientação</p></div>
          <button type="button" onClick={close} className="rounded-full px-3 py-1 text-xl" aria-label="Fechar assistente">×</button>
        </header>
        <div className="my-3 rounded-xl bg-stone-100 p-3 text-sm" aria-live="polite">
          {answer?.text ?? 'Olá! Posso ajudar a encontrar produtos, folhetos e informações da loja. Sou um assistente digital, não uma pessoa.'}
          {answer && <div className="mt-3 flex flex-wrap gap-2">{answer.links.map(link => <a key={link.href} href={link.href} className="rounded-lg bg-white px-3 py-2 font-semibold text-red-800 underline">{link.label}</a>)}</div>}
        </div>
        {!answer && <div className="mb-3 flex flex-wrap gap-2">{topics.map(topic => <button key={topic.href} type="button" onClick={() => ask(topic.terms[0])} className="rounded-lg border border-stone-300 px-3 py-2 text-sm">{topic.label}</button>)}</div>}
        <form onSubmit={e => { e.preventDefault(); ask(question); }} className="flex gap-2">
          <input ref={input} value={question} onChange={e => setQuestion(e.target.value)} maxLength={250} aria-label="A sua pergunta" placeholder="O que procura?" className="min-w-0 flex-1 rounded-xl border border-stone-400 px-3 py-2 text-base" />
          <button type="submit" disabled={!question.trim()} className="rounded-xl bg-red-800 px-3 text-sm font-bold text-white disabled:opacity-50">Enviar</button>
        </form>
        {answer && voiceAvailable && <button type="button" onClick={speak} className="mt-3 text-left text-sm font-semibold text-red-800 underline">{speaking ? 'Parar leitura' : 'Ouvir resposta (voz local, se disponível)'}</button>}
        <p className="mt-3 text-xs text-stone-500">Não confirma stock, preços ou encomendas. As perguntas não são enviadas a um serviço externo por este piloto.</p>
      </section>}
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? 'cm-companion-panel' : undefined} onClick={() => open ? close() : setOpen(true)} className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-red-800 text-white shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-800" aria-label={open ? 'Fechar assistente digital' : 'Abrir assistente digital'}>
        {avatar && !imageFailed ? <img src={avatar} alt="" className="h-full w-full object-cover" onError={() => setImageFailed(true)} /> : <span aria-hidden="true" className="text-xl font-bold">CM</span>}
      </button>
    </aside>
  );
}
