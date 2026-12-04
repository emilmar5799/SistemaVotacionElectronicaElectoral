package blockchain

import (
	"context"
	"fmt"
	"math/big"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
)

// blockSearchMargin cubre varios bloques con el mismo timestamp alrededor del
// bloque estimado para un voto.
const blockSearchMargin = uint64(8)

// VoteTxHashes resuelve voteId -> hash de transacción (evento VoteRecorded).
// Para cada voto ubica su bloque por timestamp (búsqueda binaria) y busca el
// log en una ventana pequeña, evitando escaneos masivos: los RPC públicos
// limitan eth_getLogs a 10000 bloques por consulta.
func (c *Client) VoteTxHashes(ctx context.Context, votes []OnChainVote) (map[uint64]string, error) {
	out := make(map[uint64]string, len(votes))
	if len(votes) == 0 {
		return out, nil
	}

	event := c.abi.Events["VoteRecorded"]
	latest, err := c.eth.BlockNumber(ctx)
	if err != nil {
		return nil, fmt.Errorf("block number: %w", err)
	}

	for _, v := range votes {
		block, err := c.blockForTimestamp(ctx, v.Timestamp, latest)
		if err != nil {
			continue
		}

		from := uint64(0)
		if block > blockSearchMargin {
			from = block - blockSearchMargin
		}
		to := block + blockSearchMargin
		if to > latest {
			to = latest
		}

		logs, err := c.eth.FilterLogs(ctx, ethereum.FilterQuery{
			Addresses: []common.Address{c.contract},
			Topics: [][]common.Hash{
				{event.ID},
				{common.BigToHash(new(big.Int).SetUint64(v.VoteID))},
			},
			FromBlock: new(big.Int).SetUint64(from),
			ToBlock:   new(big.Int).SetUint64(to),
		})
		if err != nil {
			continue
		}
		for _, lg := range logs {
			if id, ok := voteIDFromLog(lg); ok && id == v.VoteID {
				out[v.VoteID] = lg.TxHash.Hex()
				break
			}
		}
	}

	return out, nil
}

// blockForTimestamp devuelve el mayor bloque cuyo timestamp es <= ts.
func (c *Client) blockForTimestamp(ctx context.Context, ts, latest uint64) (uint64, error) {
	lo, hi := uint64(0), latest
	for lo < hi {
		mid := lo + (hi-lo+1)/2
		header, err := c.eth.HeaderByNumber(ctx, new(big.Int).SetUint64(mid))
		if err != nil {
			return 0, err
		}
		if header.Time <= ts {
			lo = mid
		} else {
			hi = mid - 1
		}
	}
	return lo, nil
}

func voteIDFromLog(lg types.Log) (uint64, bool) {
	if len(lg.Topics) < 2 {
		return 0, false
	}
	return new(big.Int).SetBytes(lg.Topics[1].Bytes()).Uint64(), true
}
