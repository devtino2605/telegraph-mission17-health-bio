import { loadRuntimeConfig } from './config.mjs';
import {
  handleClinicalPapers,
  handleEvidenceSynthesis,
  handleClinicalClaimCheck,
} from './miners/pubmed-evidence.mjs';
import {
  handleClinicalTrialsLandscape,
  handleTrialAndBiomedEntityExtraction,
} from './miners/clinical-trials.mjs';
import {
  handleDrugLabelLookup,
  handleMedicineAndServiceQa,
} from './miners/fda-medsafety.mjs';
import {
  handleBiomedContentExtraction,
  handleBiomedAndGeneralClassification,
} from './miners/biomed-genomics.mjs';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json; charset=utf-8',
};

export async function dispatchMission17Request(method, pathname, queryObj = {}, bodyObj = {}, runtime = {}) {
  if (method === 'OPTIONS') {
    return { status: 204, headers: CORS_HEADERS, body: null };
  }

  const merged = { ...queryObj, ...(bodyObj && typeof bodyObj === 'object' ? bodyObj : {}) };

  if (pathname === '/' || pathname === '/health') {
    return {
      status: 200,
      headers: CORS_HEADERS,
      body: {
        ok: true,
        service: 'telegraph-mission17-health-bio',
        version: '2.0.0',
        miners: [
          'devtino-pubmed-evidence',
          'devtino-clinical-trials',
          'devtino-fda-medsafety',
          'devtino-biomed-genomics',
        ],
        endpoints: [
          '/clinical-papers',
          '/evidence-synthesis',
          '/clinical-claim-check',
          '/trials',
          '/trial-entities',
          '/drug-label',
          '/med-safety-qa',
          '/biomed-extract',
          '/gene-discovery',
        ],
      },
    };
  }

  let result;
  switch (pathname) {
    case '/clinical-papers':
      result = await handleClinicalPapers(merged, runtime);
      break;
    case '/evidence-synthesis':
      result = await handleEvidenceSynthesis(merged, runtime);
      break;
    case '/clinical-claim-check':
      result = await handleClinicalClaimCheck(merged, runtime);
      break;
    case '/trials':
      result = await handleClinicalTrialsLandscape(merged, runtime);
      break;
    case '/trial-entities':
      result = await handleTrialAndBiomedEntityExtraction(merged);
      break;
    case '/drug-label':
      result = await handleDrugLabelLookup(merged, runtime);
      break;
    case '/med-safety-qa':
      result = await handleMedicineAndServiceQa(merged, runtime);
      break;
    case '/biomed-extract':
      result = await handleBiomedContentExtraction(merged);
      break;
    case '/gene-discovery':
      result = await handleBiomedAndGeneralClassification(merged);
      break;
    default:
      result = { status: 404, body: { error: `Unknown endpoint: ${pathname}` } };
  }

  return {
    status: result.status,
    headers: CORS_HEADERS,
    body: result.body,
  };
}

export default {
  async fetch(request, env = {}) {
    const parsed = new URL(request.url);
    const queryObj = Object.fromEntries(parsed.searchParams.entries());
    let bodyObj = {};
    if (request.method === 'POST') {
      try {
        bodyObj = await request.json();
      } catch {
        bodyObj = {};
      }
    }
    const cfg = loadRuntimeConfig({
      europePmcUrl: env.EUROPE_PMC_URL,
      openalexWorksUrl: env.OPENALEX_WORKS_URL,
      crossrefWorksUrl: env.CROSSREF_WORKS_URL,
      clinicalTrialsV2Url: env.CLINICAL_TRIALS_V2_URL,
      openFdaLabelUrl: env.OPENFDA_LABEL_URL,
      openFdaEventUrl: env.OPENFDA_EVENT_URL,
    });
    const out = await dispatchMission17Request(request.method, parsed.pathname, queryObj, bodyObj, { config: cfg });
    return new Response(out.body == null ? null : JSON.stringify(out.body), {
      status: out.status,
      headers: out.headers,
    });
  },
};
