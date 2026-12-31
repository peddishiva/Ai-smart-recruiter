import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { readProfile } from './engine/profile';

const maxPassages = 64;
const maxCharacters = 400;
const batchSize = 8;
const maxTokens = 128;
// Avoid displaying weakly related filler. This only filters excerpt retrieval.
const minCosine = 0.25;

// Import native bindings only when the recruiter asks for related passages.
// No model resolver, HTTP client or user-supplied model paths are involved.
async function loadModel() {
  const dir = path.join(process.cwd(), '.models');
  const [{ Tokenizer }, ort, vocabulary, config] = await Promise.all([
    import('@huggingface/tokenizers'),
    import('onnxruntime-node'),
    readFile(path.join(dir, 'tokenizer.json'), 'utf8'),
    readFile(path.join(dir, 'tokenizer_config.json'), 'utf8'),
  ]);
  const tokenizer = new Tokenizer(JSON.parse(vocabulary), JSON.parse(config));
  const session = await ort.InferenceSession.create(path.join(dir, 'model_quantized.onnx'), {
    executionProviders: ['cpu'],
    intraOpNumThreads: 2,
    interOpNumThreads: 1,
    executionMode: 'sequential',
  });
  return { tokenizer, session, Tensor: ort.Tensor };
}

type Model = Awaited<ReturnType<typeof loadModel>>;
let cached: Promise<Model> | undefined;

function getModel() {
  cached ??= loadModel().catch((error) => {
    cached = undefined; // Allow a retry after local setup finishes.
    throw new Error('Local model unavailable. Run npm run setup:ai and try again.', { cause: error });
  });
  return cached;
}

const personal =
  /^(?:full name|tel|linkedin|based in|nationality|citizenship|gender|date of birth|dob|marital status|religion|pronouns|age)\b/i;
