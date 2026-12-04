import { expect } from "chai";
import { ethers } from "hardhat";

describe("Election", function () {
  const electionId = 1;
  const ciHash = ethers.keccak256(ethers.toUtf8Bytes("1234567-salt"));
  const candidateHash = ethers.keccak256(ethers.toUtf8Bytes("1"));
  const encrypted = "0x" + "ab".repeat(32);

  it("registra ciudadano y registra voto cifrado", async function () {
    const [admin, other] = await ethers.getSigners();
    const election = await ethers.deployContract("Election");

    await election.registerCitizen(ciHash);
    expect(await election.isCitizenRegistered(ciHash)).to.equal(true);

    await expect(
      election.connect(other).castVote(electionId, ciHash, candidateHash, encrypted)
    ).to.be.revertedWith("Election: solo admin");

    await election.castVote(electionId, ciHash, candidateHash, encrypted);

    expect(await election.getVotesCount()).to.equal(1);
    expect(await election.citizenHasVoted(electionId, ciHash)).to.equal(true);
    expect(await election.getCandidateVoteCount(electionId, candidateHash)).to.equal(1);

    const vote = await election.getVote(0);
    expect(vote.citizenCiHash).to.equal(ciHash);
    expect(vote.candidateIdHash).to.equal(candidateHash);
  });

  it("rechaza doble voto", async function () {
    const election = await ethers.deployContract("Election");
    await election.registerCitizen(ciHash);
    await election.castVote(electionId, ciHash, candidateHash, encrypted);

    await expect(
      election.castVote(electionId, ciHash, candidateHash, encrypted)
    ).to.be.revertedWith("Election: ya voto");
  });
});
