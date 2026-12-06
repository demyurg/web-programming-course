import { useState } from "react";

type ConnectionFormProps = {
    busy: boolean;
    error: string | null;
    onConnect: (url: string, code: string) => void;
};

export default function ConnectionForm({
    busy,
    error,
    onConnect
}: ConnectionFormProps) {

    const [url, setUrl] = useState("http://localhost:3001");
    const [code, setCode] = useState("");

    return (
        <section>
            <h1>Подключение к серверу</h1>

            <form onSubmit={(event) => {
                event.preventDefault();
                onConnect(url.trim(), code.trim());
            }}>
                <p>
                    <label>
                        Адрес API:
                        <input
                            type="url"
                            value={url}
                            onChange={(event) => setUrl(event.target.value)}
                            disabled={busy}
                            required
                        />
                    </label>
                </p>

                <p>
                    <label>
                        Код доступа:
                        <input
                            type="text"
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            disabled={busy}
                            required
                        />
                    </label>
                </p>

                <button
                    type="submit"
                    disabled={busy || !url.trim() || !code.trim()}
                >
                    {busy ? "Подключение..." : "Подключиться"}
                </button>
            </form>

            {error && <p role="alert">{error}</p>}
        </section>
    );
}