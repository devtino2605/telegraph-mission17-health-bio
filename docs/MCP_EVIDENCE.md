# Mission 17 — Telegraph Engine & MCP Clinical Evidence Benchmark (`epoch_id: 215`)

## 1. Live Telegraph Network Request & Escrow Receipt
- **Authenticated Anjoman EVM Account**: `0x439c3e5c62eEc7F98c485194Ea080F6b21c1C602`
- **Network / Epoch**: Telegraph Testnet (`chain_id: 11155111`, `epoch_id: 215`, `rail: escrow`)
- **Timestamp**: `2026-12-18T03:33:48.967Z`
- **Intent**: `ACADEMIC_SEARCH_GENERAL`
- **Query**: `Find randomized clinical trials comparing semaglutide and tirzepatide for adults with type 2 diabetes since 2023.`
- **Routed Top Miner**: `arxiv-preprint-search` (`miner_id: 6364`, `served_rank: 1`, `cost_usd: 0.01`, `amount_uusdc: 10000`, `duration_ms: 2309`)
- **`receipt_hash`**: `0xfc542f3be96f3e8690f3980f09447a6e009764a9f537499722af15b0a24d7081`
- **`signal_hash`**: `0xb04cd434ddba659516235d2d9a9ff400899029868b6c0f1a25e4781d02946680`
- **`raw_sha256`**: `29630d36b8749a054e18bd8f7e8d2837506f4a1541e39eb22cee19616adc5443`

## 2. Reproducible Network Quality Gap Identified
The rank-1 specialist miner (`arxiv-preprint-search`, `id: 6364`) returned:
- `verdict`: `"not_found"` (`total_matches: 0`)
- `field_status`: `{"answer": "ok", "paper_titles": "missing", "dois": "missing", "total_matches": "ok", "brief": "missing"}`
- `answer`: `"arXiv returned no paper for \"semaglutide tirzepatide type diabetes randomized clinical trial\"."`

Because `arXiv` indexes physics/CS/math preprints rather than PubMed / Europe PMC / MEDLINE peer-reviewed clinical journals, clinical evidence queries fail with `total_matches: 0` and `missing` DOI arrays.

## 3. How Mission 17 V2 Miners & Evaluation Contributions Close This Gap
- **Live HTTPS Deployment (`HTTP 200` + Anjoman `/registrations/validate` `valid: true`)**: `https://telegraph-v2-miners-trackb.hoaicoder0503.workers.dev`
- **`devtino-pubmed-evidence`**: Queries Europe PMC / MEDLINE and OpenAlex clinical works, reconstructs inverted-index abstracts, excludes `is_retracted=true` publications, strips `.s001` supporting files and peer-review decision letters, and separates randomized controlled trials (e.g., SURPASS-2 `10.1056/NEJMoa2107519`) from observational cohorts.
- **Live Admitted Evaluation Pool Material (`20/20` Mission 17 rows admitted, `40/40` total across Missions 17 & 18)**: `https://devnode.telegraphprotocol.com/api/evalpool/submissions/mine?submitter=0x439c3e5c62eEc7F98c485194Ea080F6b21c1C602&limit=500`
- **Live `ENTITY_EXTRACTION` `lora-v2` Runnable F32-Bit Batch Executor**: `https://telegraph-v2-miners-trackb.hoaicoder0503.workers.dev/runnable/entity-extraction`
