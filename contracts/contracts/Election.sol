// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title Election
 * @notice Sistema electoral Bolivia — CI nunca en texto plano on-chain.
 *         Un único contrato sirve a todas las elecciones: los estados de
 *         votación se llavean por `electionId`, así cada nueva elección no
 *         necesita desplegar un contrato (basta con su ID en la base de datos).
 *         El backend envía:
 *           - electionId: identificador de la elección (perteneciente al backend)
 *           - citizenCiHash: keccak256(ci + salt) registrado previamente
 *           - candidateIdHash: keccak256(candidateId) para conteo público
 *           - encryptedPayload: AES-GCM (ci + candidateId) generado off-chain
 *         Solo `admin` (servicio Go) puede escribir. Cualquiera puede leer conteos y registros cifrados.
 */
contract Election {
    struct VoteRecord {
        uint256 electionId;
        bytes32 citizenCiHash;
        bytes32 candidateIdHash;
        bytes encryptedPayload;
        uint256 timestamp;
        address recordedBy;
    }

    address public admin;
    uint256 public totalVotes;

    VoteRecord[] private voteRecords;

    mapping(bytes32 => bool) public registeredCitizens;
    mapping(uint256 => mapping(bytes32 => bool)) public hasVoted;
    mapping(uint256 => mapping(bytes32 => uint256)) public candidateVoteCounts;

    event CitizenRegistered(bytes32 indexed citizenCiHash, uint256 timestamp);
    event VoteRecorded(
        uint256 indexed voteId,
        bytes32 indexed citizenCiHash,
        uint256 electionId,
        bytes32 candidateIdHash,
        bytes encryptedPayload,
        uint256 timestamp,
        address recordedBy
    );
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    constructor() {
        admin = msg.sender;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "Election: solo admin");
        _;
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "Election: admin invalido");
        address previous = admin;
        admin = newAdmin;
        emit AdminTransferred(previous, newAdmin);
    }

    /// @notice Registra el hash de CI (nunca la CI en claro). Debe hacerse antes de votar.
    function registerCitizen(bytes32 citizenCiHash) external onlyAdmin {
        require(citizenCiHash != bytes32(0), "Election: hash CI vacio");
        require(!registeredCitizens[citizenCiHash], "Election: ciudadano ya registrado");
        registeredCitizens[citizenCiHash] = true;
        emit CitizenRegistered(citizenCiHash, block.timestamp);
    }

    function registerCitizensBatch(bytes32[] calldata citizenCiHashes) external onlyAdmin {
        for (uint256 i = 0; i < citizenCiHashes.length; i++) {
            bytes32 h = citizenCiHashes[i];
            if (h != bytes32(0) && !registeredCitizens[h]) {
                registeredCitizens[h] = true;
                emit CitizenRegistered(h, block.timestamp);
            }
        }
    }

    /// @notice Emite un voto con payload cifrado off-chain (AES-GCM en el backend).
    ///         El voto queda ligado a la elección: un ciudadano puede votar en
    ///         cada elección, pero una sola vez por elección.
    function castVote(
        uint256 electionId,
        bytes32 citizenCiHash,
        bytes32 candidateIdHash,
        bytes calldata encryptedPayload
    ) external onlyAdmin {
        require(electionId > 0, "Election: eleccion invalida");
        require(registeredCitizens[citizenCiHash], "Election: ciudadano no registrado");
        require(!hasVoted[electionId][citizenCiHash], "Election: ya voto");
        require(candidateIdHash != bytes32(0), "Election: candidato invalido");
        require(encryptedPayload.length > 0, "Election: payload vacio");

        hasVoted[electionId][citizenCiHash] = true;
        candidateVoteCounts[electionId][candidateIdHash] += 1;

        voteRecords.push(
            VoteRecord({
                electionId: electionId,
                citizenCiHash: citizenCiHash,
                candidateIdHash: candidateIdHash,
                encryptedPayload: encryptedPayload,
                timestamp: block.timestamp,
                recordedBy: msg.sender
            })
        );

        uint256 voteId = voteRecords.length - 1;
        totalVotes = voteRecords.length;

        emit VoteRecorded(
            voteId,
            citizenCiHash,
            electionId,
            candidateIdHash,
            encryptedPayload,
            block.timestamp,
            msg.sender
        );
    }

    function getVotesCount() external view returns (uint256) {
        return voteRecords.length;
    }

    function getVote(uint256 voteId)
        external
        view
        returns (
            uint256 electionId,
            bytes32 citizenCiHash,
            bytes32 candidateIdHash,
            bytes memory encryptedPayload,
            uint256 timestamp,
            address recordedBy
        )
    {
        require(voteId < voteRecords.length, "Election: indice invalido");
        VoteRecord storage v = voteRecords[voteId];
        return (
            v.electionId,
            v.citizenCiHash,
            v.candidateIdHash,
            v.encryptedPayload,
            v.timestamp,
            v.recordedBy
        );
    }

    function getCandidateVoteCount(uint256 electionId, bytes32 candidateIdHash) external view returns (uint256) {
        return candidateVoteCounts[electionId][candidateIdHash];
    }

    function isCitizenRegistered(bytes32 citizenCiHash) external view returns (bool) {
        return registeredCitizens[citizenCiHash];
    }

    function citizenHasVoted(uint256 electionId, bytes32 citizenCiHash) external view returns (bool) {
        return hasVoted[electionId][citizenCiHash];
    }
}
