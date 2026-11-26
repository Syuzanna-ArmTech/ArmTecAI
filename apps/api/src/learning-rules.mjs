import { Buffer } from 'node:buffer';
export function gradeQuiz(questions, answers) {
  const correct = questions.filter(
    (q) => answers[q.id] === q.correctOption,
  ).length;
  return {
    correct,
    passed: questions.length > 0 && correct === questions.length,
  };
}
export function validateAttachment(attachment) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(attachment.base64))
    throw Error('Invalid encoding');
  const bytes = Buffer.from(attachment.base64, 'base64');
  if (
    bytes.length < 12 ||
    bytes.length > 5 * 1024 * 1024 ||
    bytes.toString('base64') !== attachment.base64
  )
    throw Error('Invalid size or encoding');
  const allowed = {
    'image/png': () =>
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    'image/jpeg': () =>
      bytes[0] === 255 &&
      bytes[1] === 216 &&
      bytes[2] === 255 &&
      bytes.at(-2) === 255 &&
      bytes.at(-1) === 217,
    'application/pdf': () =>
      bytes.subarray(0, 5).toString() === '%PDF-' &&
      bytes.subarray(-1024).toString().includes('%%EOF'),
  };
  const ext = {
    'image/png': /\.png$/i,
    'image/jpeg': /\.jpe?g$/i,
    'application/pdf': /\.pdf$/i,
  };
  if (
    !allowed[attachment.mime]?.() ||
    !ext[attachment.mime]?.test(attachment.name)
  )
    throw Error('Invalid file type');
  // Files are never interpreted, rendered inline or executed. Downloads are authenticated attachments.
  return bytes;
}
