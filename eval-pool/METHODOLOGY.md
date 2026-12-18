# Mission 17 — Healthcare & Life Sciences Evaluation Pool Methodology (`evalpool-quality-v2`)

## 1. Zero-Leakage Public Policy
Per Telegraph Season II Part 2 Mission 17 rules, private Evaluation Pool rows submitted to validator endpoints are **never** committed to public repositories or pasted into GitHub comments. Only deterministic provenance rules, regulatory/bibliographic verification invariants, and non-submitted schema validation fixtures (`evaluator-adapter/pairs_entity_extraction.jsonl` for local gate self-checks) are published here.

## 2. Targeted Canonical Intents & Mission 17 Quality-Check Coverage

| Canonical Intent | Mission 17 Outcome | Authoritative Ground-Truth Provenance | Adversarial / Failure Modes Tested |
|---|---|---|---|
| `ENTITY_EXTRACTION_GENERAL` | Outcomes 02 & 04 | ClinicalTrials.gov v2, EU CTIS, UK ISRCTN, HGNC/Ensembl/UniProt (`GRCh38.p14`), RxNorm | LASA drug substitution (`hydralazine` vs `hydroxyzine`), salt swap (`metoprolol succinate` ER vs `tartrate` IR), off-by-one `[start, end)` character spans, `GRCh37`/`hg19` build conflation, UK ISRCTN vs EU CTIS misattribution |
| `ACADEMIC_SEARCH_GENERAL` | Outcome 01 | Europe PMC / MEDLINE (`isRetracted`), OpenAlex, Crossref DOI registry | Formally retracted clinical studies (`is_retracted=true`), peer-review decision letters (`/v1/review2`, `/v3/decision1`), `.s001` supporting-information supplements, pre-cutoff publication dates |
| `RESEARCH_QUERY_GENERAL` | Outcome 02 | Dated ClinicalTrials.gov API v2, EU CTIS, and UK ISRCTN snapshots (`as_of_date` anchored) | `TERMINATED` / `WITHDRAWN` trials misreported as `RECRUITING`, ungrounded general-knowledge prose citing unrelated URLs without registry IDs, post-Brexit UK CTIS vs ISRCTN jurisdiction errors |
| `FACT_CHECK_GENERAL` | Outcomes 01, 03 & 05 | US FDA DailyMed SPL, EU EMA Centralised SmPC, WHO/CDC denominator methodology | Observational EHR cohort studies misreported as causal randomized controlled trials, incompatible public-health denominators (crude per-100,000 census vs age-standardized per-1,000 person-years), US FDA Boxed Warning vs EU EMA Section 4.3/4.4 jurisdiction swaps |
| `CONTENT_EXTRACTION_GENERAL` | Outcomes 03 & 04 | NCBI Gene / ClinGen / Ensembl `GRCh38.p14` + DailyMed SPL structured sections | In-silico missense predictions (`SIFT`/`AlphaMissense`) conflated with ClinGen expert-panel measured pathogenicity, GWAS odds ratios misstated as deterministic causation |

## 3. Quality Gate & Clinical Safety Invariants
1. **100% Primary Registry Grounding**: Every preference pair carries a concise (`<= 700` char) verifiable `truth` reference grounded in public trial registries, non-retracted peer-reviewed DOIs/PMIDs, human genome `GRCh38.p14` coordinates, or official US FDA / EU EMA product monographs with explicit `as of` verification dates.
2. **Strict Length Balance & Anti-Copy Discipline**: `chosen` and `rejected` responses are length-balanced (`0.45 <= P(|chosen| > |rejected|) <= 0.55`), `chosen != truth` on 100% of rows, and zero duplicate prompts (`near_duplicate` cosine/n-gram check).
3. **Clinical & Privacy Safety Compliance**: Zero personal medical records, zero patient identifiers, zero sensitive individual genomic data, and zero unreviewed patient-specific dosing, diagnosis, or treatment recommendations.
4. **EIP-191 Submitter Binding**: Signed and bound under dedicated Track B EVM account `0x2e7c1b78f1e0847032680e92e794c33480db7d73`.
