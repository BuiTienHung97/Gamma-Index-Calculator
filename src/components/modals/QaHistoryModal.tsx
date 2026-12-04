import React, { useEffect, useState } from 'react';
import { History, RefreshCw, Trash2, X, AlertCircle } from 'lucide-react';
import { supabase, type QaHistoryRecord } from '../../utils/supabaseClient';

interface QaHistoryModalProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
}

export const QaHistoryModal: React.FC<QaHistoryModalProps> = ({
  open,
  onClose,
  userId,
}) => {
  const [records, setRecords] = useState<QaHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRecords = async () => {
    if (!supabase || !userId) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('gamma_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (err) {
      setError(err.message);
    } else {
      setRecords((data as QaHistoryRecord[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (open && userId) {
      fetchRecords();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId]);

  if (!open) return null;

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const { error: err } = await supabase.from('gamma_history').delete().eq('id', id);
    if (!err) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-4xl rounded-xl border shadow-2xl flex flex-col max-h-[85vh]"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <div>
              <h2 className="font-bold text-base">Cloud QA History</h2>
              <p className="text-xs opacity-70">Your saved Gamma Index verification logs</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchRecords}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-500/10">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="px-5 py-2 text-xs bg-rose-500/10 text-rose-600 border-b flex items-center gap-1.5" style={{ borderColor: 'var(--border-color)' }}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-2">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0" style={{ backgroundColor: 'var(--bg-panel)' }}>
              <tr className="border-b" style={{ borderColor: 'var(--border-color)' }}>
                <th className="text-left py-2 px-2">Date</th>
                <th className="text-left py-2 px-2">Reference</th>
                <th className="text-left py-2 px-2">Evaluation</th>
                <th className="text-left py-2 px-2">Criteria</th>
                <th className="text-right py-2 px-2">Pass Rate</th>
                <th className="text-right py-2 px-2">γ mean / max</th>
                <th className="text-left py-2 px-2">Notes</th>
                <th className="py-2 px-2"></th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-b hover:bg-slate-500/5" style={{ borderColor: 'var(--border-color)' }}>
                  <td className="py-1.5 px-2 whitespace-nowrap opacity-75">
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                  <td className="py-1.5 px-2 max-w-[160px] truncate" title={r.ref_label}>{r.ref_label}</td>
                  <td className="py-1.5 px-2 max-w-[160px] truncate" title={r.eval_label}>{r.eval_label}</td>
                  <td className="py-1.5 px-2 whitespace-nowrap">{r.criteria}</td>
                  <td
                    className={`py-1.5 px-2 text-right font-bold tabular-nums ${
                      r.pass_rate >= 95 ? 'text-emerald-600' : r.pass_rate >= 90 ? 'text-amber-600' : 'text-rose-600'
                    }`}
                  >
                    {r.pass_rate.toFixed(2)}%
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums whitespace-nowrap">
                    {r.gamma_mean.toFixed(3)} / {r.gamma_max.toFixed(3)}
                  </td>
                  <td className="py-1.5 px-2 opacity-80">{r.notes || '–'}</td>
                  <td className="py-1.5 px-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center opacity-60">
                    No saved QA records yet. Compute a Gamma Index and click "Save Cloud" to record it.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
