package server

import (
	"context"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/bolivia-voting/backend/blockchain"
	votecrypto "github.com/bolivia-voting/backend/crypto"
	"github.com/bolivia-voting/backend/db"
	"github.com/bolivia-voting/backend/pb"
	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
	"golang.org/x/sync/errgroup"
	"golang.org/x/sync/singleflight"
)

type VotingServer struct {
	pb.UnimplementedVotingServiceServer
	chain          *blockchain.Client
	resultsMu      sync.Mutex
	resultsCache   map[int]cachedResults
	resultsFlights singleflight.Group
}

type cachedResults struct {
	results []*pb.Result
	expires  time.Time
}

func NewVotingServer() *VotingServer {
	s := &VotingServer{}
	if os.Getenv("CONTRACT_ADDRESS") != "" {
		if err := blockchain.Init(); err != nil {
			log.Printf("Blockchain deshabilitada: %v", err)
		} else {
			client, err := blockchain.Get()
			if err != nil {
				log.Printf("Blockchain deshabilitada: %v", err)
			} else {
				s.chain = client
				log.Printf("Blockchain conectada. Admin: %s", client.AdminAddress().Hex())
			}
		}
	}
	return s
}

func (s *VotingServer) Authenticate(ctx context.Context, req *pb.AuthRequest) (*pb.AuthResponse, error) {
	var storedPassword string
	var fullName string
	var roleName string

	err := db.Pool.QueryRow(ctx,
		`SELECT c.password_hash, c.full_name, r.name 
		 FROM mock_citizens c
		 JOIN role r ON c.role_id = r.id
		 WHERE c.ci = $1`, req.Ci,
	).Scan(&storedPassword, &fullName, &roleName)

	if err != nil {
		return &pb.AuthResponse{
			Success: false,
			Message: "Ciudadano no encontrado",
		}, nil
	}

	if req.Password != storedPassword {
		return &pb.AuthResponse{
			Success: false,
			Message: "Credenciales inválidas",
		}, nil
	}

	jwtSecret := os.Getenv("JWT_SECRET")
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"ci":   req.Ci,
		"name": fullName,
		"role": roleName,
		"exp":  time.Now().Add(1 * time.Hour).Unix(),
	})

	tokenString, err := token.SignedString([]byte(jwtSecret))
	if err != nil {
		return &pb.AuthResponse{
			Success: false,
			Message: "Error generando token",
		}, nil
	}

	return &pb.AuthResponse{
		Token:   tokenString,
		Success: true,
		Message: fmt.Sprintf("Bienvenido, %s", fullName),
	}, nil
}

func (s *VotingServer) GetElections(ctx context.Context, req *pb.Empty) (*pb.ElectionList, error) {
	rows, err := db.Pool.Query(ctx,
		`SELECT id, name, start_time, end_time, is_active
		 FROM elections
		 ORDER BY start_time DESC, id DESC`)
	if err != nil {
		return nil, fmt.Errorf("error querying elections: %v", err)
	}
	defer rows.Close()

	var elections []*pb.Election
	for rows.Next() {
		e := &pb.Election{}
		var id int
		var start, end time.Time
		if err := rows.Scan(&id, &e.Name, &start, &end, &e.IsActive); err != nil {
			return nil, fmt.Errorf("error scanning election: %v", err)
		}
		e.Id = int32(id)
		e.StartTime = start.Format(time.RFC3339)
		e.EndTime = end.Format(time.RFC3339)
		elections = append(elections, e)
	}

	return &pb.ElectionList{Elections: elections}, nil
}

func (s *VotingServer) GetCandidates(ctx context.Context, req *pb.GetCandidatesRequest) (*pb.CandidateList, error) {
	candidates, err := s.candidatesForElection(ctx, int(req.ElectionId))
	if err != nil {
		return nil, err
	}
	return &pb.CandidateList{Candidates: candidates}, nil
}

