// Dedicated Linux runner host ONLY. Never import this into the web/API process.
// Requires Docker plus a configured gVisor runsc runtime. No unsafe runtime fallback.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
export function containerArgs(name, image) {
  if (
    !/^armtec-[a-f0-9-]+$/.test(name) ||
    !/^armtec-sandbox@sha256:[a-f0-9]{64}$/.test(image)
  )
    throw new Error('Invalid immutable sandbox image or job name');
  return [
    'run',
    '--rm',
    '--name',
    name,
    '--runtime=runsc',
    '--network=none',
    '--read-only',
    '--user=65532:65532',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges:true',
    '--pids-limit=32',
    '--memory=64m',
    '--memory-swap=64m',
    '--cpus=0.5',
    '--ulimit=nofile=64:64',
    '--tmpfs=/tmp:rw,noexec,nosuid,size=8m',
    '--log-driver=none',
    '-i',
    image,
  ];
}
export async function launch(
  bundle,
  { image, enabled = false, timeoutMs = 3500 } = {},
) {
  if (!enabled || process.platform !== 'linux')
    throw new Error('RUNNER_UNAVAILABLE');
  const payload = JSON.stringify(bundle);
  if (Buffer.byteLength(payload) > 131072) throw new Error('PAYLOAD_LIMIT');
  const name = 'armtec-' + randomUUID(),
    args = containerArgs(name, image);
  // Only this trusted controller has Docker access. No host paths/socket/env are mounted into the sandbox.
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, {
        env: { PATH: '/usr/bin:/bin' },
        stdio: ['pipe', 'pipe', 'pipe'],
      }),
      chunks = [];
    let bytes = 0,
      settled = false;
    function stop(error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.kill('SIGKILL');
      const cleanup = spawn('docker', ['rm', '-f', name], {
        env: { PATH: '/usr/bin:/bin' },
        stdio: 'ignore',
      });
      cleanup.on('error', () => {});
      reject(error);
    }
    const timer = setTimeout(() => stop(new Error('TIMEOUT')), timeoutMs);
    child.on('error', () => stop(new Error('RUNNER_UNAVAILABLE')));
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 32768) stop(new Error('OUTPUT_LIMIT'));
      else chunks.push(chunk);
    });
    child.stderr.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 32768) stop(new Error('OUTPUT_LIMIT'));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) return reject(new Error('SANDBOX_FAILURE'));
      try {
        const result = JSON.parse(Buffer.concat(chunks).toString());
        if (
          !Array.isArray(result.results) ||
          result.results.length !== bundle.tests.length
        )
          throw new Error();
        resolve(result);
      } catch {
        reject(new Error('INVALID_RUNNER_RESULT'));
      }
    });
    child.stdin.end(payload);
  });
}
