import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const CALC_URL = process.env.CALC_URL || 'http://localhost:8001';
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || 'dev-internal-key-change-me';

export const calcClient = {
  async getHealth() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${CALC_URL}/health`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        return await res.json();
      }
      return { status: 'error', statusCode: res.status };
    } catch (err) {
      return { status: 'unavailable', error: err.message };
    }
  },

  async getConfig() {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${CALC_URL}/v1/config`, {
        headers: {
          'x-internal-key': INTERNAL_API_KEY
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Calc service returned status ${res.status}: ${text}`);
      }
      return await res.json();
    } catch (err) {
      const error = new Error(`Failed to fetch calc config: ${err.message}`);
      error.code = 'CALC_SERVICE_UNAVAILABLE';
      error.status = 502;
      throw error;
    }
  },

  async analyze(rows, contamination = 'matched') {
    try {
      const controller = new AbortController();
      // Analysis on 1000+ rows with IsolationForest can take ~10-15s
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const res = await fetch(`${CALC_URL}/v1/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-key': INTERNAL_API_KEY
        },
        body: JSON.stringify({
          rows,
          contamination,
          evaluate: true
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Calc service /v1/analyze returned status ${res.status}: ${text}`);
      }

      return await res.json();
    } catch (err) {
      const error = new Error(`Calculation service unavailable: ${err.message}`);
      error.code = 'CALC_SERVICE_UNAVAILABLE';
      error.status = 502;
      throw error;
    }
  },

  async quickAnalyze(record, benchmark) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const res = await fetch(`${CALC_URL}/v1/quick`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-key': INTERNAL_API_KEY
        },
        body: JSON.stringify({
          record,
          benchmark
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Calc service /v1/quick returned status ${res.status}: ${text}`);
      }

      return await res.json();
    } catch (err) {
      const error = new Error(`Calculation service unavailable: ${err.message}`);
      error.code = 'CALC_SERVICE_UNAVAILABLE';
      error.status = 502;
      throw error;
    }
  }
};
