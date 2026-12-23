// SPDX-License-Identifier: MPL-2.0

const argmax = values => {
  let best = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[best]) best = i;
  }
  return best;
};

function distribution(values, labels, offset) {
  const logits = Array.from(values.slice(offset, offset + labels.length));
  const max = Math.max(...logits);
  const exp = logits.map(value => Math.exp(value - max));
  const sum = exp.reduce((total, value) => total + value, 0);
  const index = argmax(logits);
  return {
    value: labels[index],
    confidence: exp[index] / sum,
    probabilities: Object.fromEntries(labels.map((label, i) => [label, exp[i] / sum])),
  };
}

export function splitArabicGraphemes(word) {
  const result = [];
  for (const character of word.normalize('NFC')) {
    if (/\p{M}/u.test(character)) {
      if (!result.length) throw new Error('A combining mark has no preceding Arabic letter.');
      result[result.length - 1] += character;
    } else if (/\p{L}/u.test(character)) {
      result.push(character);
    } else {
      throw new Error('Expected one Arabic word; unsupported character: ' + character);
    }
  }
  if (!result.length) throw new Error('The input word is empty.');
  return result;
}

export function encodeWord(word, metadata) {
  const graphemes = splitArabicGraphemes(word);
  let vowelEvidence = 0;
  const encoded = graphemes.map(grapheme => {
    const [letter, ...marks] = Array.from(grapheme);
    const letterId = metadata.vocab[letter];
    if (letterId === undefined || letterId === 0) {
      throw new Error('The model vocabulary does not contain Arabic letter ' + letter + '.');
    }
    const mapped = marks.map(mark => metadata.markCodePoints[
      mark.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')
    ]);
    const mark = mapped.find(Boolean) ?? '_';
    if (mapped.some(value => value && value !== '0')) vowelEvidence++;
    const markId = metadata.marks[mark];
    if (markId === undefined) throw new Error('The model does not support orthographic mark ' + mark + '.');
    const shadda = marks.some(mark => mark.codePointAt(0).toString(16).toUpperCase().padStart(4, '0') === metadata.shaddaCodePoint) ? 1 : 0;
    return [letterId, markId, shadda];
  });
  return { graphemes, features: encoded, vowelEvidence };
}

export async function createPalestinianPhoneticsModel({
  ort,
  modelUrl,
  metadataUrl,
  executionProviders = ['wasm'],
  sessionOptions = {},
}) {
  if (!ort?.InferenceSession || !ort?.Tensor) {
    throw new TypeError('Pass the ONNX Runtime Web module as ort.');
  }
  const response = await fetch(metadataUrl);
  if (!response.ok) throw new Error('Failed to load model metadata: HTTP ' + response.status);
  const metadata = await response.json();
  if (metadata.schemaVersion !== 1 || metadata.input?.name !== 'features') {
    throw new Error('Unsupported Palestinian phonetics model metadata.');
  }
  const session = await ort.InferenceSession.create(modelUrl, {
    executionProviders,
    graphOptimizationLevel: 'all',
    executionMode: 'sequential',
    ...sessionOptions,
  });
  const predictWords = async words => {
    const encoded = words.map(word => encodeWord(word, metadata));
    const active = encoded.map((item, index) => item.vowelEvidence ? index : -1).filter(index => index >= 0);
    const predictions = Array(words.length).fill(null);
    if (!active.length) return predictions;
    const width = Math.max(...active.map(index => encoded[index].features.length));
    const data = new BigInt64Array(active.length * width * 3);
    active.forEach((sourceIndex, batchIndex) => {
      encoded[sourceIndex].features.forEach((grapheme, position) => {
        grapheme.forEach((value, channel) => {
          data[(batchIndex * width + position) * 3 + channel] = BigInt(value);
        });
      });
    });
    const input = new ort.Tensor('int64', data, [active.length, width, 3]);
    let outputs;
    try {
      outputs = await session.run({ [metadata.input.name]: input });
      const decode = (name, labels, batchIndex) => {
        const result = outputs[name].data;
        return encoded[active[batchIndex]].graphemes.map((grapheme, index) => ({
          grapheme,
          ...distribution(result, labels, (batchIndex * width + index) * labels.length),
        }));
      };
      active.forEach((sourceIndex, batchIndex) => {
        const graphemes = encoded[sourceIndex].graphemes;
        predictions[sourceIndex] = {
          graphemes,
          vowelQuality: decode('vowel_quality', metadata.qualityLabels, batchIndex),
          vowelLength: decode('vowel_length', metadata.lengthLabels, batchIndex),
          realization: decode('grapheme_realization', metadata.realizationLabels, batchIndex),
        };
      });
      return predictions;
    } finally {
      input.dispose();
      Object.values(outputs ?? {}).forEach(output => output.dispose?.());
    }
  };
  const predictWord = async word => (await predictWords([word]))[0];
  return {
    metadata,
    predictWord,
    predictWords,
    release: () => session.release(),
  };
}
