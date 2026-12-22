import { useState } from 'react';

type ConnectionScreenProps = {
  onConnect: (apiUrl: string, accessCode: string) => void;
  isConnecting: boolean;
  error: string | null;
};

export function ConnectionScreen({ onConnect, isConnecting, error }: ConnectionScreenProps) {
  const [apiUrl, setApiUrl] = useState('http://localhost:3001');
  const [accessCode, setAccessCode] = useState('');

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    onConnect(apiUrl, accessCode);
  }

  return (
    <main style={{ maxWidth: '500px', margin: '50px auto', padding: '20px' }}>
      <h1>Подключение к тренажёру</h1>

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '16px' }}>
          <label htmlFor="apiUrl" style={{ display: 'block', marginBottom: '8px' }}>
            Адрес API:
          </label>
          <input
            id="apiUrl"
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="http://localhost:3001"
            style={{ width: '100%', padding: '8px' }}
            required
          />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label htmlFor="accessCode" style={{ display: 'block', marginBottom: '8px' }}>
            Код доступа:
          </label>
          <input
            id="accessCode"
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="DEMO-A6"
            style={{ width: '100%', padding: '8px' }}
            required
          />
        </div>

        <button
          type="submit"
          disabled={isConnecting}
          style={{ padding: '10px 20px', cursor: isConnecting ? 'not-allowed' : 'pointer' }}
        >
          {isConnecting ? 'Подключение...' : 'Подключиться'}
        </button>
      </form>

      {error && (
        <p style={{ color: 'red', marginTop: '16px' }}>{error}</p>
      )}
    </main>
  );
}