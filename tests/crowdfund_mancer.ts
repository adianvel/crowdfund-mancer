import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { CrowdfundMancer } from "../target/types/crowdfund_mancer";
import { expect } from "chai";

describe("crowdfund_mancer", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.CrowdfundMancer as Program<CrowdfundMancer>;
  const provider = anchor.getProvider();
  
  // The provider wallet has 5 SOL on devnet
  const wallet = (provider as anchor.AnchorProvider).wallet as anchor.Wallet;
  
  // Make fresh test accounts to avoid cross-run state collisions on Devnet
  const creator = anchor.web3.Keypair.generate();
  const donor = anchor.web3.Keypair.generate();
  
  let campaignPda: anchor.web3.PublicKey;
  let vaultPda: anchor.web3.PublicKey;
  let contributionPda: anchor.web3.PublicKey;

  const GOAL = new anchor.BN(0.1 * anchor.web3.LAMPORTS_PER_SOL);
  let deadline: anchor.BN;

  before(async () => {
    // Top up the fresh accounts from the main wallet
    const tx = new anchor.web3.Transaction().add(
      anchor.web3.SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: creator.publicKey,
        lamports: 0.05 * anchor.web3.LAMPORTS_PER_SOL,
      }),
      anchor.web3.SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: donor.publicKey,
        lamports: 0.2 * anchor.web3.LAMPORTS_PER_SOL,
      })
    );
    await provider.sendAndConfirm!(tx);

    [campaignPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("campaign"), creator.publicKey.toBuffer()],
      program.programId
    );
    
    [vaultPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), campaignPda.toBuffer()],
      program.programId
    );
    
    [contributionPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("contribution"), campaignPda.toBuffer(), donor.publicKey.toBuffer()],
      program.programId
    );
  });

  it("Creates a campaign", async () => {
    const slot = await provider.connection.getSlot();
    const blockTime = await provider.connection.getBlockTime(slot);
    deadline = new anchor.BN(blockTime! + 5);

    const txtSig = await program.methods
      .createCampaign(GOAL, deadline)
      .accounts({
        campaign: campaignPda,
        creator: creator.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([creator])
      .rpc();
    console.log("Create Campaign Sig:", txtSig);

    const campaignAcc = await program.account.campaign.fetch(campaignPda);
    expect(campaignAcc.goal.toString()).to.equal(GOAL.toString());
  });

  it("Contributes to the campaign", async () => {
    const amount = new anchor.BN(0.06 * anchor.web3.LAMPORTS_PER_SOL);
    
    const txtSig = await program.methods
      .contribute(amount)
      .accounts({
        campaign: campaignPda,
        vault: vaultPda,
        contribution: contributionPda,
        donor: donor.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([donor])
      .rpc();
    console.log("Contribute 0.06 SOL Sig:", txtSig);

    const campaignAcc = await program.account.campaign.fetch(campaignPda);
    expect(campaignAcc.raised.toString()).to.equal(amount.toString());
  });

  it("Fails to withdraw before deadline", async () => {
    const amount = new anchor.BN(0.05 * anchor.web3.LAMPORTS_PER_SOL);
    await program.methods
      .contribute(amount)
      .accounts({
        campaign: campaignPda,
        vault: vaultPda,
        contribution: contributionPda,
        donor: donor.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([donor])
      .rpc();

    try {
      await program.methods
        .withdraw()
        .accounts({
          campaign: campaignPda,
          vault: vaultPda,
          creator: creator.publicKey,
          systemProgram: anchor.web3.SystemProgram.programId,
        })
        .signers([creator])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (e: any) {
      expect(e.message).to.include("Campaign is still active");
    }
  });

  it("Withdraws successfully after deadline", async () => {
    while (true) {
        const currentSlot = await provider.connection.getSlot();
        const currentTime = await provider.connection.getBlockTime(currentSlot);
        if (currentTime && currentTime >= deadline.toNumber()) {
            break;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    const txtSig = await program.methods
      .withdraw()
      .accounts({
        campaign: campaignPda,
        vault: vaultPda,
        creator: creator.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([creator])
      .rpc();
    console.log("Withdraw Sig:", txtSig);

    const campaignAcc = await program.account.campaign.fetch(campaignPda);
    expect(campaignAcc.claimed).to.be.true;
  });

  it("Refunds successfully if campaign fails to reach goal", async () => {
    const slot = await provider.connection.getSlot();
    const blockTime = await provider.connection.getBlockTime(slot);
    const failGoal = new anchor.BN(5 * anchor.web3.LAMPORTS_PER_SOL);
    const failDeadline = new anchor.BN(blockTime! + 5);

    const newCreator = anchor.web3.Keypair.generate();
    const newDonor = anchor.web3.Keypair.generate();
    
    const tx = new anchor.web3.Transaction().add(
      anchor.web3.SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: newCreator.publicKey,
        lamports: 0.05 * anchor.web3.LAMPORTS_PER_SOL,
      }),
      anchor.web3.SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: newDonor.publicKey,
        lamports: 0.05 * anchor.web3.LAMPORTS_PER_SOL,
      })
    );
    await provider.sendAndConfirm!(tx);

    const [newCampaignPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("campaign"), newCreator.publicKey.toBuffer()],
      program.programId
    );
    const [newVaultPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault"), newCampaignPda.toBuffer()],
      program.programId
    );
    const [newContributionPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("contribution"), newCampaignPda.toBuffer(), newDonor.publicKey.toBuffer()],
      program.programId
    );

    const createSig2 = await program.methods.createCampaign(failGoal, failDeadline)
      .accounts({
        campaign: newCampaignPda,
        creator: newCreator.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      }).signers([newCreator]).rpc();
    console.log("Create Refundable Campaign Sig:", createSig2);

    const amount = new anchor.BN(0.01 * anchor.web3.LAMPORTS_PER_SOL);
    const contribSig2 = await program.methods.contribute(amount)
      .accounts({
        campaign: newCampaignPda,
        vault: newVaultPda,
        contribution: newContributionPda,
        donor: newDonor.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      }).signers([newDonor]).rpc();
    console.log("Contribute 0.01 SOL Sig:", contribSig2);

    await new Promise((resolve) => setTimeout(resolve, 15000));

    const refundSig = await program.methods.refund()
      .accounts({
        campaign: newCampaignPda,
        vault: newVaultPda,
        contribution: newContributionPda,
        donor: newDonor.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      }).signers([newDonor]).rpc();
    console.log("Refund Sig:", refundSig);

    // Verify refund (contribution closed)
    try {
        await program.account.contribution.fetch(newContributionPda);
        expect.fail("Account should be closed");
    } catch(e: any) {
        expect(e.message).to.include("Account does not exist");
    }
  });
});
