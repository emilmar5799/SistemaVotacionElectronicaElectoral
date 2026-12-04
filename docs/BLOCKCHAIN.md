# Sistema electoral on-chain (Polygon Amoy)

## Modelo de privacidad

| Dato | On-chain | Off-chain (backend) |
|------|----------|---------------------|
| CI en texto plano | Nunca | Solo en JWT / Supabase |
| CI | `bytes32` hash (`keccak256(ci + salt)`) | `CI_HASH_SALT` en `.env` |
| Candidato elegido | Hash + payload AES-GCM | `VOTE_ENCRYPTION_KEY` descifra historial |
| Quién votó por quién | Visible solo tras descifrar en `GetVoteHistory` | Requiere clave de cifrado |

La blockchain es pública: el payload cifrado y los hashes son visibles para cualquiera. La CI real solo se recupera con `VOTE_ENCRYPTION_KEY` en el servidor autorizado.

## Despliegue en Polygon Amoy

1. Obtén MATIC de prueba: [Polygon faucet](https://faucet.polygon.technology/)
2. Configura en `.env` (raíz del repo):

```env
POLYGON_AMOY_RPC_URL=https://polygon-amoy-bor-rpc.publicnode.com
PRIVATE_KEY=tu_clave_sin_compartir
CONTRACT_ADDRESS=0xb25E6354E165fB6aF0ec3104A8825Ae970930513
VOTE_ENCRYPTION_KEY=<openssl rand -hex 32>
CI_HASH_SALT=bolivia-eleccion-2026-unico
JWT_SECRET=...
DATABASE_URL=...
```

3. Despliega:

```bash
cd contracts
npm run deploy:amoy
```

Copia `CONTRACT_ADDRESS` al `.env`.

4. Sincroniza ciudadanos mock al contrato:

```bash
cd backend
go run ./cmd/sync_citizens
```

## Flujo de voto

1. `Authenticate(ci, password)` → JWT
2. `CastVote(candidate_id)` con header `authorization: Bearer <token>`
3. Backend: cifra `{ci, candidate_id}`, envía `castVote(electionId, ciHash, candidateHash, encrypted)` a Polygon
4. Respuesta incluye `transaction_hash` real

## Historial de transacciones

`GetVoteHistory` devuelve por cada voto:

- `vote_id`, `transaction_hash` (desde evento `VoteRecorded`)
- `citizen_ci_masked`, `candidate_id` (descifrados)
- `citizen_ci_hash`, `candidate_id_hash`, `encrypted_payload_hex`
- `block_timestamp`, `recorded_by`

Explorador Amoy: `https://amoy.polygonscan.com/tx/<transaction_hash>`

## Registrar un ciudadano manualmente

`RegisterCitizenOnChain({ ci: "1234567" })` — solo hash de CI on-chain.
