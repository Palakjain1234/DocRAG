import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MetricsPanel from '../components/MetricsPanel.jsx';

vi.mock('@/lib/utils', () => ({ cn: (...args) => args.filter(Boolean).join(' ') }));
vi.mock('lucide-react', () => ({
  ChevronDown: () => <span>▼</span>,
  ChevronUp: () => <span>▲</span>
}));

const retrieval = {
  allChunks: [
    { chunkId: 'c1', pageNumber: 1, semanticScore: 0.9, keywordScore: 0.5, combinedScore: 1.0, used: true },
    { chunkId: 'c2', pageNumber: 2, semanticScore: 0.6, keywordScore: 0.3, combinedScore: 0.5, used: false }
  ],
  totalRetrieved: 2,
  usedInPrompt: 1,
  latencyMs: 42
};

describe('MetricsPanel', () => {
  it('renders collapsed (panel content hidden) by default', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    expect(screen.queryByText('Retrieved:')).not.toBeInTheDocument();
  });

  it('click toggle opens panel showing Retrieved/Used/Latency strip', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(screen.getByText('Retrieved:')).toBeInTheDocument();
    expect(screen.getByText('42ms')).toBeInTheDocument();
  });

  it('renders correct chunk rows with Semantic/Keyword/Combined values', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    fireEvent.click(screen.getByRole('button'));
    // c1 has semanticScore=0.9 → 90.0%
    expect(screen.getByText('90.0%')).toBeInTheDocument();
    // 50.0% appears twice (keywordScore of c1 and combinedScore of c2) — just assert it's present
    expect(screen.getAllByText('50.0%').length).toBeGreaterThanOrEqual(1);
  });

  it('used chunk has green badge with text "used"', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    fireEvent.click(screen.getByRole('button'));
    const usedBadge = screen.getByText('used');
    expect(usedBadge.className).toMatch(/green/);
  });

  it('discarded chunk has badge with text "discarded"', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('discarded')).toBeInTheDocument();
  });

  it('returns null when retrieval prop is missing', () => {
    const { container } = render(<MetricsPanel />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('MetricsPanel — multi-doc mode', () => {
  it('renders Doc column when isMultiDoc=true', () => {
    render(<MetricsPanel retrieval={retrieval} isMultiDoc={true} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('Doc')).toBeInTheDocument();
  });
  it('hides Doc column when isMultiDoc is false or undefined', () => {
    render(<MetricsPanel retrieval={retrieval} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByText('Doc')).not.toBeInTheDocument();
  });
});