// candidatesForElection devuelve los candidatos de una elección con su partido
// (tomado de la intersección election_candidates). electionID = 0 devuelve
// todos los candidatos registrados (sin partido asociado).
func (s *VotingServer) candidatesForElection(ctx context.Context, electionID int) ([]*pb.Candidate, error) {
	var rows pgx.Rows
	var err error
	if electionID == 0 {
		rows, err = db.Pool.Query(ctx,
			`SELECT c.id, c.name, ''::text AS party, c.description, c.image_url, c.citizen_ci
			 FROM candidates c
			 ORDER BY c.name ASC`)
	} else {
		rows, err = db.Pool.Query(ctx,
			`SELECT c.id, c.name, ec.party, c.description, c.image_url, c.citizen_ci
			 FROM candidates c
			 JOIN election_candidates ec ON ec.candidate_id = c.id
			 WHERE ec.election_id = $1
			 ORDER BY c.name ASC`, electionID)
	}
	if err != nil {
		return nil, fmt.Errorf("error querying candidates: %v", err)
	}
	defer rows.Close()

	var candidates []*pb.Candidate
	for rows.Next() {
		c := &pb.Candidate{}
		var desc, imgURL, citizenCI *string
		if err := rows.Scan(&c.Id, &c.Name, &c.Party, &desc, &imgURL, &citizenCI); err != nil {
			return nil, fmt.Errorf("error scanning candidate: %v", err)
		}
		if desc != nil {
			c.Description = *desc
		}
		if imgURL != nil {
			c.ImageUrl = *imgURL
		}
		if citizenCI != nil {
			c.CitizenCi = *citizenCI
		}
		candidates = append(candidates, c)
	}

	return candidates, nil
}

