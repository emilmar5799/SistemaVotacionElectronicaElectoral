import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import path from "path";

const PROTO_PATH = path.resolve(process.cwd(), "../proto/election.proto");

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

type VotingClient = grpc.Client & {
  Authenticate: (req: object, cb: (err: Error | null, res: AuthResponse) => void) => void;
  GetElections: (req: object, cb: (err: Error | null, res: ElectionListResponse) => void) => void;
  GetCandidates: (req: object, cb: (err: Error | null, res: CandidateListResponse) => void) => void;
  CastVote: (req: object, metadata: grpc.Metadata, cb: (err: Error | null, res: VoteResponse) => void) => void;
  GetResults: (req: object, cb: (err: Error | null, res: ResultsResponse) => void) => void;
  GetVoteHistory: (req: object, cb: (err: Error | null, res: VoteHistoryResponse) => void) => void;
};
const electionProto = grpc.loadPackageDefinition(packageDefinition) as unknown as {
  election: { VotingService: new (url: string, credentials: grpc.ChannelCredentials) => VotingClient };
};

const backendUrl = process.env.BACKEND_URL || "localhost:9090";

const client = new electionProto.election.VotingService(
  backendUrl,
  grpc.credentials.createInsecure()
);

export type ElectionInfo = {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

export type CandidateInfo = {
  id: string;
  name: string;
  party: string;
  description: string;
  image_url: string;
  citizen_ci: string;
};

export type ElectionResultInfo = {
  election: ElectionInfo;
  results: {
    candidate_id: string;
    candidate_name: string;
    party: string;
    vote_count: number;
    image_url?: string;
  }[];
};

export type VoteHistoryEntry = {
  vote_id: string;
  transaction_hash: string;
  citizen_ci_masked: string;
  candidate_id: string;
  citizen_ci_hash: string;
  candidate_id_hash: string;
  encrypted_payload_hex: string;
  block_timestamp: string;
  recorded_by: string;
};

type AuthResponse = { token: string; message: string; success: boolean };
type ElectionListResponse = { elections: ElectionInfo[] };
type CandidateListResponse = { candidates: CandidateInfo[] };
type VoteResponse = { success: boolean; transaction_hash: string; message: string };
type ResultsResponse = { elections: ElectionResultInfo[] };
type VoteHistoryResponse = { entries?: VoteHistoryEntry[] };

export function authenticate(
  ci: string,
  password: string
): Promise<AuthResponse> {
  return new Promise((resolve, reject) => {
    client.Authenticate(
      { ci, password },
      (err: Error | null, response: AuthResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}

export function getElections(): Promise<ElectionListResponse> {
  return new Promise((resolve, reject) => {
    client.GetElections(
      {},
      (err: Error | null, response: ElectionListResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}

export function getCandidates(
  electionId: number
): Promise<CandidateListResponse> {
  return new Promise((resolve, reject) => {
    client.GetCandidates(
      { election_id: electionId },
      (err: Error | null, response: CandidateListResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}

export function castVote(
  electionId: number,
  candidateId: string,
  token: string
): Promise<VoteResponse> {
  return new Promise((resolve, reject) => {
    const metadata = new grpc.Metadata();
    metadata.add("authorization", `Bearer ${token}`);

    client.CastVote(
      { election_id: electionId, candidate_id: candidateId },
      metadata,
      (err: Error | null, response: VoteResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}

export function getResults(
  electionId: number = 0
): Promise<ResultsResponse> {
  return new Promise((resolve, reject) => {
    client.GetResults(
      { election_id: electionId },
      (err: Error | null, response: ResultsResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}

export function getVoteHistory(): Promise<VoteHistoryResponse> {
  return new Promise((resolve, reject) => {
    client.GetVoteHistory(
      {},
      (err: Error | null, response: VoteHistoryResponse) => {
        if (err) {
          reject(err);
        } else {
          resolve(response);
        }
      }
    );
  });
}
