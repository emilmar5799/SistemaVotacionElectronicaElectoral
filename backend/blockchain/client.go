package blockchain

import (
	"context"
	_ "embed"
	"errors"
	"fmt"
	"math/big"
	"os"
	"strings"
	"sync"

	"github.com/ethereum/go-ethereum/accounts/abi"
	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/accounts/abi/bind"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/crypto"
	"github.com/ethereum/go-ethereum/ethclient"
)

//go:embed election_abi.json
var electionABIJSON []byte

var (
	clientOnce sync.Once
	clientInst *Client
	clientErr  error
)

type Client struct {
	eth      *ethclient.Client
	contract common.Address
	abi      abi.ABI
	auth     *bind.TransactOpts
	chainID  *big.Int
	votesMu sync.Mutex
	votesCache []OnChainVote
}

type OnChainVote struct {
	ElectionID        uint64
	VoteID            uint64
	CitizenCiHash     string
	CandidateIDHash   string
	EncryptedPayload  []byte
	Timestamp         uint64
	RecordedBy        string
	TransactionHash   string
	DecryptedCI       string
	DecryptedCIMasked string
	CandidateID       string
}

func Init() error {
	clientOnce.Do(func() {
		clientInst, clientErr = newClient()
	})
	return clientErr
}

func Get() (*Client, error) {
	if clientInst == nil {
		if err := Init(); err != nil {
			return nil, err
		}
	}
	if clientInst == nil {
		return nil, errors.New("cliente blockchain no inicializado")
	}
	return clientInst, nil
}

func newClient() (*Client, error) {
	rpcURL := os.Getenv("POLYGON_AMOY_RPC_URL")
	if rpcURL == "" {
		rpcURL = "https://polygon-amoy-bor-rpc.publicnode.com"
	}

	contractAddr := os.Getenv("CONTRACT_ADDRESS")
	if contractAddr == "" {
		return nil, errors.New("CONTRACT_ADDRESS no configurada")
	}

	pkHex := strings.TrimPrefix(os.Getenv("PRIVATE_KEY"), "0x")
	if pkHex == "" {
		return nil, errors.New("PRIVATE_KEY no configurada")
	}

	parsedABI, err := abi.JSON(strings.NewReader(string(electionABIJSON)))
	if err != nil {
		return nil, fmt.Errorf("parse ABI: %w", err)
	}

	eth, err := ethclient.Dial(rpcURL)
	if err != nil {
		return nil, fmt.Errorf("conectar RPC: %w", err)
	}

	chainID, err := eth.ChainID(context.Background())
	if err != nil {
		return nil, fmt.Errorf("chain id: %w", err)
	}

	privateKey, err := crypto.HexToECDSA(pkHex)
	if err != nil {
		return nil, fmt.Errorf("clave privada: %w", err)
	}

	auth, err := bind.NewKeyedTransactorWithChainID(privateKey, chainID)
	if err != nil {
		return nil, fmt.Errorf("transactor: %w", err)
	}

	auth.GasLimit = uint64(500000)

	return &Client{
		eth:      eth,
		contract: common.HexToAddress(contractAddr),
		abi:      parsedABI,
		auth:     auth,
		chainID:  chainID,
	}, nil
}

func (c *Client) RegisterCitizen(ctx context.Context, ci string) (string, error) {
	ciHash := HashCI(ci)
	return c.sendTx(ctx, "registerCitizen", ciHash)
}

// CastVote firma un voto on-chain ligado a la elección indicada. Un ciudadano
// puede votar una sola vez por elección (el contrato llavea hasVoted por electionId).
func (c *Client) CastVote(ctx context.Context, electionID uint64, ci, candidateID string, encrypted []byte) (txHash string, voteID uint64, found bool, err error) {
	ciHash := HashCI(ci)
	candidateHash := HashCandidateID(candidateID)
	receipt, txHash, err := c.sendTxReceipt(ctx, "castVote", new(big.Int).SetUint64(electionID), ciHash, candidateHash, encrypted)
	if err != nil {
		return txHash, 0, false, err
	}
	event := c.abi.Events["VoteRecorded"]
	for _, lg := range receipt.Logs {
		if lg.Address == c.contract && len(lg.Topics) >= 2 && lg.Topics[0] == event.ID {
			return txHash, new(big.Int).SetBytes(lg.Topics[1].Bytes()).Uint64(), true, nil
		}
	}
	return txHash, 0, false, nil
}

func (c *Client) sendTx(ctx context.Context, method string, args ...interface{}) (string, error) {
	_, hash, err := c.sendTxReceipt(ctx, method, args...)
	return hash, err
}

