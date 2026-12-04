'use client';

import { useState, useTransition } from 'react';
import { submitVote } from './actions';
import { useRouter } from 'next/navigation';
import Modal from './Modal';
import { friendlyVoteMessage } from './vote-messages';

type Feedback = {
  type: 'success' | 'error';
  title: string;
  message: string;
  transactionHash?: string;
} | null;

export default function VoteButton({
  electionId,
  candidateId,
  disabled = false,
}: {
  electionId: number;
  candidateId: string;
  disabled?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const router = useRouter();

  const handleVote = () => {
    if (disabled || isPending) return;
    startTransition(async () => {
      const res = await submitVote(electionId, candidateId);
      if (res.success) {
        setFeedback({
          type: 'success',
          title: 'Voto emitido',
          message: friendlyVoteMessage(res.message),
          transactionHash: res.transactionHash,
        });
      } else {
        setFeedback({
          type: 'error',
          title: 'No se pudo votar',
          message: friendlyVoteMessage(res.message),
        });
      }
    });
  };

  const close = () => setFeedback(null);
  const closeAndSeeResults = () => {
    setFeedback(null);
    router.push('/results');
  };

  return (
    <>
      <button
        onClick={handleVote}
        disabled={disabled || isPending}
        className={`w-full py-2 rounded font-medium transition-colors text-sm ${
          disabled
            ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-not-allowed'
            : isPending
            ? 'opacity-50 cursor-not-allowed bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900'
            : 'bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-brand-hover dark:hover:bg-zinc-200'
        }`}
      >
        {isPending ? 'Emitiendo voto...' : disabled ? 'Votación cerrada' : 'Emitir Voto'}
      </button>

      {feedback && (
        <Modal
          onClose={close}
          tone={feedback.type}
          title={feedback.title}
          actions={
            feedback.type === 'success' ? (
              <button
                onClick={closeAndSeeResults}
                className="px-4 py-2 rounded font-medium text-sm bg-brand dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-brand-hover dark:hover:bg-zinc-200 transition-colors"
              >
                Ver resultados
              </button>
            ) : (
              <button
                onClick={close}
                className="px-4 py-2 rounded font-medium text-sm border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Cerrar
              </button>
            )
          }
        >
          {feedback.message}
          {feedback.type === 'success' && feedback.transactionHash && (
            <>
              <br />
              <a
                href={`https://amoy.polygonscan.com/tx/${feedback.transactionHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand dark:text-blue-400 underline break-all"
              >
                Ver transacción en Polygonscan ↗
              </a>
            </>
          )}
        </Modal>
      )}
    </>
  );
}