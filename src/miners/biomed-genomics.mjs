import { extractBiomedicalEntitiesWithOffsets } from './clinical-trials.mjs';

const HUMAN_GENE_REFERENCE_CATALOG = {
  TCF7L2: {
    symbol: 'TCF7L2',
    hgnc_id: 'HGNC:11641',
    ncbi_gene_id: '6934',
    ensembl_id: 'ENSG00000148737',
    uniprot_id: 'Q9NQB0',
    organism: 'Homo sapiens (NCBI:txid9606)',
    genome_build: 'GRCh38.p14',
    coordinates: 'chr10:112,950,247-113,167,678 (+)',
    key_variants: ['rs7903146 (intronic C>T risk allele)'],
    studied_condition: 'Type 2 Diabetes Mellitus susceptibility & incretin-stimulated beta-cell insulin secretion',
    evidence_tier: 'MEASURED_HUMAN_GWAS_REPLICATED (p < 5e-150 across multi-ancestry meta-analyses; per-allele OR ~1.37)',
    reference_datasets: ['GWAS Catalog GCST90018926 (DIAMANTE Multi-Ancestry T2D)', 'ClinVar / dbSNP rs7903146', 'GTEx v8 Pancreatic Islet eQTL'],
    causation_limitation:
      'Polygenic susceptibility association only (OR ~1.37 per T allele); presence of rs7903146-T is neither necessary nor sufficient to cause type 2 diabetes and must not be used for standalone diagnostic prediction.',
  },
  BRCA1: {
    symbol: 'BRCA1',
    hgnc_id: 'HGNC:1100',
    ncbi_gene_id: '672',
    ensembl_id: 'ENSG00000012048',
    uniprot_id: 'P38398',
    organism: 'Homo sapiens (NCBI:txid9606)',
    genome_build: 'GRCh38.p14',
    coordinates: 'chr17:43,044,295-43,170,245 (-)',
    key_variants: ['ClinVar ENIGMA Expert-Panel reviewed pathogenic loss-of-function variants vs VUS'],
    studied_condition: 'Hereditary Breast and Ovarian Cancer (HBOC) syndrome & homologous recombination DNA repair',
    evidence_tier: 'EXPERT_PANEL_CURATED_CLINICAL_GENETICS (ClinGen / ENIGMA 3-4 star variant classifications)',
    reference_datasets: ['ClinVar Gene:BRCA1', 'BRCA Exchange (GA4GH)', 'gnomAD v4.1 GRCh38'],
    causation_limitation:
      'Incomplete age-dependent penetrance; Variants of Uncertain Significance (VUS) and unvalidated in-silico predictions (SIFT/AlphaMissense alone) do NOT establish pathogenicity or justify clinical intervention.',
  },
  APOE: {
    symbol: 'APOE',
    hgnc_id: 'HGNC:613',
    ncbi_gene_id: '348',
    ensembl_id: 'ENSG00000130203',
    uniprot_id: 'P02649',
    organism: 'Homo sapiens (NCBI:txid9606)',
    genome_build: 'GRCh38.p14',
    coordinates: 'chr19:44,905,791-44,909,393 (+)',
    key_variants: ['rs429358 (p.Cys130Arg) + rs7412 (p.Arg176Cys) defining epsilon2/epsilon3/epsilon4 haplotypes'],
    studied_condition: 'Late-onset Alzheimer disease susceptibility and hyperlipoproteinemia type III',
    evidence_tier: 'MEASURED_HUMAN_GENETIC_ASSOCIATION (replicated cohort & case-control evidence)',
    reference_datasets: ['NIAGADS Alzheimer GenomicsDB', 'gnomAD v4.1', 'UniProtKB P02649'],
    causation_limitation:
      'APOE-e4 increases statistical lifetime risk and lowers mean age of onset across studied cohorts (with ancestry-dependent effect size differences), but is a susceptibility risk factor rather than a deterministic mendelian cause.',
  },
  PCSK9: {
    symbol: 'PCSK9',
    hgnc_id: 'HGNC:20001',
    ncbi_gene_id: '255738',
    ensembl_id: 'ENSG00000169174',
    uniprot_id: 'Q8NBP7',
    organism: 'Homo sapiens (NCBI:txid9606)',
    genome_build: 'GRCh38.p14',
    coordinates: 'chr1:55,039,476-55,064,853 (+)',
    key_variants: ['p.Tyr142Ter / p.Cys679Ter loss-of-function (protective lower LDL-C)', 'p.Ser127Arg gain-of-function (autosomal dominant hypercholesterolemia)'],
    studied_condition: 'Familial hypercholesterolemia & atherosclerotic cardiovascular disease (LDL receptor degradation)',
    evidence_tier: 'HUMAN_MENDELIAN_AND_RANDOMIZED_TARGET_VALIDATED',
    reference_datasets: ['ClinGen Familial Hypercholesterolemia VCEP', 'UK Biobank Exome Loss-of-Function Atlas', 'UniProtKB Q8NBP7'],
    causation_limitation:
      'Variant directionality is critical: gain-of-function elevates LDL-C whereas loss-of-function lowers LDL-C; computational missense scores without functional LDLR uptake assays cannot assign gain- vs loss-of-function.',
  },
  EGFR: {
    symbol: 'EGFR',
    hgnc_id: 'HGNC:3236',
    ncbi_gene_id: '1956',
    ensembl_id: 'ENSG00000146648',
    uniprot_id: 'P00533',
    organism: 'Homo sapiens (NCBI:txid9606)',
    genome_build: 'GRCh38.p14',
    coordinates: 'chr7:55,019,017-55,211,628 (+)',
    key_variants: ['Somatic exon 19 deletions', 'p.Leu858Arg (L858R)', 'p.Thr790Met (T790M acquired resistance)'],
    studied_condition: 'Non-small cell lung cancer (NSCLC) somatic oncogenic driver & TKI sensitivity',
    evidence_tier: 'SOMATIC_ONCOLOGY_BIOMARKER (CIViC / OncoKB Level 1)',
    reference_datasets: ['CIViC Gene:EGFR', 'NCI GDC / TCGA-LUAD GRCh38', 'COSMIC v100'],
    causation_limitation:
      'Somatic tumor mutations in NSCLC must not be conflated with inherited germline variants; resistance mechanisms depend on clonal evolution and biopsy assay sensitivity.',
  },
};

