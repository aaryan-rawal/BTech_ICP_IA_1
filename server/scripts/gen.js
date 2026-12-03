import 'dotenv/config';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Generation from '../src/models/Generation.js';
import { runGeneration } from '../src/services/generation.service.js';

function deterministicObjectId(seed) {
  const hex = crypto.createHash('md5').update(seed).digest('hex').slice(0, 24);
  return new mongoose.Types.ObjectId(hex);
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const username = args.find((arg) => !arg.startsWith('--'));

  if (!username) {
    console.error('Usage: node scripts/gen.js <github-username> [--force]');
    process.exit(1);
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('Error: MONGO_URI is not set in environment.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB. Running generation for "${username}" (force=${force})...\n`);

  const cliUserId = deterministicObjectId(`cli:${username.toLowerCase()}`);
  const startedAt = Date.now();

  const job = await Generation.create({
    userId: cliUserId,
    username: username.toLowerCase(),
    status: 'GENERATING',
    steps: [],
    startedAt: new Date(),
  });

  let finalMetrics = null;

  const emit = (event, data) => {
    if (event === 'step') {
      const details = [
        data.status,
        data.ms !== undefined ? `${data.ms}ms` : null,
        data.count !== undefined ? `repos=${data.count}` : null,
        data.done !== undefined && data.total !== undefined ? `${data.done}/${data.total}` : null,
        data.apiCalls !== undefined ? `apiCalls=${data.apiCalls}` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      console.log(`  [step] ${data.step.padEnd(14)} -> ${details}`);
    } else if (event === 'complete') {
      finalMetrics = data;
      console.log('\nGeneration complete!');
      console.log(JSON.stringify(data, null, 2));
    } else if (event === 'error') {
      console.error(`\n[error] ${data.code}: ${data.message}`);
    }
  };

  try {
    await runGeneration(
      {
        userId: cliUserId,
        username,
        token: process.env.GITHUB_APP_TOKEN || null,
        generationId: String(job._id),
        force,
      },
      emit
    );

    const totalMs = Date.now() - startedAt;
    if (finalMetrics) {
      console.log(
        `\nSummary: githubCalls=${finalMetrics.githubCalls}, cacheHits=${finalMetrics.cacheHits}, totalTime=${totalMs}ms`
      );
      console.log('Tip: Run this same command again to verify cacheHits > 0 and githubCalls === 0.');
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('CLI generation failed:', err.message);
  process.exit(1);
});
