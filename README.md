# Telegraph Protocol Season II · Part 2 — Mission 17 (Healthcare & Life Sciences)

Complete V2 Miner Suite, Closed-World V2 YAML Schema Validator, **`ENTITY_EXTRACTION` (`abi: lora-v2`) Evaluator Adapter**, and Zero-Leakage Evaluation Pool Methodology for **Mission 17 — Healthcare & Life Sciences (`telegraphprotocol/bounties#267`)**.

## 1. Four Mission 17 V2 Miners (10 Canonical Intents, 9 Endpoints)

All four miner slugs were verified unused (`HTTP 404 miner not found`) on Telegraph devnode prior to authoring, and every YAML descriptor under `yamls/` declares explicit V2 `intent_mapping` paths and passes strict closed-world schema validation against the 136 canonical Telegraph V2 intents (`catalog/canonical-intents.json`).

| Miner Slug | Endpoints | Canonical Intents Served | Healthcare & Life Sciences Capabilities |
|---|---|---|---|
| `devtino-pubmed-evidence` | `/clinical-papers`, `/evidence-synthesis`, `/clinical-claim-check` | `ACADEMIC_SEARCH_GENERAL`, `RESEARCH_SYNTHESIS_GENERAL`, `FACT_CHECK_GENERAL` | Europe PMC / MEDLINE + OpenAlex inverted-index abstract reconstruction, formal retraction exclusion (`isRetracted='Y'`), peer-review decision-letter & `.s001` supplement filtering, RCT vs observational cohort separation, and WHO/CDC public-health denominator comparability auditing. |
| `devtino-clinical-trials` | `/trials`, `/trial-entities` | `RESEARCH_QUERY_GENERAL`, `ENTITY_EXTRACTION_GENERAL` | ClinicalTrials.gov API v2 + dated US/UK/Germany Phase II & Phase III multi-registry landscape comparison (`NCT`, `EUCT`, `ISRCTN`), post-Brexit UK ISRCTN vs EU CTIS jurisdiction guidance, `TERMINATED` trial status-change alerts, and 0-indexed `[start, end)` character-offset biomedical entity extraction. |
| `devtino-fda-medsafety` | `/drug-label`, `/med-safety-qa` | `WEB_SEARCH_GENERAL`, `TEXT_SUMMARIZATION_GENERAL`, `QUESTION_ANSWERING_GENERAL` | Official US FDA DailyMed SPL vs EU EMA Centralised SmPC monograph comparison (indications, Boxed Warning vs Section 4.3/4.4 contraindications, revision dates), ISMP high-alert LASA disambiguation (`hydralazine` vs `hydroxyzine`, `metoprolol succinate` ER vs `tartrate` IR, `Ozempic`/`Wegovy`/`Rybelsus`), accredited public diagnostic directory comparison, and patient-specific prescribing blocks. |
| `devtino-biomed-genomics` | `/biomed-extract`, `/gene-discovery` | `CONTENT_EXTRACTION_GENERAL`, `TEXT_CLASSIFICATION_GENERAL` | Human reference gene & variant discovery anchored to `GRCh38.p14` (`TCF7L2`, `BRCA1`, `APOE`, `PCSK9`, `EGFR` across HGNC, NCBI Gene, Ensembl, UniProtKB, ClinVar/GWAS Catalog), dual biomedical + general-document field extraction (passing general `CONTENT_EXTRACTION_GENERAL` validator probes), and study-design / computational-vs-measured evidence classification. |

## 2. Track 2 Evaluator Adapter — `ENTITY_EXTRACTION` (`abi: lora-v2`)

Targets the **`ENTITY_EXTRACTION`** (`class: judgment`, child `ENTITY_EXTRACTION_GENERAL`, `used_by_missions: ["healthcare-life-sciences"]`) Mission 17 family, which currently has **zero active champion and zero prior adapter registrations (`entries=0`)** on Telegraph devnode alongside an active bound Evaluation Pool snapshot (`167` eligible rows across `3` submitters).

- **Foundation Identity (`foundation_hash`):** `ec915083f2861de46875bfafee1a9c93070d81d71a91cb22689a4adb4705b726` (`minicheck-deberta-v3-large`, `full-ft-ref-v4-seed1`, 512 tokens)
- **Tokenizer SHA-256 (`tokenizer_hash`):** `8bfb874b90f3b3ea9481289bf351eef77462f0935f526ea107f53789708cc5d4`
- **Classification Head Provenance:** Initialized directly from official released `head.safetensors` (`sha256: 23ce7d5588acea643b4bb7f2f2aae0dd5821b1f219ceb4807793d931728c9aff`)
- **LoRA Configuration:** `rank=8`, `alpha=16.0`, `target_modules=["attn.query", "attn.value"]`, `98` contiguous `F32` tensors (`3,163,136` bytes)
- **Stage-1 Validated Artifact:** `evaluator-adapter/artifacts/ENTITY_EXTRACTION_lora_v2.safetensors`
- **SHA-256:** `a2b3200c061c66dc1db7656c76a0a98ace3a0e7c8339297b145c0e7013687017`
- **Ethereum Keccak-256 (`wasmHash`):** `0x648da9c73c378f53bb07abc5a7a148fea663fb360af99ce419ec5f93288c9cd4`

## 3. Reproducible Verification

Requires Node.js 20+ and Python 3.10+:

```bash
npm install
npm run validate:yamls
npm run build:adapter
npm run verify:adapter
python evaluator-adapter/train_entity_extraction_lora_v2.py --check-only
npm test
```

To render deployment-ready V2 YAMLs with your live Cloudflare Worker or HTTPS reverse-proxy origin and compute LF-normalized `yamlHash` digests for `registerMiner`:

```bash
node scripts/render-yamls.mjs --base-url <YOUR_DEPLOYED_HTTPS_ORIGIN>
```

## 4. Clinical & Research Safety Notice

MIT License. All literature syntheses, trial registry snapshots, US FDA / EU EMA medicine monograph comparisons, genomic annotations, and public facility listings are research decision-support outputs derived from public registries. They do not replace clinical judgment, diagnose conditions, match patients to trials, prescribe treatments, or provide patient-specific dosing instructions.