func (s *VotingServer) CastVote(ctx context.Context, req *pb.VoteRequest) (*pb.VoteResponse, error) {
	if s.chain == nil {
		return &pb.VoteResponse{Success: false, Message: "Blockchain no configurada"}, nil
	}

	ci, err := ciFromContext(ctx)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "No autorizado: " + err.Error()}, nil
	}

	electionID := int(req.ElectionId)
	if electionID <= 0 {
		return &pb.VoteResponse{Success: false, Message: "Debes indicar la elección en la que votas"}, nil
	}

	if err := s.ensureVotingOpen(ctx, electionID); err != nil {
		return &pb.VoteResponse{Success: false, Message: err.Error()}, nil
	}

	var candidateInElection bool
	err = db.Pool.QueryRow(ctx,
		`SELECT EXISTS(
			SELECT 1 FROM election_candidates
			WHERE election_id = $1 AND candidate_id = $2
		)`, electionID, req.CandidateId,
	).Scan(&candidateInElection)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error validando candidato"}, nil
	}
	if !candidateInElection {
		return &pb.VoteResponse{Success: false, Message: "El candidato no participa en esta elección"}, nil
	}

	var alreadyVoted bool
	err = db.Pool.QueryRow(ctx,
		`SELECT EXISTS(
			SELECT 1 FROM citizen_votes
			WHERE ci = $1 AND election_id = $2
		)`, ci, electionID,
	).Scan(&alreadyVoted)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error consultando participación"}, nil
	}
	if alreadyVoted {
		return &pb.VoteResponse{Success: false, Message: "Este ciudadano ya emitió su voto en esta elección"}, nil
	}

	// Fijar el departamento antes de emitir el voto: las reasignaciones futuras
	// del padrón no pueden alterar los resultados geográficos históricos.
	var departmentID *int
	err = db.Pool.QueryRow(ctx,
		`SELECT d.id FROM mock_citizens c
		 LEFT JOIN municipalities m ON m.id = c.municipality_id
		 LEFT JOIN provinces p ON p.id = m.province_id
		 LEFT JOIN departments d ON d.id = p.department_id
		 WHERE c.ci = $1`, ci).Scan(&departmentID)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error consultando ubicación electoral"}, nil
	}

	registered, err := s.chain.IsCitizenRegistered(ctx, ci)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error consultando registro on-chain"}, nil
	}
	if !registered {
		if _, err := s.chain.RegisterCitizen(ctx, ci); err != nil {
			return &pb.VoteResponse{Success: false, Message: "Ciudadano no registrado en contrato: " + err.Error()}, nil
		}
	}

	encrypted, err := votecrypto.EncryptVotePayload(ci, req.CandidateId)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error cifrando voto: " + err.Error()}, nil
	}

	txHash, voteID, voteIDFound, err := s.chain.CastVote(ctx, uint64(electionID), ci, req.CandidateId, encrypted)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Error en blockchain: " + err.Error()}, nil
	}

	// La participación y la instantánea del departamento se escriben juntas.
	// El voto en sí sigue estando en Polygon; nunca se publica una fila CI/candidato.
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Voto on-chain OK pero falló Supabase", TransactionHash: txHash}, nil
	}
	defer tx.Rollback(ctx)
	_, err = tx.Exec(ctx,
		`INSERT INTO citizen_votes (ci, election_id, transaction_hash) VALUES ($1, $2, $3)
		 ON CONFLICT (ci, election_id) DO UPDATE SET transaction_hash = EXCLUDED.transaction_hash`,
		ci, electionID, txHash)
	if err != nil {
		return &pb.VoteResponse{Success: false, Message: "Voto on-chain OK pero falló Supabase", TransactionHash: txHash}, nil
	}

	// Índice autoritativo por vote_id para el historial.
	if voteIDFound {
		if _, err := tx.Exec(ctx,
			`INSERT INTO vote_transactions (vote_id, transaction_hash, ci_hash, election_id)
			 VALUES ($1, $2, $3, $4)
			 ON CONFLICT (vote_id) DO UPDATE SET transaction_hash = EXCLUDED.transaction_hash`,
			voteID, txHash, blockchain.HashCI(ci), electionID); err != nil {
			return &pb.VoteResponse{Success: false, Message: "Voto on-chain OK pero falló Supabase", TransactionHash: txHash}, nil
		}
		if departmentID != nil {
			if _, err := tx.Exec(ctx,
				`INSERT INTO vote_geography (contract_address, vote_id, election_id, department_id, candidate_id)
				 VALUES ($1, $2, $3, $4, $5) ON CONFLICT (contract_address, vote_id) DO NOTHING`,
				strings.ToLower(os.Getenv("CONTRACT_ADDRESS")), voteID, electionID, *departmentID, req.CandidateId); err != nil {
				return &pb.VoteResponse{Success: false, Message: "Voto on-chain OK pero falló Supabase", TransactionHash: txHash}, nil
			}
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return &pb.VoteResponse{Success: false, Message: "Voto on-chain OK pero falló Supabase", TransactionHash: txHash}, nil
	}
	s.resultsMu.Lock()
	delete(s.resultsCache, electionID)
	s.resultsMu.Unlock()

	return &pb.VoteResponse{
		Success:         true,
		TransactionHash: txHash,
		Message:         "Voto registrado en Polygon Amoy",
	}, nil
}

