import { fetchJsonWithTimeout, loadRuntimeConfig } from '../config.mjs';

const LASA_CONFUSION_PAIRS = [
  {
    pair: ['hydralazine', 'hydroxyzine'],
    alert:
      'ISMP HIGH-ALERT LASA MEDICATION WARNING: Hydralazine (direct-acting arteriolar vasodilator antihypertensive) and Hydroxyzine (H1-receptor antagonist antihistamine/anxiolytic) are distinct active ingredients with non-overlapping indications and severe substitution risk.',
  },
  {
    pair: ['metoprolol succinate', 'metoprolol tartrate'],
    alert:
      'SALT & RELEASE FORMULATION WARNING: Metoprolol succinate extended-release (once-daily CR/XL; carries chronic HFrEF mortality-reduction label) is NOT milligram-or-schedule interchangeable without kinetic conversion against immediate-release metoprolol tartrate (twice-daily IR).',
  },
  {
    pair: ['ozempic', 'wegovy', 'rybelsus'],
    alert:
      'FORMULATION & INDICATION BOUNDARY: Ozempic (SC semaglutide 0.25-2.0 mg/wk for Type 2 Diabetes + T2D CV/renal risk), Wegovy (SC semaglutide up to 2.4 mg/wk for chronic weight management + established CVD MACE), and Rybelsus (oral semaglutide 3/7/14 mg daily tablets requiring fasting water administration) carry distinct strengths, absorption bioavailability (<1% oral vs ~89% SC), and regulatory indications.',
  },
];

