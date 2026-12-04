export function friendlyVoteMessage(raw: string): string {
  const r = raw.toLowerCase();

  if (r.includes('ya emitió su voto') || r.includes('ya voto')) {
    return 'Ya registraste tu voto en esta elección.';
  }
  if (r.includes('no está activa') || r.includes('ha finalizado') || r.includes('no está abierta')) {
    return 'La votación ya está cerrada.';
  }
  if (r.includes('aún no ha comenzado') || r.includes('no ha comenzado')) {
    return 'La votación aún no ha comenzado.';
  }
  if (r.includes('no autorizado') || r.includes('no autenticado')) {
    return 'Tu sesión no es válida. Vuelve a ingresar.';
  }
  if (r.includes('participa en esta elección') || r.includes('candidato')) {
    return 'Ese candidato no participa en esta elección.';
  }
  if (r.includes('voto registrado') || r.includes('voto emitido')) {
    return 'Tu voto fue registrado correctamente.';
  }
  if (
    r.includes('blockchain') ||
    r.includes('on-chain') ||
    r.includes('transaccion') ||
    r.includes('rpc') ||
    r.includes('cadena')
  ) {
    return 'No pudimos registrar tu voto. Intenta de nuevo en unos minutos.';
  }

  return 'No pudimos emitir tu voto. Intenta nuevamente.';
}