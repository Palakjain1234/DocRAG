import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MarkdownMessage from '../components/MarkdownMessage.jsx';

describe('MarkdownMessage', () => {
  it('renders plain text unchanged', () => {
    render(<MarkdownMessage>Hello world</MarkdownMessage>);
    expect(screen.getByText('Hello world')).toBeInTheDocument();
  });

  it('renders **bold** as <strong>', () => {
    render(<MarkdownMessage>{'**bold**'}</MarkdownMessage>);
    expect(document.querySelector('strong')).not.toBeNull();
  });

  it('renders ### heading as heading element', () => {
    render(<MarkdownMessage>{'### My heading'}</MarkdownMessage>);
    const heading = screen.getByRole('heading');
    expect(heading).toBeInTheDocument();
  });

  it('renders GFM table with th and td elements', () => {
    const tableMarkdown = `| Name | Value |\n|------|-------|\n| foo  | bar   |`;
    render(<MarkdownMessage>{tableMarkdown}</MarkdownMessage>);
    expect(document.querySelector('th')).not.toBeNull();
    expect(document.querySelector('td')).not.toBeNull();
  });

  it('renders inline code with monospace class', () => {
    render(<MarkdownMessage>{'text with `code` here'}</MarkdownMessage>);
    const codeEl = document.querySelector('code');
    expect(codeEl).not.toBeNull();
    expect(codeEl.className).toContain('font-mono');
  });

  it('does not crash on empty string', () => {
    expect(() => render(<MarkdownMessage>{''}</MarkdownMessage>)).not.toThrow();
  });

  it('does not crash on partial Markdown (streaming simulation)', () => {
    expect(() => render(<MarkdownMessage>{'**partial'}</MarkdownMessage>)).not.toThrow();
  });
});
