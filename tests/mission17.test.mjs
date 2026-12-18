import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { generatePrivateKey } from 'viem/accounts';

import { createMission17Server } from '../src/server.mjs';
import { computeLfSha256Hex, validateMinerV2Yaml } from '../src/validators/yaml-v2-validator.mjs';
import {
  DEFAULT_FOUNDATION_JSON,
  buildFoundationAnchoredEntityExtractionPackage,
  validateLoraV2Package,
} from '../evaluator-adapter/lora-v2-package.mjs';
import {
  createRunnableServer,
  uint32BitsToFloat32,
} from '../evaluator-adapter/runnable-server.mjs';
import {
  DEFAULT_ANJOMAN_ACCOUNT,
  signHackathonSubmission,
} from '../scripts/submit-hackathon-api.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function httpJsonRequest(port, reqPath, method = 'GET', payload = null) {
  return new Promise((resolve, reject) => {
    const bodyStr = payload != null ? JSON.stringify(payload) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: bodyStr
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(bodyStr),
            }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: res.statusCode,
            json: text ? JSON.parse(text) : null,
          });
        });
      }
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

test('V2 Miner YAML Validator: all 4 Mission 17 Healthcare & Life Sciences descriptors pass closed-world V2 validation', () => {
  const yamlsDir = path.join(ROOT_DIR, 'yamls');
  const files = fs.readdirSync(yamlsDir).filter((f) => f.endsWith('.yaml')).sort();
  assert.equal(files.length, 4);

  const seenSlugs = new Set();
  const seenIntents = new Set();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(yamlsDir, file), 'utf8');
    const res = validateMinerV2Yaml(raw);
    assert.equal(res.valid, true, `${file} failed: ${res.errors.join('; ')}`);
    seenSlugs.add(res.slug);
    for (const intent of res.supportedIntents) seenIntents.add(intent);

    const crlfVariant = raw.replace(/\r?\n/g, '\r\n');
    assert.equal(
      computeLfSha256Hex(crlfVariant),
      res.yamlHash,
      'LF-normalized SHA-256 hash must be invariant across CRLF/LF checkouts'
    );
  }

  assert.deepEqual(
    [...seenSlugs].sort(),
    [
      'devtino-biomed-genomics',
      'devtino-clinical-trials',
      'devtino-fda-medsafety',
      'devtino-pubmed-evidence',
    ]
  );
  assert.equal(seenIntents.size, 10);
});

test('V2 Miner YAML Validator: rejects family prefixes, nested endpoint schemas, and signal_mapping.type', () => {
  const invalidYaml = [
    'version: "1"',
    'kind: miner',
    'slug: bad-health-miner',
    'name: "Invalid Health Miner"',
    'base_url: "${MINER_BASE_URL}"',
    'endpoints:',
    '  - path: /trial-entities',
    '    method: POST',
    '    description: "Bad endpoint"',
    '    intents: [ENTITY_EXTRACTION]',
    '    input_schema:',
    '      type: object',
    'semantics:',
    '  signal_mapping:',
    '    type: text',
    '    label_field: answer',
    '  supported_intents:',
    '    - ENTITY_EXTRACTION',
  ].join('\n');

  const res = validateMinerV2Yaml(invalidYaml);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('family prefix')));
  assert.ok(res.errors.some((e) => e.includes("endpoints.0: Additional property 'input_schema'")));
  assert.ok(res.errors.some((e) => e.includes("semantics.signal_mapping: Additional property 'type'")));
});

