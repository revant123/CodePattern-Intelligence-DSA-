import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { ConfirmationDialog, useAction } from './ui.jsx';
import { CompleteDialog, RevisionDialog } from './revision.jsx';
import { QuestionDetailPanel } from './questions.jsx';

// Opens the question panel and the dialogs from anywhere
const Context = createContext();
export const useOverlay = () => useContext(Context);
export function OverlayProvider({ children }) {
  const [panel, setPanel] = useState(null), [dialog, setDialog] = useState(null), act = useAction(), { pathname } = useLocation();
  useEffect(() => { setPanel(null); setDialog(null); }, [pathname]);
  const close = () => setDialog(null);
  const o = useMemo(() => ({
    question: (id, title) => setPanel({ id, title }), revise: q => setDialog({ q }), complete: r => setDialog({ r }),
    cancelRevision: r => setDialog({ confirm: { title: `Cancel revision of ${r.title}?`, text: 'It will be taken off your schedule. Past revisions stay in your history.', button: 'Cancel revision',
      onConfirm: () => act('DELETE', `/revisions/${r.id}`, undefined, 'Revision cancelled') } }),
    removeFromList: q => setDialog({ confirm: { title: `Remove ${q.title}?`, text: 'It will leave your to-do list. Your status, notes and revision history are kept.', button: 'Remove from list',
      onConfirm: () => act('DELETE', `/questions/${q.id}/list`, undefined, 'Removed from your to-do list') } }),
  }), []);
  return <Context value={o}>{children}
    {panel && <QuestionDetailPanel key={panel.id} {...panel} onClose={() => setPanel(null)} />}
    {dialog?.q && <RevisionDialog q={dialog.q} onClose={close} />}
    {dialog?.r && <CompleteDialog r={dialog.r} onClose={close} />}
    {dialog?.confirm && <ConfirmationDialog {...dialog.confirm} onClose={close} />}</Context>;
}
