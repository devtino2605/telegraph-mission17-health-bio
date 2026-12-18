import fs from 'node:fs';
import path from 'node:path';

/**
 * Runtime configuration loader for Mission 17 Healthcare & Life Sciences Miners.
 * Upstream endpoints and deployment origins are loaded from environment variables
 * or an optional local JSON config file (UPSTREAM_CONFIG_PATH).
 */
export function loadRuntimeConfig(overrides = {}) {
  let fileCfg = {};
  const cfgPath = overrides.configPath || process.env.UPSTREAM_CONFIG_PATH;
  if (cfgPath && fs.existsSync(cfgPath)) {
    fileCfg = JSON.parse(fs.readFileSync(path.resolve(cfgPath), 'utf8'));
  }

  return {
    port: Number(overrides.port || process.env.PORT || 8797),
    runnablePort: Number(overrides.runnablePort || process.env.RUNNABLE_PORT || 8798),
    minerBaseUrl: overrides.minerBaseUrl || process.env.MINER_BASE_URL || fileCfg.minerBaseUrl || '',
    docsRepositoryUrl: overrides.docsRepositoryUrl || process.env.MINER_DOCS_REPO_URL || fileCfg.docsRepositoryUrl || '',
    europePmcUrl: overrides.europePmcUrl || process.env.EUROPE_PMC_URL || fileCfg.europePmcUrl || '',
    openalexWorksUrl: overrides.openalexWorksUrl || process.env.OPENALEX_WORKS_URL || fileCfg.openalexWorksUrl || '',
    crossrefWorksUrl: overrides.crossrefWorksUrl || process.env.CROSSREF_WORKS_URL || fileCfg.crossrefWorksUrl || '',
    clinicalTrialsV2Url: overrides.clinicalTrialsV2Url || process.env.CLINICAL_TRIALS_V2_URL || fileCfg.clinicalTrialsV2Url || '',
    openFdaLabelUrl: overrides.openFdaLabelUrl || process.env.OPENFDA_LABEL_URL || fileCfg.openFdaLabelUrl || '',
    openFdaEventUrl: overrides.openFdaEventUrl || process.env.OPENFDA_EVENT_URL || fileCfg.openFdaEventUrl || '',
    telegraphNodeUrl: overrides.telegraphNodeUrl || process.env.TELEGRAPH_NODE_URL || fileCfg.telegraphNodeUrl || '',
    telegraphBackendUrl: overrides.telegraphBackendUrl || process.env.TELEGRAPH_BACKEND_URL || fileCfg.telegraphBackendUrl || '',
    sepoliaRpcUrl: overrides.sepoliaRpcUrl || process.env.SEPOLIA_RPC_URL || fileCfg.sepoliaRpcUrl || '',
    sepoliaDiamond: overrides.sepoliaDiamond || process.env.SEPOLIA_DIAMOND || fileCfg.sepoliaDiamond || '0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b',
    sepoliaUsdc: overrides.sepoliaUsdc || process.env.SEPOLIA_USDC || fileCfg.sepoliaUsdc || '0xcc194e1a843B658526D0D5C431f670028582Ae17',
    payoutAccount: overrides.payoutAccount || process.env.ANJOMAN_ACCOUNT || fileCfg.payoutAccount || '0x439c3e5c62eEc7F98c485194Ea080F6b21c1C602',
    requestTimeoutMs: Number(overrides.requestTimeoutMs || process.env.REQUEST_TIMEOUT_MS || 6500),
  };
}

export async function fetchJsonWithTimeout(targetUrl, options = {}, timeoutMs = 6500, fetchImpl = globalThis.fetch) {
  if (!targetUrl || typeof fetchImpl !== 'function') return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(targetUrl, {
      ...options,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Telegraph-Mission17-HealthBio/2.0',
        ...(options.headers || {}),
      },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