func (s *VotingServer) GetResults(ctx context.Context, req *pb.ResultsRequest) (*pb.ResultsResponse, error) {
	// Una consulta agrupada sustituye dos viajes a la BD por cada elección.
	rows, err := db.Pool.Query(ctx,
		`SELECT e.id, e.name, e.start_time, e.end_time, e.is_active,
		        c.id, c.name, ec.party, c.image_url
		 FROM elections e
		 LEFT JOIN election_candidates ec ON ec.election_id = e.id
		 LEFT JOIN candidates c ON c.id = ec.candidate_id
		 WHERE ($1::integer = 0 AND e.is_active = TRUE) OR ($1::integer <> 0 AND e.id = $1)
		 ORDER BY e.id, c.name`, int(req.ElectionId))
	if err != nil {
		return nil, fmt.Errorf("error querying election results: %w", err)
	}
	type electionCandidates struct {
		election *pb.Election
		candidates []*pb.Candidate
	}
	var elections []electionCandidates
	for rows.Next() {
		var id int
		var name string
		var start, end time.Time
		var active bool
		var candidateID, candidateName, party, imageURL *string
		if err := rows.Scan(&id, &name, &start, &end, &active, &candidateID, &candidateName, &party, &imageURL); err != nil {
			rows.Close()
			return nil, err
		}
		if len(elections) == 0 || elections[len(elections)-1].election.Id != int32(id) {
			elections = append(elections, electionCandidates{election: &pb.Election{
				Id: int32(id), Name: name, StartTime: start.Format(time.RFC3339),
				EndTime: end.Format(time.RFC3339), IsActive: active,
			}})
		}
		if candidateID != nil && candidateName != nil && party != nil {
			img := ""
			if imageURL != nil {
				img = *imageURL
			}
			elections[len(elections)-1].candidates = append(elections[len(elections)-1].candidates,
				&pb.Candidate{Id: *candidateID, Name: *candidateName, Party: *party, ImageUrl: img})
		}
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return nil, err
	}
	rows.Close()

	resp := &pb.ResultsResponse{Elections: make([]*pb.ElectionResult, len(elections))}
	group, groupCtx := errgroup.WithContext(ctx)
	group.SetLimit(2)
	for index, item := range elections {
		index, item := index, item
		group.Go(func() error {
			results, err := s.cachedCandidateResults(groupCtx, int(item.election.Id), item.candidates)
			if err != nil {
				return err
			}

			resp.Elections[index] = &pb.ElectionResult{
				Election: item.election,
				Results:  results,
			}
			return nil
		})
	}
	if err := group.Wait(); err != nil {
		return nil, err
	}

	return resp, nil
}

// Un cache corto evita que cada visita al escrutinio repita N solicitudes al RPC.
// Una votación recién confirmada invalida su elección inmediatamente.
func (s *VotingServer) cachedCandidateResults(ctx context.Context, electionID int, candidates []*pb.Candidate) ([]*pb.Result, error) {
	s.resultsMu.Lock()
	if cached, ok := s.resultsCache[electionID]; ok && time.Now().Before(cached.expires) {
		s.resultsMu.Unlock()
		return cached.results, nil
	}
	s.resultsMu.Unlock()
	value, err, _ := s.resultsFlights.Do(strconv.Itoa(electionID), func() (interface{}, error) {
		s.resultsMu.Lock()
		if cached, ok := s.resultsCache[electionID]; ok && time.Now().Before(cached.expires) {
			s.resultsMu.Unlock()
			return cached.results, nil
		}
		s.resultsMu.Unlock()
		results := make([]*pb.Result, len(candidates))
		var wg sync.WaitGroup
		var firstErr error
		var errMu sync.Mutex
		limit := make(chan struct{}, 6)
		for i, candidate := range candidates {
			i, candidate := i, candidate
			wg.Add(1)
			go func() {
				defer wg.Done()
				r := &pb.Result{CandidateId: candidate.Id, CandidateName: candidate.Name, Party: candidate.Party, ImageUrl: candidate.ImageUrl}
				if s.chain != nil {
					limit <- struct{}{}
					count, err := s.chain.GetCandidateVoteCount(ctx, uint64(electionID), candidate.Id)
					<-limit
					if err != nil {
						errMu.Lock()
						if firstErr == nil {
							firstErr = err
						}
						errMu.Unlock()
						return
					}
					r.VoteCount = count
				}
				results[i] = r
			}()
		}
		wg.Wait()
		if firstErr != nil {
			return nil, fmt.Errorf("error consultando conteo on-chain: %w", firstErr)
		}
		s.resultsMu.Lock()
		if s.resultsCache == nil {
			s.resultsCache = make(map[int]cachedResults)
		}
		s.resultsCache[electionID] = cachedResults{results: results, expires: time.Now().Add(8 * time.Second)}
		s.resultsMu.Unlock()
		return results, nil
	})
	if err != nil {
		return nil, err
	}
	return value.([]*pb.Result), nil
}

