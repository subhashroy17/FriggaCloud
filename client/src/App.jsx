import { useEffect, useState } from 'react';

const statusMessages = {
  checking: 'Checking API connection…',
  connected: 'API connected',
  unavailable: 'API unavailable. Start the server and try again.',
};

export default function App() {
  const [status, setStatus] = useState('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkApi() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Health endpoint returned ${response.status}`);
        }

        const health = await response.json();
        setStatus(health.status === 'ok' ? 'connected' : 'unavailable');
      } catch (error) {
        if (error.name !== 'AbortError') {
          setStatus('unavailable');
        }
      }
    }

    checkApi();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setStatus('checking');
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="setup-card">
      <h1>Issue Tracker</h1>
      <p>Track bugs and follow them through to resolution.</p>
      <div className="connection">
        <p role="status" data-state={status}>{statusMessages[status]}</p>
        {status === 'unavailable' && (
          <button type="button" onClick={retry}>Retry</button>
        )}
      </div>
    </main>
  );
}