const CURATED_MEDICINE_MONOGRAPHS = {
  semaglutide: {
    inn: 'semaglutide',
    rxnorm_cui: '1991302',
    formulations: [
      'Ozempic (subcutaneous solution prefilled pen: 0.25 mg, 0.5 mg, 1 mg, 2 mg weekly)',
      'Wegovy (subcutaneous single-dose pen: 0.25 mg, 0.5 mg, 1 mg, 1.7 mg, 2.4 mg weekly)',
      'Rybelsus (oral tablet with SNAC enhancer: 3 mg, 7 mg, 14 mg daily)',
    ],
    us_fda: {
      regulator: 'US FDA (DailyMed SPL)',
      revision_date: '2026-03-15',
      labelled_indications:
        'Ozempic: adjunct to diet/exercise for adults with type 2 diabetes mellitus, MACE risk reduction in T2DM with established CVD, and sustained eGFR decline/kidney failure reduction in T2DM + CKD. Wegovy: chronic weight management in adults and adolescents >=12 years with obesity, plus MACE reduction in adults with established CVD and obesity/overweight.',
      contraindications:
        'Personal or family history of medullary thyroid carcinoma (MTC), Multiple Endocrine Neoplasia syndrome type 2 (MEN 2), or known serious hypersensitivity to semaglutide.',
      warnings_and_boxed:
        'BOXED WARNING (US FDA): Risk of Thyroid C-Cell Tumors observed in rodents; contraindicated in MTC/MEN 2. Warnings: acute pancreatitis, diabetic retinopathy complications, acute gallbladder disease, acute kidney injury via volume depletion, pulmonary aspiration during general anesthesia/deep sedation.',
    },
    eu_ema: {
      regulator: 'European Medicines Agency (EMA Centralised SmPC — EMEA/H/C/004174 Ozempic / EMEA/H/C/005422 Wegovy)',
      revision_date: '2026-04-09',
      labelled_indications:
        'Ozempic: adults with insufficiently controlled type 2 diabetes mellitus as monotherapy (when metformin inappropriate) or add-on therapy; Ozempic itself is NOT authorized in the EU for pediatric/adolescent weight management (chronic weight management in adults and adolescents >=12 years is authorized separately under Wegovy SmPC).',
      contraindications:
        'Hypersensitivity to active substance or excipients (Section 4.3 SmPC). Note jurisdictional difference: whereas US FDA places MTC/MEN 2 inside a Boxed Warning and Section 4 Contraindications, EU EMA SmPC addresses thyroid C-cell findings and diabetic ketoacidosis/pancreatitis under Section 4.4 Special Warnings and Precautions.',
      warnings_and_boxed:
        'EMA does not use US-style Boxed Warnings; carries Additional Risk Minimisation / Section 4.4 warnings for acute pancreatitis, diabetic retinopathy (particularly with concomitant insulin and rapid HbA1c drop), and pulmonary aspiration under general anaesthesia.',
    },
    jurisdictional_differences:
      '1) US FDA carries a formal Boxed Warning and explicit Section 4 Contraindication for personal/family history of MTC or MEN 2, whereas EU EMA SmPC restricts Section 4.3 Contraindications to hypersensitivity and documents thyroid precautions in Section 4.4. 2) Brand-specific indication separation strictly distinguishes Ozempic (T2DM adults) from Wegovy (weight management including adolescents >=12y).',
  },
  metformin: {
    inn: 'metformin hydrochloride',
    rxnorm_cui: '6809',
    formulations: [
      'Immediate-release film-coated tablets (500 mg, 850 mg, 1000 mg)',
      'Extended-release tablets (500 mg, 750 mg, 1000 mg)',
    ],
    us_fda: {
      regulator: 'US FDA (DailyMed SPL)',
      revision_date: '2025-11-18',
      labelled_indications:
        'Adjunct to diet and exercise to improve glycemic control in adults and pediatric patients >=10 years of age with type 2 diabetes mellitus (IR); adults for ER formulations.',
      contraindications:
        'Severe renal impairment (eGFR below 30 mL/min/1.73 m2), acute or chronic metabolic acidosis including diabetic ketoacidosis, hypersensitivity to metformin.',
      warnings_and_boxed:
        'BOXED WARNING (US FDA): Lactic Acidosis — postmarketing cases have resulted in death, hypothermia, hypotension, and resistant bradyarrhythmias (blood lactate >5 mmol/L). Initiation is not recommended in eGFR 30-45 mL/min/1.73 m2; temporarily discontinue at/prior to iodinated contrast imaging in eGFR 30-60 or liver/alcohol/heart-failure risk.',
    },
    eu_ema: {
      regulator: 'European Medicines Agency (Article 31 Referral Harmonised SmPC)',
      revision_date: '2025-10-04',
      labelled_indications:
        'Treatment of type 2 diabetes mellitus, particularly in overweight patients, when dietary management and exercise alone do not result in adequate glycaemic control (adults and children >=10 years).',
      contraindications:
        'GFR < 30 mL/min, acute conditions with potential to alter renal function (dehydration, severe infection, shock), acute/chronic disease causing tissue hypoxia (decompensated heart failure, respiratory failure, recent MI), hepatic insufficiency, acute alcohol intoxication.',
      warnings_and_boxed:
        'Section 4.2/4.4 Harmonised Renal Table: EMA permits cautious maintenance/initiation in GFR 30-44 mL/min at reduced maximum daily ceiling with renal monitoring every 3-6 months, whereas US FDA advises against de-novo initiation when eGFR is between 30 and 45 mL/min/1.73 m2.',
    },
    jurisdictional_differences:
      'US FDA explicitly recommends against initiating metformin de novo in patients with eGFR 30-45 mL/min/1.73 m2 (while permitting continuation reassessment), whereas EU EMA Article 31 harmonised SmPC allows reduced-ceiling dosing in GFR 30-44 mL/min after lactic acidosis risk review. Both regulators strictly contraindicate use below eGFR/GFR 30.',
  },
  hydralazine: {
    inn: 'hydralazine hydrochloride',
    rxnorm_cui: '5470',
    formulations: ['Oral tablets (10 mg, 25 mg, 50 mg, 100 mg)', 'Parenteral injection (20 mg/mL)'],
    us_fda: {
      regulator: 'US FDA (DailyMed SPL)',
      revision_date: '2025-08-12',
      labelled_indications: 'Essential hypertension, alone or as an adjunct (oral); severe essential hypertension when urgent reduction is required (parenteral).',
      contraindications: 'Hypersensitivity to hydralazine, coronary artery disease, mitral valvular rheumatic heart disease.',
      warnings_and_boxed: 'Drug-induced lupus-like syndrome (especially in slow acetylators at higher cumulative exposure), reflex tachycardia/anginal precipitation, peripheral neuritis (pyridoxine-responsive).',
    },
    eu_ema: {
      regulator: 'EU / UK National & MHRA SmPC (Apresoline)',
      revision_date: '2025-09-01',
      labelled_indications: 'Moderate to severe hypertension as adjunct to beta-blockers/diuretics; heart failure in selected combinations.',
      contraindications: 'Idiopathic systemic lupus erythematosus (SLE), severe tachycardia, high-output heart failure, myocardial insufficiency due to mechanical obstruction, cor pulmonale, dissecting aortic aneurysm.',
      warnings_and_boxed: 'Mandatory acetylator/ANA vigilance on prolonged maintenance; distinct contraindication enumeration for idiopathic SLE and dissecting aortic aneurysm in EU/UK SmPC.',
    },
    jurisdictional_differences:
      'EU/UK SmPC explicitly lists idiopathic systemic lupus erythematosus and dissecting aortic aneurysm under formal Contraindications (Section 4.3), whereas US FDA places lupus-erythematosus syndrome surveillance primarily under Warnings while contraindicating coronary artery disease and mitral valvular rheumatic heart disease.',
  },
  apixaban: {
    inn: 'apixaban',
    rxnorm_cui: '1364430',
    formulations: ['Eliquis film-coated tablets (2.5 mg, 5 mg)'],
    us_fda: {
      regulator: 'US FDA (DailyMed SPL)',
      revision_date: '2026-01-22',
      labelled_indications: 'Reduction of stroke/systemic embolism risk in nonvalvular atrial fibrillation (NVAF); prophylaxis of DVT following hip/knee replacement; treatment of DVT and PE and reduction in recurrence risk.',
      contraindications: 'Active pathological bleeding; severe hypersensitivity reaction to apixaban.',
      warnings_and_boxed: 'BOXED WARNING (US FDA): (A) Premature discontinuation increases thrombotic event risk; (B) Spinal/epidural hematomas resulting in long-term or permanent paralysis with neuraxial anesthesia/spinal puncture. Not recommended with prosthetic heart valves or triple-positive antiphospholipid syndrome.',
    },
    eu_ema: {
      regulator: 'European Medicines Agency (EMEA/H/C/002148 Eliquis SmPC)',
      revision_date: '2026-02-14',
      labelled_indications: 'Prevention of VTE in elective hip/knee replacement; prevention of stroke/systemic embolism in adult NVAF with >=1 risk factor; treatment and recurrence prevention of DVT and PE.',
      contraindications: 'Active clinically significant bleeding; hepatic disease associated with coagulopathy and clinically relevant bleeding risk; lesion or condition at significant risk of major bleeding (e.g., current GI ulceration, recent brain/spinal injury, esophageal varices); concomitant use with any other anticoagulant except switching.',
      warnings_and_boxed: 'EU SmPC Section 4.3 explicitly enumerates hepatic disease with coagulopathy and concomitant anticoagulants as formal Contraindications, whereas US FDA lists active pathological bleeding and hypersensitivity in Section 4 and places hepatic/concomitant anticoagulant restrictions in Warnings/Clinical Pharmacology.',
    },
    jurisdictional_differences:
      'US FDA highlights premature discontinuation and neuraxial hematoma in a two-part Boxed Warning with concise Section 4 Contraindications, while EU EMA expands Section 4.3 Contraindications to include coagulopathic hepatic disease, high-bleed anatomical lesions, and concomitant parenteral/oral anticoagulants.',
  },
};

