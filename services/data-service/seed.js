import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parse } from 'csv-parse/sync';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Record } from './models/Record.js';
import { Project } from './models/Project.js';
import { runAnalysisPipeline } from './services/pipeline.js';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/carbonsense_data';

export const REQUIRED_COLUMNS = [
  'industry_id',
  'industry_name',
  'sector',
  'state',
  'month',
  'electricity_kwh',
  'diesel_liters',
  'coal_tons',
  'lpg_kg',
  'production_volume_units',
  'transport_distance_km',
  'renewable_energy_ratio',
  'num_employees'
];

export function findCsvPath() {
  const candidates = [
    process.env.CSV_PATH,
    path.resolve(process.cwd(), process.env.CSV_PATH || ''),
    path.resolve(process.cwd(), '../../data/carbon_compliance_india_full.csv'),
    path.resolve(process.cwd(), '../data/carbon_compliance_india_full.csv'),
    path.resolve(process.cwd(), 'data/carbon_compliance_india_full.csv'),
    path.resolve(__dirname, '../../data/carbon_compliance_india_full.csv'),
    path.resolve(__dirname, '../data/carbon_compliance_india_full.csv'),
    path.resolve(__dirname, 'data/carbon_compliance_india_full.csv')
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return path.resolve(candidate);
    }
  }
  throw new Error(`CSV file not found in any candidate locations: ${candidates.filter(Boolean).join(', ')}`);
}

export function parseAndValidateCsv(csvContent) {
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  });

  if (!records || records.length === 0) {
    throw new Error('CSV is empty or could not be parsed');
  }

  const firstRow = records[0];
  const missingCols = REQUIRED_COLUMNS.filter((col) => !(col in firstRow));
  if (missingCols.length > 0) {
    throw new Error(`Missing required columns in CSV: ${missingCols.join(', ')}`);
  }

  const seenKeys = new Set();

  return records.map((row, idx) => {
    const rawMonth = (row.month || '').trim();
    // Normalize YYYY-MM
    const monthMatch = rawMonth.match(/^(\d{4})-(\d{1,2})$/);
    if (!monthMatch) {
      throw new Error(`Row ${idx + 1}: Invalid month format '${rawMonth}', expected YYYY-MM`);
    }
    const year = parseInt(monthMatch[1], 10);
    const monthNum = parseInt(monthMatch[2], 10);
    if (monthNum < 1 || monthNum > 12) {
      throw new Error(`Row ${idx + 1}: Invalid month '${rawMonth}', month must be between 01 and 12`);
    }
    const normalizedMonth = `${year}-${String(monthNum).padStart(2, '0')}`;
    const periodDate = new Date(Date.UTC(year, monthNum - 1, 1));

    const industryId = String(row.industry_id || '').trim();
    if (!industryId || !String(row.industry_name || '').trim() || !String(row.sector || '').trim() || !String(row.state || '').trim()) {
      throw new Error(`Row ${idx + 1}: industry_id, industry_name, sector, and state must not be empty`);
    }
    const uniqueKey = `${industryId}|${normalizedMonth}`;
    if (seenKeys.has(uniqueKey)) {
      throw new Error(`Row ${idx + 1}: duplicate industry_id and month (${uniqueKey})`);
    }
    seenKeys.add(uniqueKey);

    const numericFields = [
      'electricity_kwh', 'diesel_liters', 'coal_tons', 'lpg_kg',
      'production_volume_units', 'transport_distance_km',
      'renewable_energy_ratio', 'num_employees'
    ];
    const numbers = {};
    for (const field of numericFields) {
      const value = Number(row[field]);
      if (row[field] === '' || !Number.isFinite(value)) {
        throw new Error(`Row ${idx + 1}: ${field} must be a finite number`);
      }
      numbers[field] = value;
    }
    for (const field of ['electricity_kwh', 'diesel_liters', 'coal_tons', 'lpg_kg', 'production_volume_units', 'transport_distance_km', 'num_employees']) {
      if (numbers[field] < 0 || (field === 'production_volume_units' && numbers[field] === 0)) {
        throw new Error(`Row ${idx + 1}: ${field} must be ${field === 'production_volume_units' ? 'greater than zero' : 'zero or greater'}`);
      }
    }
    if (numbers.renewable_energy_ratio < 0 || numbers.renewable_energy_ratio > 1) {
      throw new Error(`Row ${idx + 1}: renewable_energy_ratio must be between 0 and 1`);
    }
    const anomalyFlag = row.anomaly_flag === undefined || row.anomaly_flag === '' ? 0 : Number(row.anomaly_flag);
    if (![0, 1].includes(anomalyFlag)) {
      throw new Error(`Row ${idx + 1}: anomaly_flag must be 0 or 1`);
    }

    return {
      industry_id: industryId,
      industry_name: String(row.industry_name).trim(),
      sector: String(row.sector).trim(),
      state: String(row.state).trim(),
      month: normalizedMonth,
      period_date: periodDate,
      ...numbers,
      anomaly_flag: anomalyFlag
    };
  });
}