function parseRequestedFieldList(fieldsParam) {
  if (!fieldsParam) return [];
  if (Array.isArray(fieldsParam)) return fieldsParam.map((f) => String(f).trim()).filter(Boolean);
  return String(fieldsParam)
    .split(/[,;|]+/)
    .map((f) => f.trim())
    .filter(Boolean);
}

function extractArbitraryFieldsFromDocument(rawText, requestedFields) {
  const extracted = {};
  const lines = String(rawText || '').split(/\r?\n/);

  for (const field of requestedFields) {
    const cleanField = field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const kvRegex = new RegExp(`(?:^|\\n|\\b)${cleanField}\\s*[:=-]\\s*([^\\n;|]+)`, 'i');
    const kvMatch = String(rawText || '').match(kvRegex);
    if (kvMatch) {
      extracted[field] = kvMatch[1].trim();
      continue;
    }

    const low = field.toLowerCase();
    if (/total|amount|price|cost/.test(low)) {
      const m = String(rawText || '').match(/(?:[$€£]|USD|EUR|GBP)\s*\d+(?:,\d{3})*(?:\.\d{2})?|\b\d+\.\d{2}\s*(?:USD|EUR|GBP)\b/i);
      if (m) {
        extracted[field] = m[0].trim();
        continue;
      }
    }
    if (/date/.test(low)) {
      const m = String(rawText || '').match(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/(?:19|20)?\d{2}\b/);
      if (m) {
        extracted[field] = m[0];
        continue;
      }
    }
    if (/title|subject|heading|vendor|merchant/.test(low)) {
      const firstNonEmpty = lines.map((l) => l.trim()).find(Boolean);
      if (firstNonEmpty) {
        extracted[field] = firstNonEmpty.slice(0, 140);
        continue;
      }
    }
    if (/doi/.test(low)) {
      const m = String(rawText || '').match(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\b/);
      if (m) {
        extracted[field] = m[0];
        continue;
      }
    }
    if (/nct|trial/.test(low)) {
      const m = String(rawText || '').match(/\b(?:NCT\d{8}|EUCT-\d{4}-\d{6}-\d{2}-\d{2}|ISRCTN\d{8})\b/i);
      if (m) {
        extracted[field] = m[0].toUpperCase();
        continue;
      }
    }
    if (/gene/.test(low)) {
      const genes = Object.keys(HUMAN_GENE_REFERENCE_CATALOG).filter((g) =>
        new RegExp(`\\b${g}\\b`, 'i').test(rawText)
      );
      if (genes.length > 0) {
        extracted[field] = genes.join(', ');
        continue;
      }
    }
    extracted[field] = null;
  }
  return extracted;
}

