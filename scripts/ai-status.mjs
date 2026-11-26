// Checks setup only; never prints secrets and never contacts a paid provider.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const envPath = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envPath)) process.loadEnvFile(envPath);
const require = createRequire(
  new URL('../apps/web/package.json', import.meta.url),
);
const keyReady = Boolean(process.env.OPENAI_API_KEY?.trim()),
  modelReady = Boolean(process.env.OPENAI_MODEL?.trim());
let sdkReady = false;
try {
  require.resolve('openai');
  sdkReady = true;
} catch {
  /* Installation must be completed before a live request. */
}
let apiReady = false;
try {
  const response = await fetch('http://127.0.0.1:4000/ready', {
    signal: AbortSignal.timeout(2000),
    redirect: 'error',
  });
  apiReady = response.ok;
} catch {
  /* Fail closed; never impersonate an authenticated user. */
}
console.log(
  JSON.stringify(
    {
      environmentFile: existsSync(envPath),
      apiKey: keyReady ? 'configured (value hidden)' : 'missing',
      model: modelReady ? 'configured' : 'missing',
      requestedModelSelected: process.env.OPENAI_MODEL === 'gpt-4.1-mini',
      sdkInstalled: sdkReady,
      authenticationApiReady: apiReady,
      liveOpenAIVerified: false,
    },
    null,
    2,
  ),
);
if (!keyReady || !modelReady || !sdkReady || !apiReady) process.exitCode = 1;