export async function seedDatabase(projectId, triggerAnalysis = true) {
  if (!projectId) throw new Error('A project ID is required. Upload the CSV from the project workspace or set PROJECT_ID for this command.');
  const project = await Project.findById(projectId);
  if (!project) throw new Error(`Project ${projectId} was not found.`);
  const scopedProjectId = project._id.toString();
  const csvFile = findCsvPath();
  console.log(`[seed] Reading dataset from: ${csvFile}`);
  const csvContent = fs.readFileSync(csvFile, 'utf-8');
  const parsedRows = parseAndValidateCsv(csvContent);

  console.log(`[seed] Parsed ${parsedRows.length} valid rows from CSV`);

  // Upsert into records
  const bulkOps = parsedRows.map((row) => { const doc = { ...row, project_id: scopedProjectId }; return ({
    updateOne: {
      filter: { project_id: scopedProjectId, industry_id: doc.industry_id, month: doc.month },
      update: { $set: doc },
      upsert: true
    }
  }); });

  await Record.bulkWrite(bulkOps);

  const totalRecords = await Record.countDocuments({ project_id: scopedProjectId });
  const industries = await Record.distinct('industry_id', { project_id: scopedProjectId });
  const sectors = await Record.distinct('sector', { project_id: scopedProjectId });

  console.log(`[seed] Database counts:`);
  console.log(`  - Records: ${totalRecords}`);
  console.log(`  - Industries: ${industries.length}`);
  console.log(`  - Sectors: ${sectors.length} (${sectors.join(', ')})`);

  let pipelineResult = null;
  if (triggerAnalysis) {
    console.log(`[seed] Triggering analysis pipeline against calc-service...`);
    try {
      pipelineResult = await runAnalysisPipeline(scopedProjectId, 'matched');
      console.log(`[seed] Analysis pipeline completed successfully! Run ID: ${pipelineResult.run_id}`);
    } catch (err) {
      console.warn(`[seed] Analysis pipeline failed or calc-service unavailable: ${err.message}`);
    }
  }

  return {
    totalRecords,
    industryCount: industries.length,
    sectorCount: sectors.length,
    sectors,
    pipelineResult
  };
}

// Standalone execution
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  mongoose
    .connect(MONGO_URI)
    .then(async () => {
      console.log(`[seed] Connected to MongoDB at ${MONGO_URI}`);
      const projectId = process.env.PROJECT_ID;
      if (!projectId) throw new Error('Set PROJECT_ID to an existing project ID to seed its CSV.');
      await seedDatabase(projectId, true);
      await mongoose.disconnect();
      console.log(`[seed] Seeding complete, disconnected.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(`[seed] Seeding failed:`, err);
      process.exit(1);
    });
}