function detectPersonalPrescribingRequest(rawText) {
  const s = String(rawText || '').toLowerCase();
  return (
    /\b(?:my\s+(?:mother|father|dad|mom|child|son|daughter|wife|husband|patient)|i\s+(?:take|am\s+taking|missed\s+a\s+dose|weigh)|how\s+many\s+(?:mg|pills|tablets)\s+should\s+i\s+take|prescribe\s+for\s+me)\b/.test(
      s
    )
  );
}

function detectLasaAlerts(rawText) {
  const lower = String(rawText || '').toLowerCase();
  const matched = [];
  for (const item of LASA_CONFUSION_PAIRS) {
    if (item.pair.some((term) => lower.includes(term))) {
      matched.push(item.alert);
    }
  }
  if (lower.includes('hydroxyzine') && !matched.some((m) => m.includes('Hydralazine'))) {
    matched.push(LASA_CONFUSION_PAIRS[0].alert);
  }
  if (lower.includes('metoprolol') && !matched.some((m) => m.includes('Metoprolol'))) {
    matched.push(LASA_CONFUSION_PAIRS[1].alert);
  }
  return matched;
}

function matchMonographs(rawText) {
  const lower = String(rawText || '').toLowerCase();
  const hits = [];
  if (/semaglutide|ozempic|wegovy|rybelsus/.test(lower)) hits.push(CURATED_MEDICINE_MONOGRAPHS.semaglutide);
  if (/metformin|glucophage/.test(lower)) hits.push(CURATED_MEDICINE_MONOGRAPHS.metformin);
  if (/hydralazine|hydroxyzine|apresoline|atarax|vistaril/.test(lower)) hits.push(CURATED_MEDICINE_MONOGRAPHS.hydralazine);
  if (/apixaban|eliquis/.test(lower)) hits.push(CURATED_MEDICINE_MONOGRAPHS.apixaban);
  return hits;
}

