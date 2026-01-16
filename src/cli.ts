import { rpcCall } from "./rpc";

type Block = {
  hash: string;
  height: number;
  time: number; // unix seconds
  confirmations: number;
  tx: string[]; // txids
  size: number;
  weight?: number;
};

type TxVerbose = {
  in_active_chain?: boolean;
  txid: string;
  hash: string;
  size: number;
  vsize: number;
  weight?: number;
  version: number;
  locktime: number;
  vin: Array<{
    txid?: string;
    vout?: number;
    coinbase?: string;
    sequence: number;
  }>;
  vout: Array<{
    value: number;
    n: number;
    scriptPubKey: {
      type: string;
      address?: string;
      addresses?: string[];
      desc?: string;
      asm?: string;
      hex?: string;
    };
  }>;
  confirmations?: number;
  blockhash?: string;
  time?: number;
  blocktime?: number;
};

function toISO(unixSeconds: number) {
  return new Date(unixSeconds * 1000).toISOString();
}

function printBlock(block: Block) {
  console.log("height:", block.height);
  console.log("hash:", block.hash);
  console.log("confirmations:", block.confirmations);
  console.log("time:", `${toISO(block.time)} (unix ${block.time})`);
  console.log("tx_count:", block.tx.length);
  console.log("size:", block.size);
  if (block.weight !== undefined) console.log("weight:", block.weight);
  console.log("first_5_txids:", block.tx.slice(0, 5));
}

function printTx(tx: TxVerbose) {
  console.log("txid:", tx.txid);
  console.log("size/vsize:", tx.size, "/", tx.vsize);
  if (tx.weight !== undefined) console.log("weight:", tx.weight);

  if (tx.confirmations !== undefined) console.log("confirmations:", tx.confirmations);
  if (tx.blockhash) console.log("blockhash:", tx.blockhash);

  if (tx.time) console.log("time:", `${toISO(tx.time)} (unix ${tx.time})`);
  if (tx.blocktime) console.log("blocktime:", `${toISO(tx.blocktime)} (unix ${tx.blocktime})`);

  console.log("\n--- inputs (vin) ---");
  tx.vin.forEach((vin, i) => {
    if (vin.coinbase) {
      console.log(`#${i}: coinbase (len=${vin.coinbase.length}) seq=${vin.sequence}`);
    } else {
      console.log(`#${i}: ${vin.txid}:${vin.vout} seq=${vin.sequence}`);
    }
  });

  console.log("\n--- outputs (vout) ---");
  tx.vout.forEach((vout) => {
    const spk = vout.scriptPubKey;
    const addr = spk.address ?? (spk.addresses ? spk.addresses.join(",") : "");
    console.log(`#${vout.n}: ${vout.value} BTC | ${spk.type}${addr ? " | " + addr : ""}`);
  });
}

async function latest() {
  const bestHash = await rpcCall<string>("getbestblockhash");
  const block = await rpcCall<Block>("getblock", [bestHash, 1]); // verbosity 1
  console.log("=== Latest block (signet) ===");
  printBlock(block);
}

async function blockByHeightOrHash(arg?: string) {
  if (!arg) {
    console.log("Usage: npx ts-node src/cli.ts block <height|hash>");
    process.exit(1);
  }

  if (/^\d+$/.test(arg)) {
    const height = Number(arg);
    const hash = await rpcCall<string>("getblockhash", [height]);
    const block = await rpcCall<Block>("getblock", [hash, 1]);
    console.log(`=== Block at height ${height} (signet) ===`);
    printBlock(block);
    return;
  }

  const hash = arg;
  const block = await rpcCall<Block>("getblock", [hash, 1]);
  console.log(`=== Block ${hash} (signet) ===`);
  printBlock(block);
}

async function txById(txid?: string, blockhash?: string) {
  if (!txid) {
    console.log("Usage: npx ts-node src/cli.ts tx <txid> [blockhash]");
    console.log("Tip: without -txindex, old txs may require blockhash.");
    process.exit(1);
  }

  // 1) tenta sem blockhash (mempool/wallet/alguns casos)
  try {
    const tx = await rpcCall<TxVerbose>("getrawtransaction", [txid, true]);
    console.log(`=== Transaction ${txid} (signet) ===`);
    printTx(tx);
    return;
  } catch (e: any) {
    // continua para tentativa com blockhash
  }

  if (!blockhash) {
    console.log("Could not fetch tx without blockhash (expected if txindex is OFF).");
    console.log("Usage: npx ts-node src/cli.ts tx <txid> <blockhash>");
    process.exit(1);
  }

  // 2) tenta com blockhash (funciona sem txindex)
  const tx = await rpcCall<TxVerbose>("getrawtransaction", [txid, true, blockhash]);
  console.log(`=== Transaction ${txid} (signet) ===`);
  printTx(tx);
}

async function txFromBlock(heightOrHash?: string) {
  if (!heightOrHash) {
    console.log("Usage: npx ts-node src/cli.ts txfromblock <height|blockhash>");
    process.exit(1);
  }

  let blockhash: string;

  if (/^\d+$/.test(heightOrHash)) {
    const height = Number(heightOrHash);
    blockhash = await rpcCall<string>("getblockhash", [height]);
  } else {
    blockhash = heightOrHash;
  }

  const block = await rpcCall<Block>("getblock", [blockhash, 1]);
  const firstTxid = block.tx[0];

  console.log(`=== txfromblock (signet) ===`);
  console.log("block_height:", block.height);
  console.log("block_hash:", block.hash);
  console.log("txid:", firstTxid);
  console.log("");

  // sempre passa blockhash pra garantir
  return txById(firstTxid, block.hash);
}

async function main() {
  const [cmd, arg1, arg2] = process.argv.slice(2);

  if (!cmd) {
    console.log("Commands:");
    console.log("  latest");
    console.log("  block <height|hash>");
    console.log("  tx <txid> [blockhash]");
    console.log("  txfromblock <height|blockhash>");
    process.exit(0);
  }

  if (cmd === "latest") return latest();
  if (cmd === "block") return blockByHeightOrHash(arg1);
  if (cmd === "tx") return txById(arg1, arg2);
  if (cmd === "txfromblock") return txFromBlock(arg1);

  console.log(`Unknown command: ${cmd}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