// These labels also start ordinary sentences such as "Phone support for customers". Treat
// them as a contact field when a separator, a number or only capitalized words follow.
const label = /^(?:name|phone|mobile|contact|e-?mail|website|address|location|city)\b(.*)$/i;
const labelled = (line: string) => {
  const value = line.match(label)?.[1];
  return value !== undefined && (/^\s*(?:number\b|[:|+(\d]|[-–—]\s)/i.test(value) || !/\s\p{Ll}/u.test(value));
};
const contact = /@|https?:\/\/|www\.|linkedin\.com|github\.com\/|(?:\d[\s.()-]*){9,}/i;
const unit = /^(?:apartment|apt\.?|flat|suite|p\.?o\.? box)\s+\S+/i;
const street = '(?:street|st|avenue|ave|drive|dr|boulevard|blvd|road|rd|lane|ln|way|court|ct|parkway|pkwy)';
// A capitalized street name, or any short one followed by a comma, number or line end.
// "8 years finding new ways to drive revenue" is neither.
const numbered = new RegExp(
  "^\\d[\\w/-]*,?\\s+((?:[\\p{L}\\d.'’-]+\\s+){1,4})" + street + '\\b\\s*(?=(.?))',
  'iu',
);
const streetAddress = (line: string) => {
  const match = line.match(numbered);
  if (!match) return unit.test(line);
  return !/(?:^|\s)\p{Ll}/u.test(match[1]) || /^(?:[,.\d]|$)/.test(match[2]);
};

function passages(text: string) {
  const source = text.slice(0, 150_000);
  const { profile } = readProfile(source.slice(0, 2500));
  const seen = new Set<string>();
  const excerpts: string[] = [];
  // Keep each excerpt verbatim so a reviewer can find it in the extracted text.
  for (let line of source.split(/[\r\n|•]+|(?<=[.!?])\s+(?=[\p{Lu}\d])/u)) {
    line = line.trim().replace(/^[-–—*]\s+/, '');
    if (!line || personal.test(line) || labelled(line) || contact.test(line) || streetAddress(line)) continue;
    // A short, unpunctuated accomplishment may resemble a name to the profile parser.
    if (
      line === profile.name &&
      !/[.!?]$/.test(line) &&
      (profile.email || profile.phone || line.split(/\s+/).every((word) => /^\p{Lu}/u.test(word)))
    )
      continue;
    while (line.length) {
      let end = Math.min(maxCharacters, line.length);
      if (line.length > end) {
        const space = line.lastIndexOf(' ', end);
        if (space > end / 2) end = space;
      }
      const quote = line.slice(0, end).trim();
      line = line.slice(end).trimStart();
      if (quote.length < 14 || (quote.match(/\p{L}+/gu)?.length ?? 0) < 3) continue;
      const key = quote.toLowerCase().replace(/\s+/g, ' ');
      if (!seen.has(key)) {
        seen.add(key);
        excerpts.push(quote);
      }
    }
  }
  if (excerpts.length <= maxPassages) return excerpts;
  // Sample the whole document rather than dropping all later projects.
  return Array.from(
    { length: maxPassages },
    (_, i) => excerpts[Math.round((i * (excerpts.length - 1)) / (maxPassages - 1))],
  );
}

async function embed({ tokenizer, session, Tensor }: Model, texts: string[]) {
  const rows = texts.map(
    (text) => tokenizer.encode(text, { truncation: true, max_length: maxTokens }).ids,
  );
  const width = Math.max(...rows.map((row) => row.length));
  const shape = [rows.length, width];
  // The pinned BERT tokenizer uses pad id 0 and a single segment per sample.
  const ids = new BigInt64Array(rows.length * width);
  const mask = new BigInt64Array(ids.length);
  rows.forEach((tokens, i) => {
    ids.set(tokens.map(BigInt), i * width);
    mask.fill(BigInt(1), i * width, i * width + tokens.length);
  });
  const feeds = {
    input_ids: new Tensor('int64', ids, shape),
    attention_mask: new Tensor('int64', mask, shape),
    token_type_ids: new Tensor('int64', new BigInt64Array(ids.length), shape),
  };
  let output: import('onnxruntime-node').Tensor | undefined;
  try {
    output = (await session.run(feeds)).last_hidden_state;
    if (output.type !== 'float32' || output.dims.length !== 3)
      throw new Error('Unexpected model output.');
    const data = output.data as Float32Array;
    const dimensions = output.dims[2];
    return rows.map((tokens, row) => {
      const vector = new Float32Array(dimensions);
      // Mean pooling includes CLS/SEP and excludes the right-padding tokens.
      for (let token = 0; token < tokens.length; token++) {
        const offset = (row * width + token) * dimensions;
        for (let d = 0; d < dimensions; d++) vector[d] += data[offset + d];
      }
      let squared = 0;
      for (let d = 0; d < dimensions; d++) {
        vector[d] /= tokens.length;
        squared += vector[d] ** 2;
      }
      const norm = Math.sqrt(squared) || 1;
      for (let d = 0; d < dimensions; d++) vector[d] /= norm;
      return vector;
    });
  } finally {
    output?.dispose();
    for (const tensor of Object.values(feeds)) tensor.dispose();
  }
}

let pending = 0;

// Retrieval only. No text, embeddings or identities are cached across requests.
export async function semanticEvidence(text: string, query: string): Promise<string[]> {
  return (await relatedPassages(text, query)).map((item) => item.quote);
}

export async function relatedPassages(
  text: string,
  query: string,
): Promise<{ quote: string; cosine: number }[]> {
  const request = query.slice(0, 1200).trim();
  if (!/[\p{L}\p{N}]/u.test(request)) return [];
  if (pending >= 4) throw new Error('Local search is busy. Try again in a moment.');
  pending++;
  try {
    const quotes = passages(text);
    if (!quotes.length) return [];
    const model = await getModel();
    const [target] = await embed(model, [request]);
    const ranked: Array<{ quote: string; cosine: number }> = [];
    for (let i = 0; i < quotes.length; i += batchSize) {
      const vectors = await embed(model, quotes.slice(i, i + batchSize));
      vectors.forEach((vector, j) => {
        const cosine = vector.reduce((sum, value, d) => sum + value * target[d], 0);
        if (cosine >= minCosine) ranked.push({ quote: quotes[i + j], cosine });
      });
    }
    return ranked.sort((a, b) => b.cosine - a.cosine).slice(0, 3);
  } finally {
    pending--;
  }
}
