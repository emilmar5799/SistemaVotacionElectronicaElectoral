'use server';

import { castVote } from '@/lib/grpc-client';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

export async function submitVote(electionId: number, candidateId: string) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth-token')?.value;

    if (!token) {
      return { success: false, message: 'No autenticado' };
    }

    const res = await castVote(electionId, candidateId, token);

    // Si fue exitoso, ir a resultados o refrescar la página.
    if (res.success) {
      revalidatePath('/results');
      return {
        success: true,
        message: res.message,
        transactionHash: res.transaction_hash,
      };
    } else {
      return { success: false, message: res.message };
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al emitir voto';
    return { success: false, message: msg };
  }
}