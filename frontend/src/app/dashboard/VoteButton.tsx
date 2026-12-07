"use client";

import { useState, useTransition } from "react";
import { submitVote } from "./actions";
import { useRouter } from "next/navigation";
import Modal from "./Modal";
import { friendlyVoteMessage } from "./vote-messages";

type Feedback = {
  type: "success" | "error";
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
          type: "success",
          title: "Certificado Digital de Sufragio",
          message: friendlyVoteMessage(res.message),
          transactionHash: res.transactionHash,
        });
      } else {
        setFeedback({
          type: "error",
          title: "No se pudo registrar el sufragio",
          message: friendlyVoteMessage(res.message),
        });
      }
    });
  };

  const close = () => setFeedback(null);
  const closeAndSeeResults = () => {
    setFeedback(null);
    router.push(`/results/${electionId}`);
  };

  return (
    <>
      <button
        onClick={handleVote}
        disabled={disabled || isPending}
        className={`w-full py-3 px-4 rounded-xl font-semibold transition-all text-sm cursor-pointer ${
          disabled
            ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed"
            : isPending
            ? "opacity-70 cursor-wait bg-brand text-white"
            : "bg-brand hover:bg-brand-hover text-white shadow-xs hover:shadow-md"
        }`}
      >
        {isPending
          ? "Firmando transacción en Polygon..."
          : disabled
          ? "Sufragio no disponible"
          : " ✓ Marcar y Emitir Voto"}
      </button>

      {feedback && (
        <Modal
          onClose={close}
          tone={feedback.type}
          title={feedback.title}
          actions={
            feedback.type === "success" ? (
              <button
                onClick={closeAndSeeResults}
                className="px-5 py-2.5 rounded-xl font-semibold text-sm bg-brand hover:bg-brand-hover text-white transition-colors cursor-pointer"
              >
                Consultar Cómputo en Vivo →
              </button>
            ) : (
              <button
                onClick={close}
                className="px-4 py-2 rounded-xl font-semibold text-sm border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Entendido
              </button>
            )
          }
        >
          <span>{feedback.message}</span>
          {feedback.type === "success" && feedback.transactionHash && (
            <span className="block mt-4 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-xs">
              <strong className="block text-zinc-700 dark:text-zinc-200 mb-1">
                Comprobante On-Chain (Polygon Amoy):
              </strong>
              <a
                href={`https://amoy.polygonscan.com/tx/${feedback.transactionHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-brand dark:text-blue-400 underline break-all"
              >
                {feedback.transactionHash} ↗
              </a>
            </span>
          )}
        </Modal>
      )}
    </>
  );
}
