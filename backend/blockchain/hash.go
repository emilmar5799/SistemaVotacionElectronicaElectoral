package blockchain

import (
	"os"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/crypto"
)

func ciHashSalt() string {
	salt := os.Getenv("CI_HASH_SALT")
	if salt == "" {
		salt = "bolivia-voting-default-salt"
	}
	return salt
}

// HashCI keccak256(ci + salt) — nunca sube la CI en claro al contrato.
func HashCI(ci string) [32]byte {
	data := []byte(ci + ciHashSalt())
	return crypto.Keccak256Hash(data)
}

// HashCandidateID keccak256 del id de candidato para conteo on-chain.
func HashCandidateID(candidateID string) [32]byte {
	return crypto.Keccak256Hash([]byte(candidateID))
}

func bytes32ToCommon(h [32]byte) common.Hash {
	return common.BytesToHash(h[:])
}