func (s *VotingServer) GetVoteHistory(ctx context.Context, req *pb.Empty) (*pb.VoteHistoryResponse, error) {
	if s.chain == nil {
		return nil, fmt.Errorf("blockchain no configurada")
	}

	votes, err := s.chain.FetchAllVotes(ctx)
	if err != nil {
		return nil, err
	}

	// Hashes de transacción persistidos al emitir el voto. La fuente principal
	// es vote_transactions (por vote_id, inmune a cambios de IDs de elección);
	// citizen_votes queda como respaldo por (ci, election_id).
	txByVoteID := map[uint64]string{}
	if rows, err := db.Pool.Query(ctx,
		`SELECT vote_id, transaction_hash FROM vote_transactions
		 WHERE transaction_hash <> ''`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var vid uint64
			var tx string
			if err := rows.Scan(&vid, &tx); err == nil {
				txByVoteID[vid] = tx
			}
		}
	} else {
		log.Printf("no se pudieron leer vote_transactions: %v", err)
	}

	txByCiElection := map[string]string{}
	if rows, err := db.Pool.Query(ctx,
		`SELECT ci, election_id, transaction_hash FROM citizen_votes
		 WHERE transaction_hash IS NOT NULL AND transaction_hash <> ''`); err == nil {
		defer rows.Close()
		for rows.Next() {
			var ci, tx string
			var eid int
			if err := rows.Scan(&ci, &eid, &tx); err == nil {
				txByCiElection[fmt.Sprintf("%s|%d", ci, eid)] = tx
			}
		}
	}

	var entries []*pb.VoteHistoryEntry
	for _, v := range votes {
		entry := &pb.VoteHistoryEntry{
			VoteId:              v.VoteID,
			CitizenCiHash:       v.CitizenCiHash,
			CandidateIdHash:     v.CandidateIDHash,
			EncryptedPayloadHex: hex.EncodeToString(v.EncryptedPayload),
			BlockTimestamp:      v.Timestamp,
			RecordedBy:          v.RecordedBy,
			TransactionHash:     txByVoteID[v.VoteID],
		}

		payload, err := votecrypto.DecryptVotePayload(v.EncryptedPayload)
		if err == nil {
			entry.CitizenCiMasked = votecrypto.MaskCI(payload.CI)
			entry.CandidateId = payload.CandidateID
			if entry.TransactionHash == "" {
				entry.TransactionHash = txByCiElection[fmt.Sprintf("%s|%d", payload.CI, v.ElectionID)]
			}
		}

		entries = append(entries, entry)
	}

	return &pb.VoteHistoryResponse{Entries: entries}, nil
}

func (s *VotingServer) RegisterCitizenOnChain(ctx context.Context, req *pb.RegisterCitizenRequest) (*pb.RegisterCitizenResponse, error) {
	if s.chain == nil {
		return &pb.RegisterCitizenResponse{Success: false, Message: "Blockchain no configurada"}, nil
	}

	ciHash := blockchain.HashCI(req.Ci)
	txHash, err := s.chain.RegisterCitizen(ctx, req.Ci)
	if err != nil {
		return &pb.RegisterCitizenResponse{Success: false, Message: err.Error()}, nil
	}

	return &pb.RegisterCitizenResponse{
		Success:        true,
		TransactionHash: txHash,
		CitizenCiHash:  "0x" + fmt.Sprintf("%x", ciHash),
		Message:        "Ciudadano registrado on-chain",
	}, nil
}

// ensureVotingOpen comprueba que la elección indicada esté activa y que la
// votación esté dentro de su ventana de tiempo (start_time <= now <= end_time).
func (s *VotingServer) ensureVotingOpen(ctx context.Context, electionID int) error {
	if db.Pool == nil {
		return fmt.Errorf("Base de datos no disponible")
	}

	var start, end time.Time
	err := db.Pool.QueryRow(ctx,
		`SELECT start_time, end_time FROM elections
		 WHERE id = $1 AND is_active = TRUE`,
		electionID,
	).Scan(&start, &end)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("La votación no está activa para esta elección")
		}
		return fmt.Errorf("Error consultando periodo electoral: %v", err)
	}

	now := time.Now()
	if now.Before(start) {
		return fmt.Errorf("La votación aún no ha comenzado (inicia %s)", start.Format("02/01/2006 15:04"))
	}
	if now.After(end) {
		return fmt.Errorf("La votación ha finalizado (terminó %s)", end.Format("02/01/2006 15:04"))
	}

	return nil
}
