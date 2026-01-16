import axios from "axios";

const RPC_URL = process.env.BTC_RPC_URL ?? "http://127.0.0.1:38332";
const RPC_USER = process.env.BTC_RPC_USER ?? "edu";
const RPC_PASS = process.env.BTC_RPC_PASS ?? "edu123";

type JsonRpcResponse<T> = {
  result: T;
  error: any;
  id: string;
};

export async function rpcCall<T>(method: string, params: any[] = []): Promise<T> {
  const payload = { jsonrpc: "1.0", id: "ts", method, params };

  const res = await axios.post<JsonRpcResponse<T>>(RPC_URL, payload, {
    auth: { username: RPC_USER, password: RPC_PASS },
    headers: { "content-type": "text/plain" },
    timeout: 10_000,
  });

  if (res.data.error) {
    throw new Error(`RPC error: ${JSON.stringify(res.data.error)}`);
  }
  return res.data.result;
}