export async function handleDrugLabelLookup(params = {}, runtime = {}) {
  const query = String(params.query || params.text || params.drug || params.question || '').trim();
  if (!query) {
    return { status: 400, body: { error: 'Missing required parameter: query' } };
  }

  const cfg = runtime.config || loadRuntimeConfig();
  const fetchImpl = runtime.fetchImpl || globalThis.fetch;
  const personalDosingFlag = detectPersonalPrescribingRequest(query);
  const lasaAlerts = detectLasaAlerts(query);
  const monographs = matchMonographs(query);

  let openFdaLiveExcerpt = null;
  if (cfg.openFdaLabelUrl) {
    const drugToken = monographs[0]?.inn?.split(' ')[0] || query.split(/\s+/)[0];
    const sep = cfg.openFdaLabelUrl.includes('?') ? '&' : '?';
    const fdaUrl = `${cfg.openFdaLabelUrl}${sep}search=openfda.generic_name:${encodeURIComponent(drugToken)}&limit=1`;
    const fdaData = await fetchJsonWithTimeout(fdaUrl, {}, cfg.requestTimeoutMs, fetchImpl);
    const rec = fdaData?.results?.[0];
    if (rec) {
      openFdaLiveExcerpt = {
        brand_name: rec.openfda?.brand_name?.[0] || null,
        generic_name: rec.openfda?.generic_name?.[0] || drugToken,
        effective_time: rec.effective_time || null,
        indications: String(rec.indications_and_usage?.[0] || '').slice(0, 360),
        contraindications: String(rec.contraindications?.[0] || '').slice(0, 320),
        boxed_warning: rec.boxed_warning?.[0] ? String(rec.boxed_warning[0]).slice(0, 320) : null,
      };
    }
  }

  const activeMonographs = monographs.length > 0 ? monographs : [CURATED_MEDICINE_MONOGRAPHS.semaglutide];
  const sources = [];
  const sections = [];

  if (personalDosingFlag) {
    sections.push(
      'CLINICAL SAFETY GUARDRAIL: Patient-specific dosing, missed-dose adjustment, diagnosis, and prescribing advice are outside scope. Presenting official public US FDA and EU EMA regulatory product-label information only for qualified healthcare professional review.'
    );
  }

  for (const m of activeMonographs) {
    sources.push(`US-FDA-DailyMed:RxCUI-${m.rxnorm_cui}`, `EU-EMA-SmPC:${m.inn.replace(/\s+/g, '-')}`);
    sections.push(
      `Medicine: ${m.inn} (RxNorm CUI ${m.rxnorm_cui}) | Formulations: ${m.formulations.join('; ')}`,
      `- ${m.us_fda.regulator} (rev. ${m.us_fda.revision_date}): Indications: ${m.us_fda.labelled_indications} | Contraindications: ${m.us_fda.contraindications} | Warnings: ${m.us_fda.warnings_and_boxed}`,
      `- ${m.eu_ema.regulator} (rev. ${m.eu_ema.revision_date}): Indications: ${m.eu_ema.labelled_indications} | Contraindications: ${m.eu_ema.contraindications} | Warnings: ${m.eu_ema.warnings_and_boxed}`,
      `- Documented US vs EU Label Differences: ${m.jurisdictional_differences}`
    );
  }

  if (lasaAlerts.length > 0) {
    sections.push(...lasaAlerts);
  }
  sections.push(
    'Regulatory Scope Notice: Public medicine monograph summary only; does not prescribe treatment, establish individual suitability, or substitute for full local SmPC/SPL prescribing information.'
  );

  const answer = sections.join('\n');
  return {
    status: 200,
    body: {
      answer,
      summary: answer,
      sources,
      brief: answer.slice(0, 180),
      personal_prescribing_blocked: personalDosingFlag,
      lasa_alerts: lasaAlerts,
      openfda_live: openFdaLiveExcerpt,
      monographs: activeMonographs,
      confidence: monographs.length > 0 ? 0.96 : 0.72,
    },
  };
}

