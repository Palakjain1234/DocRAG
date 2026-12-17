import { randomUUID } from 'crypto';
export const chunkText = (text, chunkSize = 1000, overlap = 200) => {
  const chunks = [];
  let start = 0;
  const avgCharsPerPage = 2500;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push({
      chunkId: randomUUID(),
      text: text.slice(start, end),
      pageNumber: Math.floor(start / avgCharsPerPage) + 1
    });
    start += chunkSize - overlap;
  }
  return chunks;
};