export async function handleBiomedContentExtraction(params = {}) {
  const rawContent = String(params.content || params.text || params.query || '').trim();
  if (!rawContent) {
    return { status: 400, body: { error: 'Missing required parameter: content' } };
  }

  const requestedFields = parseRequestedFieldList(params.fields);
  const extractedFields = extractArbitraryFieldsFromDocument(rawContent, requestedFields);
  const entitiesWithOffsets = extractBiomedicalEntitiesWithOffsets(rawContent);

  const matchedGenes = Object.values(HUMAN_GENE_REFERENCE_CATALOG).filter(
    (g) =>
      new RegExp(`\\b${g.symbol}\\b`, 'i').test(rawContent) ||
      rawContent.includes(g.hgnc_id) ||
      rawContent.includes(g.ensembl_id)
  );

  const firstLine = rawContent.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || 'Structured Content Extraction';
  const title =
    extractedFields.title ||
    (matchedGenes.length > 0
      ? `Biomedical Gene & Evidence Record: ${matchedGenes.map((g) => `${g.symbol} (${g.hgnc_id}, ${g.genome_build})`).join(', ')}`
      : firstLine.slice(0, 120));

  const fieldSummary =
    requestedFields.length > 0
      ? 'Extracted Fields: ' +
        requestedFields.map((f) => `${f}=${extractedFields[f] ?? 'NOT_PRESENT'}`).join('; ') +
        '. '
      : '';

  const geneSummary =
    matchedGenes.length > 0
      ? matchedGenes
          .map(
            (g) =>
              `${g.symbol} [${g.hgnc_id} | NCBI:${g.ncbi_gene_id} | ${g.ensembl_id} | UniProt:${g.uniprot_id} | ${g.organism} | ${g.genome_build} ${g.coordinates}]: ${g.studied_condition}. Evidence: ${g.evidence_tier}. Datasets: ${g.reference_datasets.join(', ')}. Limitation: ${g.causation_limitation}`
          )
          .join('\n')
      : '';

  const formattedContent = [fieldSummary, geneSummary, geneSummary ? '' : rawContent.slice(0, 600)]
    .filter(Boolean)
    .join('\n')
    .trim();

  return {
    status: 200,
    body: {
      title,
      content: formattedContent,
      url: params.url || (matchedGenes[0] ? `NCBI-Gene:${matchedGenes[0].ncbi_gene_id}` : 'inline:document'),
      entities: entitiesWithOffsets.map((e) => `${e.type}:${e.text}`),
      brief: formattedContent.slice(0, 180),
      extracted_fields: extractedFields,
      entity_spans: entitiesWithOffsets,
      gene_annotations: matchedGenes,
      confidence: 0.95,
    },
  };
}

