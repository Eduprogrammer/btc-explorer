import { rpcCall } from "./rpc";

type Block = {
  hash: string;
  height: number;
  time: number;        // unix seconds
  confirmations: number;
  tx: string[];        // txids
  size: number;
  weight?: number;
};

function toISO(unixSeconds: number) {
  return new Date(unixSeconds * 1000).toISOString();
}

async function main() {
  const bestHash = await rpcCall<string>("getbestblockhash");
  const block = await rpcCall<Block>("getblock", [bestHash, 1]); // verbosity 1

  console.log("=== Latest block (signet) ===");
  console.log("height:", block.height);
  console.log("hash:", block.hash);
  console.log("confirmations:", block.confirmations);
  console.log("time:", `${toISO(block.time)} (unix ${block.time})`);
  console.log("tx_count:", block.tx.length);
  console.log("size:", block.size);
  if (block.weight !== undefined) console.log("weight:", block.weight);
  console.log("first_5_txids:", block.tx.slice(0, 5));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
