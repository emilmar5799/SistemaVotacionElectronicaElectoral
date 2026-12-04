package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
)

// VotePayload es lo que se cifra antes de subirlo al contrato.
type VotePayload struct {
	CI          string `json:"ci"`
	CandidateID string `json:"candidate_id"`
}

func encryptionKey() ([]byte, error) {
	raw := os.Getenv("VOTE_ENCRYPTION_KEY")
	if raw == "" {
		return nil, errors.New("VOTE_ENCRYPTION_KEY no configurada")
	}

	if key, err := hex.DecodeString(raw); err == nil && len(key) == 32 {
		return key, nil
	}
	if key, err := base64.StdEncoding.DecodeString(raw); err == nil && len(key) == 32 {
		return key, nil
	}
	return nil, fmt.Errorf("VOTE_ENCRYPTION_KEY debe ser 32 bytes (hex o base64)")
}

// EncryptVotePayload cifra CI + candidato con AES-256-GCM.
func EncryptVotePayload(ci, candidateID string) ([]byte, error) {
	key, err := encryptionKey()
	if err != nil {
		return nil, err
	}

	plain, err := json.Marshal(VotePayload{CI: ci, CandidateID: candidateID})
	if err != nil {
		return nil, err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return nil, err
	}

	return gcm.Seal(nonce, nonce, plain, nil), nil
}

// DecryptVotePayload descifra un registro almacenado on-chain (solo backend autorizado).
func DecryptVotePayload(ciphertext []byte) (*VotePayload, error) {
	key, err := encryptionKey()
	if err != nil {
		return nil, err
	}

	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}

	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return nil, err
	}

	nonceSize := gcm.NonceSize()
	if len(ciphertext) < nonceSize {
		return nil, errors.New("ciphertext demasiado corto")
	}

	nonce, enc := ciphertext[:nonceSize], ciphertext[nonceSize:]
	plain, err := gcm.Open(nil, nonce, enc, nil)
	if err != nil {
		return nil, err
	}

	var payload VotePayload
	if err := json.Unmarshal(plain, &payload); err != nil {
		return nil, err
	}
	return &payload, nil
}

// MaskCI oculta parte del carnet para respuestas API (ej. 12****7).
func MaskCI(ci string) string {
	if len(ci) <= 4 {
		return "****"
	}
	return ci[:2] + "****" + ci[len(ci)-1:]
}