export async function handleBiomedAndGeneralClassification(params = {}) {
  const text = String(params.text || params.query || params.content || '').trim();
  if (!text) {
    return { status: 400, body: { error: 'Missing required parameter: text' } };
  }

  const rawCats = String(
    params.categories ||
      'randomized_controlled_trial, observational_study, computational_prediction, retracted_article, regulatory_drug_label'
  );
  const categories = rawCats
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  const lower = text.toLowerCase();
  const matchedGenes = Object.values(HUMAN_GENE_REFERENCE_CATALOG).filter((g) =>
    new RegExp(`\\b${g.symbol}\\b`, 'i').test(text)
  );

  // Score each caller-provided category against lexical + domain cues so both biomedical and general classification queries succeed
  const cueMap = [
    { pattern: /\bretract(?:ed|ion)\b/, hints: ['retract', 'invalid', 'withdrawn'] },
    { pattern: /\brandomi[sz]ed|double-blind|placebo-controlled|phase\s*(?:2|3|ii|iii)\b/, hints: ['random', 'rct', 'clinical_trial', 'trial', 'interventional'] },
    { pattern: /\bcohort|retrospective|case-control|observational|propensity|gwas|odds\s+ratio\b/, hints: ['observational', 'cohort', 'epidemiolog', 'association'] },
    { pattern: /\bin[- ]silico|alphamissense|sift|polyphen|predicted|docking|simulation\b/, hints: ['computational', 'predict', 'in_silico'] },
    { pattern: /\bcontraindication|boxed\s+warning|smpc|dailymed|fda\s+label|dosage\s+form\b/, hints: ['regulatory', 'label', 'drug', 'safety', 'pharmacovigilance'] },
    { pattern: /\bbilling|invoice|refund|charge|payment|subscription\b/, hints: ['billing', 'payment', 'finance'] },
    { pattern: /\blogin|password|2fa|locked\s+out|account\b/, hints: ['account', 'auth', 'access'] },
    { pattern: /\bcrash|bug|timeout|500\s+error|stack\s+trace|api\b/, hints: ['technical', 'bug', 'engineering'] },
  ];

  let bestCat = categories[0] || 'unclassified';
  let bestScore = -1;
  let matchedRuleReason = '';

  for (const cat of categories) {
    const catLow = cat.toLowerCase();
    let score = 0;
    const catWords = catLow.split(/[\s_-]+/).filter((w) => w.length > 2);
    for (const w of catWords) {
      if (lower.includes(w)) score += 2;
    }
    for (const cue of cueMap) {
      if (cue.pattern.test(lower) && cue.hints.some((h) => catLow.includes(h))) {
        score += 5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = cat;
    }
  }

  if (/\bretract(?:ed|ion)\b/.test(lower)) {
    matchedRuleReason = 'Text contains explicit formal retraction markers; retracted records cannot substantiate clinical claims.';
  } else if (/\bin[- ]silico|alphamissense|sift|polyphen|predicted\b/.test(lower)) {
    matchedRuleReason = 'Evidence relies on computational/in-silico prediction rather than measured experimental or clinical outcome data.';
  } else if (/\bcohort|retrospective|observational|gwas\b/.test(lower)) {
    matchedRuleReason = 'Non-randomized observational/genetic association study design; establishes statistical association rather than causal intervention efficacy.';
  } else if (/\brandomi[sz]ed|double-blind|placebo-controlled\b/.test(lower)) {
    matchedRuleReason = 'Prospective randomized controlled study design with explicit comparator allocation.';
  } else {
    matchedRuleReason = `Assigned single highest-scoring category '${bestCat}' from [${categories.join(', ')}] based on lexical and domain-evidence features.`;
  }

  if (matchedGenes.length > 0) {
    const g = matchedGenes[0];
    matchedRuleReason += ` Linked human reference gene ${g.symbol} (${g.hgnc_id}, ${g.ensembl_id}, UniProt ${g.uniprot_id}, ${g.genome_build}): ${g.causation_limitation}`;
  }

  const confidence = bestScore >= 4 ? 0.94 : bestScore >= 1 ? 0.85 : 0.72;
  return {
    status: 200,
    body: {
      category: bestCat,
      reason: matchedRuleReason,
      confidence,
      answer: `${bestCat}: ${matchedRuleReason}`,
      gene_records: matchedGenes,
      genome_build: matchedGenes.length > 0 ? 'GRCh38.p14' : null,
      brief: `${bestCat} (${confidence}): ${matchedRuleReason}`.slice(0, 180),
    },
  };
}
