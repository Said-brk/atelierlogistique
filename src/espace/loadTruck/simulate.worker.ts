// Simulations « Charger le camion » hors du thread principal : un résultat posté par chargement, au fil de l'eau.
import { simulate, type SimulateInput } from './simulate';

self.onmessage = (e: MessageEvent<{ jobs: SimulateInput[] }>) => {
  const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
  for (const job of e.data.jobs) {
    try { post({ code: job.code, sim: simulate(job) }); } catch (err) { post({ code: job.code, error: err instanceof Error ? err.message : String(err) }); }
  }
  post({ done: true });
};
