import { useState } from "react";
import { API_BASE } from "../api/http";

type Props = { initialAddress?: string; busy: boolean; onConnect: (address: string, code: string) => void; };

export default function ConnectionForm({ initialAddress = API_BASE, busy, onConnect }: Props) {
  const [address, setAddress] = useState(initialAddress);
  const [code, setCode] = useState("");
  return <form className="card connection" onSubmit={(event) => { event.preventDefault(); onConnect(address, code); }}>
    <h2>Подключение к API</h2>
    <label>Адрес API<input type="url" value={address} onChange={(event) => setAddress(event.target.value)} required disabled={busy} /></label>
    <label>Код доступа<input type="password" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value)} required disabled={busy} /></label>
    <button className="primary" disabled={busy || !address.trim() || !code.trim()}>Подключиться</button>
  </form>;
}