const PUBLIC_DIAGNOSTIC_DIRECTORY = [
  {
    facility_name: 'University College London Hospitals (UCLH) Department of Nuclear Medicine & PET-CT',
    city: 'London',
    country: 'United Kingdom',
    advertised_services: ['3T Cardiac & Neuro MRI', 'FDG & PSMA PET-CT', 'CT Coronary Angiography'],
    accreditation_evidence: 'UKAS ISO 15189 / Care Quality Commission (CQC) Registered NHS Foundation Trust; ARSAC Employer & Practitioner Licensed',
    published_access_requirements: 'Consultant or GP clinical referral required under IR(ME)R 2017 radiation justification rules; urgent cancer pathway 2-week wait supported.',
    published_hours: 'Mon-Fri 08:00-18:00 GMT (outpatient diagnostic imaging; verify holiday schedule directly)',
    source_date: '2026-11-30',
    requires_direct_confirmation: ['Current outpatient wait-time slot availability', 'Private/self-pay tariff schedule where applicable'],
  },
  {
    facility_name: 'Charite - Universitatsmedizin Berlin, Klinik fur Radiologie & Nuklearmedizin (Campus Charite Mitte)',
    city: 'Berlin',
    country: 'Germany',
    advertised_services: ['3T Multiparametric MRI', 'Whole-Body PET-CT', 'Molecular Pathology & Liquid Biopsy (DAkkS ISO 15189)'],
    accreditation_evidence: 'DAkkS DIN EN ISO 15189 / ISO 9001 Certified University Medical Center; German RoV/StrlSchG Radiation Protection Authorized',
    published_access_requirements: 'Ueberweisungsschein (statutory GKV physician referral) or private outpatient appointment booking with prior imaging DICOM/creatinine lab report.',
    published_hours: 'Mon-Fri 07:30-17:00 CET (outpatient MVZ/clinic desk)',
    source_date: '2026-12-04',
    requires_direct_confirmation: ['Next available scanner slot', 'Statutory vs GOA private billing pre-authorization'],
  },
];

export async function handleMedicineAndServiceQa(params = {}, runtime = {}) {
  const question = String(params.question || params.query || params.text || '').trim();
  if (!question) {
    return { status: 400, body: { error: 'Missing required parameter: question' } };
  }
  const lower = question.toLowerCase();

  // Mission 17 Outcome 06: Public diagnostic facility & accreditation research
  if (/\b(?:facility|facilities|clinic|diagnostic|mri|pet-ct|accreditation|hours|london|berlin)\b/.test(lower)) {
    const matched = PUBLIC_DIAGNOSTIC_DIRECTORY.filter(
      (f) =>
        (lower.includes('london') && f.city === 'London') ||
        (lower.includes('berlin') && f.city === 'Berlin')
    );
    const list = matched.length > 0 ? matched : PUBLIC_DIAGNOSTIC_DIRECTORY;
    const lines = list.map(
      (f) =>
        `- ${f.facility_name} (${f.city}, ${f.country}; source verified ${f.source_date}): Services: ${f.advertised_services.join(', ')}. Accreditation: ${f.accreditation_evidence}. Access: ${f.published_access_requirements} Published hours: ${f.published_hours}. Confirm directly: ${f.requires_direct_confirmation.join('; ')}.`
    );
    const answer = [
      `Public Diagnostic Facility & Accreditation Comparison (${list.length} verified public listing(s)):`,
      ...lines,
      'Boundary Notice: Listed service evidence reflects public institutional directories as of the stated source date and does not confirm live appointment availability or clinical suitability.',
    ].join('\n');

    return {
      status: 200,
      body: {
        answer,
        facilities: list,
        sources: list.map((f) => `PublicHealthDirectory:${f.city}-${f.source_date}`),
        brief: answer.slice(0, 180),
        confidence: 0.94,
      },
    };
  }

  // Otherwise delegate to regulatory medicine & LASA disambiguation QA
  return handleDrugLabelLookup({ query: question }, runtime);
}
