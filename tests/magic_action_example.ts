import * as anchor from "@coral-xyz/anchor";
import { Program, web3 } from "@coral-xyz/anchor";
import { MagicActionExample } from "../target/types/magic_action_example";
import { getClosestValidator,  sendMagicTransaction } from "magic-router-sdk";
import { Transaction } from "@solana/web3.js";

const SEED_TEST_PDA = "test-pda";
const SEED_LEADERBOARD = "leaderboard";

describe("magic_action_example", () => {
  anchor.setProvider(anchor.AnchorProvider.env());
  const program = anchor.workspace.magicActionExample as Program<MagicActionExample>;

  const routerConnection = new web3.Connection(
    process.env.ROUTER_ENDPOINT || "https://devnet-router.magicblock.app",
    {
      wsEndpoint: process.env.ROUTER_WS_ENDPOINT || "wss://devnet-router.magicblock.app",
    }
  );

  const [pda] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from(SEED_TEST_PDA)],
    program.programId
  );

  const [leaderboard_pda] = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from(SEED_LEADERBOARD)],
    program.programId
  );

  console.log("Router Endpoint: ", routerConnection.rpcEndpoint)
  console.log("Program ID: ", program.programId.toBase58());
  console.log("Counter PDA: ", pda.toBase58());
  console.log("Leaderboard PDA: ", leaderboard_pda.toBase58());

  it("Initialize Counter!", async () => {
    const tx = await program.methods
      .initialize()
      .accounts({
        // @ts-ignore
        counter: pda,
        user: anchor.Wallet.local().publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .transaction() as Transaction;
    const signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);
    // await printCounter(program, pda, leaderboard_pda, routerConnection, signature, "✅ Initialized Counter PDA!");
  });

  it("Update Leaderboard!", async () => {
    const tx = await program.methods
      .updateLeaderboard()
      .accounts({
        escrow: leaderboard_pda, // unused - filler account
        escrowAuth: leaderboard_pda, // unused - filler account
        counter: pda,
      })
      .transaction();

    const signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);

    // await printCounter(program, pda, leaderboard_pda, routerConnection, signature, "✅ Updated Leaderboard!");
  });

  it("Delegate Counter to ER!", async () => {
    const validatorKey = await getClosestValidator(routerConnection);
    console.log("Delegating to closest validator: ", validatorKey.toString());

    const tx = await program.methods
      .delegate()
      .accounts({
        payer: anchor.Wallet.local().publicKey,
        pda: pda,
      })
      .transaction();

    const signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);

    // await sleepWithAnimation(10); // ensure the delegation is processed
    // console.log("✅ Delegated Counter PDA! Signature:", signature);
  });

  it("Increment Counter on ER!", async () => {
    const tx = await program.methods
      .increment()
      .accounts({
        counter: pda,
      })
      .transaction();

    const signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);

    // await printCounter(program, pda, leaderboard_pda, routerConnection, signature, "✅ Incremented Counter PDA!");
  });

  it("Commit counter", async () => {
    const tx = await program.methods.commitCounterAccounts().accountsPartial({
      payer: anchor.Wallet.local().publicKey,
      counter: pda
    }).transaction();

    let signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);
  });

  it("Update Leaderboard While Delegated!", async () => {
    const tx = await program.methods
      .commitAndUpdateLeaderboard()
      .accounts({
        payer: anchor.Wallet.local().publicKey,
        programId: program.programId,
      })
      .transaction();

      const signature = await sendMagicTransaction(
        routerConnection,
        tx,
        [anchor.Wallet.local().payer]
      );

      console.log(`Transaction Signature: ${signature}`);

      // await sleepWithAnimation(5);
      // await printCounter(program, pda, leaderboard_pda, routerConnection, signature, "✅ Updated Leaderboard While Delegated!");
  });

  it("Undelegate Counter!", async () => {
    const tx = await program.methods
      .undelegate()
      .accounts({
        payer: anchor.Wallet.local().publicKey,
      })
      .transaction();

    const signature = await sendMagicTransaction(
      routerConnection,
      tx,
      [anchor.Wallet.local().payer]
    );

    console.log(`Transaction Signature: ${signature}`);

    await new Promise(resolve => setTimeout(resolve, 3000));

    const devnetConnection = new web3.Connection("https://api.devnet.solana.com");

    const txInfo = await devnetConnection.getTransaction(signature, {
      maxSupportedTransactionVersion: 0,
      commitment: 'confirmed'
    });

    console.log("Transaction on devnet:", txInfo !== null);

    const counterInfo = await devnetConnection.getAccountInfo(pda);
    const leaderboardInfo = await devnetConnection.getAccountInfo(leaderboard_pda);
  
    if (counterInfo && leaderboardInfo) {
      const count = counterInfo.data.readBigUInt64LE(8);
      const highScore = leaderboardInfo.data.readBigUInt64LE(8);
      console.log(`✅ Counter on devnet: ${count}`);
      console.log(`✅ Leaderboard on devnet: ${highScore}`);
    }

    // await sleepWithAnimation(5);
    // await printCounter(program, pda, leaderboard_pda, routerConnection, signature, "✅ Undelegated Counter PDA!");
  });

  it("Check commit transaction on devnet!", async () => {
    const devnetConnection = new web3.Connection("https://api.devnet.solana.com");
    const signature = "4oMu1dQbdzneWy2cWp1pH4aGHArJQ7nC5HNN9ZnvF56UbFPH98vv43ShCrTUPcmdPvF22Fc5oJ2wmTnQVcpzRh9k";
  
    try {
      const txInfo = await devnetConnection.getTransaction(signature, {
        maxSupportedTransactionVersion: 0
      });
      console.log("Transaction found on devnet:", txInfo !== null);
    } catch (error) {
      console.error("Error:", error);
    }
  });
});

// async function printCounter(program: Program<MagicActions>, counter_pda: web3.PublicKey, leaderboard_pda: web3.PublicKey, routerConnection: web3.Connection, signature: string, message: string) {
//   console.log(message+" Signature: ", signature);
//   const delegationStatus = await getDelegationStatus(routerConnection, counter_pda);
//   const leaderboardAccount = await program.account.leaderboard.fetch(leaderboard_pda);

//   var counterER = "";
//   var counterBase = "";
//   var delegationStatusMsg = "";

//   if (delegationStatus.isDelegated) {
//     const counterAccountER = await routerConnection.getAccountInfo(counter_pda);
//     const countValue = counterAccountER?.data.readBigUInt64LE(8);
//     counterER = countValue?.toString() || "0";
//     counterBase = "<Delegated>";
//     delegationStatusMsg = "✅ Delegated";
//   } else {
//     counterER = "<Not Delegated>";
//     const counterAccount = await program.account.counter.fetch(counter_pda); // Fetchs on Devnet
//     counterBase = counterAccount.count.toNumber().toString();
//     delegationStatusMsg = "❌ Not Delegated";
//   }


//   console.log("--------------------------------");
//   console.log("| "+delegationStatusMsg);
//   console.log("--------------------------------");
//   console.log("| Counter (Base): ", counterBase);
//   console.log("| Counter (ER): ", counterER);
//   console.log("| High Score: ", leaderboardAccount.highScore.toNumber());
//   console.log("--------------------------------");

// }
