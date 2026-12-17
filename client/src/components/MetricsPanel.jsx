import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function MetricsPanel({ retrieval, isMultiDoc = false }) {
  const [open, setOpen] = useState(false)
  if (!retrieval) return null

  const { allChunks, totalRetrieved, usedInPrompt, latencyMs } = retrieval

  return (
    <div className="border rounded-lg mt-2 text-sm">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2 font-medium hover:bg-muted/50 rounded-lg"
      >
        <span>Retrieval Metrics</span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <div className="px-4 pb-4">
          {/* Summary strip */}
          <div className="flex gap-6 py-2 border-b text-muted-foreground text-xs mb-3">
            <span>Retrieved: <strong className="text-foreground">{totalRetrieved}</strong></span>
            <span>Used: <strong className="text-foreground">{usedInPrompt}</strong></span>
            <span>Latency: <strong className="text-foreground">{latencyMs}ms</strong></span>
          </div>

          {/* Per-chunk metrics table */}
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b">
                <th className="text-left py-1">Chunk</th>
                {isMultiDoc && <th className="text-right py-1">Doc</th>}
                <th className="text-right py-1">Semantic</th>
                <th className="text-right py-1">Keyword</th>
                <th className="text-right py-1">Combined</th>
                <th className="text-right py-1">Status</th>
              </tr>
            </thead>
            <tbody>
              {allChunks.map((c, i) => (
                <tr key={c.chunkId} className={cn('border-b last:border-0', !c.used && 'opacity-50')}>
                  <td className="py-1 text-muted-foreground">#{i + 1} p{c.pageNumber}</td>
                  {isMultiDoc && <td className="text-right text-muted-foreground">{(c.docName || '').slice(0, 20)}</td>}
                  <td className="text-right">{(c.semanticScore * 100).toFixed(1)}%</td>
                  <td className="text-right">{(c.keywordScore * 100).toFixed(1)}%</td>
                  <td className="text-right">{(c.combinedScore * 100).toFixed(1)}%</td>
                  <td className="text-right">
                    <span className={cn('px-1.5 py-0.5 rounded text-xs', c.used ? 'bg-green-100 text-green-700' : 'bg-muted text-muted-foreground')}>
                      {c.used ? 'used' : 'discarded'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