func (c *Client) sendTxReceipt(ctx context.Context, method string, args ...interface{}) (*types.Receipt, string, error) {
	data, err := c.abi.Pack(method, args...)
	if err != nil {
		return nil, "", err
	}

	nonce, err := c.eth.PendingNonceAt(ctx, c.auth.From)
	if err != nil {
		return nil, "", err
	}

	gasPrice, err := c.eth.SuggestGasPrice(ctx)
	if err != nil {
		return nil, "", err
	}

	gasLimit, err := c.eth.EstimateGas(ctx, ethereum.CallMsg{
		From: c.auth.From,
		To:   &c.contract,
		Data: data,
	})
	if err != nil {
		return nil, "", fmt.Errorf("estimar gas: %w", err)
	}
	if gasLimit > c.auth.GasLimit {
		gasLimit = c.auth.GasLimit
	}

	tx := types.NewTransaction(nonce, c.contract, big.NewInt(0), gasLimit, gasPrice, data)
	signed, err := c.auth.Signer(c.auth.From, tx)
	if err != nil {
		return nil, "", err
	}

	if err := c.eth.SendTransaction(ctx, signed); err != nil {
		return nil, "", err
	}

	receipt, err := bind.WaitMined(ctx, c.eth, signed)
	if err != nil {
		return nil, signed.Hash().Hex(), fmt.Errorf("tx enviada %s pero sin confirmar: %w", signed.Hash().Hex(), err)
	}
	if receipt.Status != types.ReceiptStatusSuccessful {
		return receipt, signed.Hash().Hex(), errors.New("transaccion revertida on-chain")
	}

	return receipt, signed.Hash().Hex(), nil
}

func (c *Client) GetVotesCount(ctx context.Context) (uint64, error) {
	var out []interface{}
	err := c.call(ctx, &out, "getVotesCount")
	if err != nil {
		return 0, err
	}
	if len(out) != 1 {
		return 0, errors.New("respuesta getVotesCount invalida")
	}
	return out[0].(*big.Int).Uint64(), nil
}

// GetCandidateVoteCount devuelve los votos de un candidato dentro de una elección
// (el contrato llavea los conteos por electionId).
func (c *Client) GetCandidateVoteCount(ctx context.Context, electionID uint64, candidateID string) (uint64, error) {
	hash := HashCandidateID(candidateID)
	var out []interface{}
	err := c.call(ctx, &out, "getCandidateVoteCount", new(big.Int).SetUint64(electionID), hash)
	if err != nil {
		return 0, err
	}
	if len(out) != 1 {
		return 0, errors.New("respuesta getCandidateVoteCount invalida")
	}
	return out[0].(*big.Int).Uint64(), nil
}

func (c *Client) IsCitizenRegistered(ctx context.Context, ci string) (bool, error) {
	hash := HashCI(ci)
	var out []interface{}
	err := c.call(ctx, &out, "isCitizenRegistered", hash)
	if err != nil {
		return false, err
	}
	return out[0].(bool), nil
}

func (c *Client) FetchAllVotes(ctx context.Context) ([]OnChainVote, error) {
	count, err := c.GetVotesCount(ctx)
	if err != nil {
		return nil, err
	}

	c.votesMu.Lock()
	defer c.votesMu.Unlock()
	// El contrato es append-only. Consultar únicamente los registros nuevos.
	for i := uint64(len(c.votesCache)); i < count; i++ {
		v, err := c.getVote(ctx, i)
		if err != nil {
			return nil, err
		}
		v.VoteID = i
		c.votesCache = append(c.votesCache, v)
	}
	return append([]OnChainVote(nil), c.votesCache...), nil
}

func (c *Client) getVote(ctx context.Context, voteID uint64) (OnChainVote, error) {
	var out []interface{}
	err := c.call(ctx, &out, "getVote", big.NewInt(int64(voteID)))
	if err != nil {
		return OnChainVote{}, err
	}
	if len(out) != 6 {
		return OnChainVote{}, errors.New("getVote: formato inesperado")
	}

	electionID := out[0].(*big.Int).Uint64()
	ciBytes := out[1].([32]byte)
	candidateBytes := out[2].([32]byte)
	payload := out[3].([]byte)
	ts := out[4].(*big.Int)
	recordedBy := out[5].(common.Address)

	return OnChainVote{
		ElectionID:       electionID,
		CitizenCiHash:    common.BytesToHash(ciBytes[:]).Hex(),
		CandidateIDHash:  common.BytesToHash(candidateBytes[:]).Hex(),
		EncryptedPayload: payload,
		Timestamp:        ts.Uint64(),
		RecordedBy:       recordedBy.Hex(),
	}, nil
}

func (c *Client) call(ctx context.Context, out *[]interface{}, method string, args ...interface{}) error {
	data, err := c.abi.Pack(method, args...)
	if err != nil {
		return err
	}

	result, err := c.eth.CallContract(ctx, ethereum.CallMsg{
		To:   &c.contract,
		Data: data,
	}, nil)
	if err != nil {
		return err
	}

	*out, err = c.abi.Unpack(method, result)
	return err
}

// AdminAddress devuelve la wallet que firma transacciones.
func (c *Client) AdminAddress() common.Address {
	return c.auth.From
}