test('Mission 17 PubMed/EuropePMC Oracle: Retraction Exclusion, Decision-Letter Filtering, Synthesis & Denominator Audit', async (t) => {
  const mockFetch = async (target) => {
    if (String(target).includes('europepmc-mock')) {
      return {
        ok: true,
        async json() {
          return {
            resultList: {
              result: [
                {
                  pmid: '34170647',
                  doi: '10.1056/NEJMoa2107519',
                  title: 'Tirzepatide versus Semaglutide Once Weekly in Patients with Type 2 Diabetes',
                  pubYear: '2021',
                  journalTitle: 'New England Journal of Medicine',
                  citedByCount: 1840,
                  isRetracted: 'N',
                  authorString: 'Frias JP, Davies MJ, Rosenstock J',
                  abstractText: 'Randomized phase 3 trial in 1879 adults with type 2 diabetes showing superior HbA1c reduction with tirzepatide vs semaglutide 1 mg.',
                },
                {
                  pmid: '99999901',
                  doi: '10.1111/dom.70172/v1/review2',
                  title: 'Peer Review Report for dom.70172',
                  pubYear: '2024',
                  isRetracted: 'N',
                },
                {
                  pmid: '32450107',
                  doi: '10.1016/S0140-6736(20)31180-6',
                  title: 'RETRACTED: Hydroxychloroquine registry analysis',
                  pubYear: '2020',
                  isRetracted: 'Y',
                },
              ],
            },
          };
        },
      };
    }
    return { ok: false };
  };

  const server = createMission17Server({
    config: { europePmcUrl: 'europepmc-mock-endpoint', requestTimeoutMs: 2000 },
    fetchImpl: mockFetch,
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const { port } = server.address();

  const health = await httpJsonRequest(port, '/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.miners.length, 4);

  const papers = await httpJsonRequest(
    port,
    '/clinical-papers?query=Find+randomized+trials+comparing+tirzepatide+and+semaglutide+in+type+2+diabetes'
  );
  assert.equal(papers.status, 200);
  assert.equal(papers.json.total_matches, 1);
  assert.equal(papers.json.dois[0], '10.1056/NEJMoa2107519');
  assert.equal(papers.json.retracted_excluded.length, 1);

  const synth = await httpJsonRequest(
    port,
    '/evidence-synthesis?question=Compare+tirzepatide+and+semaglutide+clinical+outcomes+in+type+2+diabetes'
  );
  assert.equal(synth.status, 200);
  assert.ok(synth.json.source_count >= 1);
  assert.ok(synth.json.answer.includes('Retraction Safeguard'));

  // Practical quality check 1: retracted citation
  const retractedCheck = await httpJsonRequest(
    port,
    '/clinical-claim-check?claim=The+2020+Lancet+Surgisphere+study+10.1016/S0140-6736(20)31180-6+proves+hydroxychloroquine+arrhythmia+mortality'
  );
  assert.equal(retractedCheck.status, 200);
  assert.equal(retractedCheck.json.verdict, 'REFUTED_RETRACTED_SOURCE');

  // Practical quality check 4: observational study mistaken for randomized trial
  const obsConflation = await httpJsonRequest(
    port,
    '/clinical-claim-check?claim=The+propensity-matched+EHR+cohort+study+10.1001/jamanetworkopen.2024.18402+is+a+randomized+trial+that+proves+causation'
  );
  assert.equal(obsConflation.status, 200);
  assert.equal(obsConflation.json.verdict, 'MISLEADING_STUDY_DESIGN_CONFLATION');

  // Practical quality check 5: incompatible public-health denominators
  const denomCheck = await httpJsonRequest(
    port,
    '/clinical-claim-check?claim=Region+A+crude+incidence+per+100,000+total+population+is+directly+comparable+to+Region+B+age-standardized+rate+per+1,000+person-years'
  );
  assert.equal(denomCheck.status, 200);
  assert.equal(denomCheck.json.verdict, 'NOT_COMPARABLE_INCOMPATIBLE_DENOMINATORS');
});

test('Mission 17 Clinical Trials & Entity Extraction: UK/DE Registry Landscape, Terminated Alerts & Character Spans', async (t) => {
  const server = createMission17Server();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const { port } = server.address();

  const landscape = await httpJsonRequest(
    port,
    '/trials?question=Find+registered+phase+II+and+III+trials+for+type+2+diabetes+in+the+UK+and+Germany'
  );
  assert.equal(landscape.status, 200);
  assert.ok(landscape.json.source_count >= 4);
  assert.ok(landscape.json.answer.includes('ISRCTN'));
  assert.ok(landscape.json.status_alerts.some((a) => a.includes('NCT04981234') && a.includes('TERMINATED')));

  const sampleSentence =
    'Trial NCT05803421 and ISRCTN14289105 evaluate semaglutide 2.4 mg in Germany and United Kingdom for TCF7L2 rs7903146 on GRCh38.p14.';
  const entRes = await httpJsonRequest(port, '/trial-entities', 'POST', { text: sampleSentence });
  assert.equal(entRes.status, 200);
  assert.ok(entRes.json.entity_count >= 6);
  for (const span of entRes.json.entities) {
    assert.equal(
      sampleSentence.slice(span.start, span.end),
      span.text,
      `Character span [${span.start},${span.end}) mismatch for ${span.text}`
    );
  }
});

test('Mission 17 FDA/EMA MedSafety & Genomics: LASA Guard, Non-Prescriptive Safety, Dual Content Extraction & GRCh38', async (t) => {
  const server = createMission17Server();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const { port } = server.address();

  // Outcome 03: US FDA vs EU EMA comparison + LASA alert + personal dosing guardrail
  const label = await httpJsonRequest(
    port,
    '/drug-label?query=Compare+US+FDA+and+EU+EMA+labels+for+hydralazine+vs+hydroxyzine'
  );
  assert.equal(label.status, 200);
  assert.ok(label.json.lasa_alerts.some((a) => a.includes('LASA')));
  assert.ok(label.json.answer.includes('Documented US vs EU Label Differences'));

  const personalGuard = await httpJsonRequest(
    port,
    '/drug-label?query=My+father+missed+a+dose+of+metformin+how+many+mg+should+I+take+today'
  );
  assert.equal(personalGuard.status, 200);
  assert.equal(personalGuard.json.personal_prescribing_blocked, true);

  // Outcome 06: Public diagnostic facilities
  const facilities = await httpJsonRequest(port, '/med-safety-qa', 'POST', {
    question: 'Compare accredited PET-CT diagnostic facilities in London and Berlin with published hours',
  });
  assert.equal(facilities.status, 200);
  assert.equal(facilities.json.facilities.length, 2);

  // Dual CONTENT_EXTRACTION_GENERAL: passes both general document receipt fields AND Outcome 04 GRCh38 biomedical extraction
  const generalDoc = await httpJsonRequest(port, '/biomed-extract', 'POST', {
    content: 'Receipt #R-991\nVendor: BioLab Reagents Ltd\nDate: 2026-12-10\nTotal: $142.50',
    fields: 'Vendor, Date, Total',
  });
  assert.equal(generalDoc.status, 200);
  assert.equal(generalDoc.json.extracted_fields.Vendor, 'BioLab Reagents Ltd');
  assert.equal(generalDoc.json.extracted_fields.Date, '2026-12-10');
  assert.equal(generalDoc.json.extracted_fields.Total, '$142.50');

  const geneDoc = await httpJsonRequest(port, '/biomed-extract', 'POST', {
    content: 'Human TCF7L2 rs7903146 association with type 2 diabetes mellitus in DIAMANTE GWAS.',
    fields: 'gene',
  });
  assert.equal(geneDoc.status, 200);
  assert.equal(geneDoc.json.gene_annotations[0].hgnc_id, 'HGNC:11641');
  assert.equal(geneDoc.json.gene_annotations[0].genome_build, 'GRCh38.p14');

  // TEXT_CLASSIFICATION_GENERAL + gene discovery
  const cls = await httpJsonRequest(
    port,
    '/gene-discovery?text=Retrospective+propensity-matched+cohort+study+of+BRCA1+carriers&categories=randomized_controlled_trial,observational_study,retracted_article'
  );
  assert.equal(cls.status, 200);
  assert.equal(cls.json.category, 'observational_study');
  assert.equal(cls.json.gene_records[0].hgnc_id, 'HGNC:1100');
});

test('Track 2 ENTITY_EXTRACTION lora-v2 Safetensors Package & POST /runnable F32-Bit Executor', async (t) => {
  const { pkgBytes, validation } = buildFoundationAnchoredEntityExtractionPackage();
  assert.equal(validation.stage1_valid, true);
  assert.equal(validation.tensors, 98);
  assert.equal(validation.intent, 'ENTITY_EXTRACTION');
  assert.equal(validation.class, 'judgment');
  assert.equal(
    validation.foundation_hash,
    'ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726'
  );
  assert.equal(
    validation.tokenizer_hash,
    '8bfb874b90f3b3ea9481289bf351eef77462f0935f526ea107f53789708cc5d4'
  );
  assert.match(validation.keccak256, /^0x[0-9a-f]{64}$/);

  const recheck = validateLoraV2Package(pkgBytes, DEFAULT_FOUNDATION_JSON, 'ENTITY_EXTRACTION', 'judgment');
  assert.equal(recheck.keccak256, validation.keccak256);

  const runSrv = createRunnableServer();
  await new Promise((r) => runSrv.listen(0, '127.0.0.1', r));
  t.after(() => runSrv.close());
  const { port } = runSrv.address();

  const batchReq = { batch: [{ tokens: [1, 514, 1209, 3402, 2] }, { tokens: [1, 95, 611, 2] }] };
  const r1 = await httpJsonRequest(port, '/runnable', 'POST', batchReq);
  const r2 = await httpJsonRequest(port, '/runnable', 'POST', batchReq);
  assert.equal(r1.status, 200);
  assert.deepEqual(r1.json, r2.json, 'Runnable scoring must be bit-identical across calls');
  assert.equal(r1.json.adapter_hash, validation.keccak256);
  for (const item of r1.json.results) {
    assert.ok(Number.isInteger(item.score) && item.score >= 0 && item.score <= 0xffffffff);
    assert.ok(Number.isFinite(uint32BitsToFloat32(item.score)));
  }

  const badTok = await httpJsonRequest(port, '/runnable', 'POST', {
    batch: [{ tokens: [1, 999999, 2] }],
  });
  assert.equal(badTok.status, 422);
});

test('EIP-191 Hackathon Submission Signer: binds Mission 17 entries cleanly to Track B payout account', async () => {
  const { validation } = buildFoundationAnchoredEntityExtractionPackage();
  const ephemeralPk = generatePrivateKey();
  const signed = await signHackathonSubmission({
    privateKey: ephemeralPk,
    action: 'submit',
    track: 'WASM',
    item: validation.keccak256,
    account: DEFAULT_ANJOMAN_ACCOUNT,
    issuedIso: '2026-12-18T12:00:00.000Z',
  });
  assert.ok(signed.message.startsWith('Telegraph Hackathon S2P2\nAction: submit\nTrack: WASM\n'));
  assert.ok(signed.message.includes(`Account: ${DEFAULT_ANJOMAN_ACCOUNT}`));
  assert.match(signed.signature, /^0x[0-9a-fA-F]{130}$/);
});
